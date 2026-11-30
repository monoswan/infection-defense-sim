// phases.js — 정책을 재난관리 4단계(Preparedness·Response·Mitigation·Recovery)로 묶고, 카드용 짧은 요약을 만든다
// 한 정책이 여러 단계와 걸쳐 있으면 주된 목적 기준으로 분류하고, 관련 단계는 설명에 따로 적는다.

const PHASES = [
  { id: 'preparedness', icon: '🧰', name: 'Preparedness', ko: '재난 대비', desc: '위기가 오기 전에 계획·자원·훈련·역량을 미리 갖춥니다. 감염자를 바로 줄이지는 않지만 앞으로의 대응 능력을 키웁니다. 준비 기간이 필요하고, 늦을수록 효과가 줄어듭니다.',
    keys: ['plan', 'watch', 'train', 'stock', 'bedplan', 'risk', 'bed'] },
  { id: 'response', icon: '🚒', name: 'Response', ko: '재난 대응', desc: '위기가 벌어진 뒤 감염자를 찾아 격리·치료해 피해를 줄입니다.', keys: ['test', 'isolate'] },
  { id: 'mitigation', icon: '🛡', name: 'Mitigation', ko: '위험·피해 경감', desc: '전파 자체를 줄여 위험과 피해를 낮춥니다. 효과가 크지만 경제·생활의 부담이 따릅니다.', keys: ['mask', 'dist', 'school', 'border', 'vax'] },
  { id: 'recovery', icon: '🌱', name: 'Recovery', ko: '재난 회복', desc: '피해를 입은 사람과 경제를 회복시킵니다.', keys: ['support'] },
];
const PHASE_OF = {};
PHASES.forEach(p => p.keys.forEach(k => { PHASE_OF[k] = p.id; }));
const PHASE_BY_ID = Object.fromEntries(PHASES.map(p => [p.id, p]));
// 관련 단계 (주된 단계 외에 걸쳐 있는 단계)
const RELATED_PHASES = {
  plan: ['response'], watch: ['response'], train: ['response'], stock: ['response'], bedplan: ['response'], bed: ['response'],
  test: ['mitigation'], isolate: ['mitigation', 'recovery'], mask: [], dist: ['response'], school: ['response'], border: ['preparedness'],
  vax: ['preparedness'], risk: ['mitigation'], support: ['response'],
};

const SHORT_EFFECT = {
  mask: '전파력 −15~30%', dist: '접촉·전파력 −15~45%', school: '접촉 −8~18%', test: '발견·격리율 +8~16%p', isolate: '중증 사망 −5~12%',
  border: '해외 유입 −50~90%', support: '경제·형평성 지원', vax: '하루 0.1~0.5% 면역', bed: '병상 +단계당 확충',
};

const rangeTxt = (arr, k = 1) => { const v = arr.filter(x => x > 0).map(x => +fmtCost(x * k)); return !v.length ? '0' : v[0] === v[v.length - 1] ? String(v[0]) : `${v[0]}~${v[v.length - 1]}`; };

function pcCostChip(key) {
  if (key === 'bed') return `확충 ${fmtCost(BED_BUY[1] * costK('bed'))}~${fmtCost(BED_BUY[3] * costK('bed'))}억 · 단계당 하루 ${fmtCost(BED_UPKEEP * costK('bed'))}억`;
  const daily = key in DAILY_OF ? DAILY_OF[key] : POLICY_FX[key].daily;
  const setup = key in DAILY_OF ? [0] : POLICY_FX[key].setup;
  return `${rangeTxt(setup, costK(key)) !== '0' ? '시행 ' + rangeTxt(setup, costK(key)) + '억 · ' : ''}하루 ${rangeTxt(daily, costK(key))}억`;
}
function pcDelayChip(key) {
  if (key === 'vax') return '승인 후 45일에 걸쳐 확대';
  if (!NEW_POLICIES.includes(key)) return '다음 날부터';
  const cut = PREP_KEYS.includes(key) ? 0 : delayCutOf(game.pol, game.st.day);
  const d = Math.max(0, POLICY_FX[key].delay + SCN.lawDelay - cut);
  return `준비 ${d}일${cut ? ` (계획으로 −${cut}일)` : ''}`;
}
function pcEffectChip(key) { return PREP_KEYS.includes(key) ? PREP_META[key].short : SHORT_EFFECT[key]; }

// 대비 정책의 시점 안내: 지금 시행하면 언제부터, 몇 % 효과인지
function pcTimingNote(key) {
  if (!PREP_KEYS.includes(key)) return '';
  const p = game.pol[key];
  if (p.level > 0) return `<p class="pc-note">⏱ 효과 배율 ${Math.round(prepTiming(key, p) * 100)}% (${p.since + POLICY_FX[key].delay + SCN.lawDelay}일차에 효과 시작 기준)</p>`;
  const v = prepPreview(key);
  if (v.left <= 0) return '<p class="pc-note warn">⏱ 지금 시행하면 게임이 끝난 뒤에야 효과가 시작됩니다.</p>';
  return `<p class="pc-note">⏱ 지금 시행하면 <b>${v.activeDay}일차</b>부터 효과 · 배율 <b>${Math.round(v.t * 100)}%</b> · 남은 ${v.left}일 동안 활용</p>`;
}

function phaseNoteHtml(key) {
  const main = PHASE_BY_ID[PHASE_OF[key]], rel = (RELATED_PHASES[key] || []).map(id => PHASE_BY_ID[id]);
  return `<p><b>주된 단계:</b> ${main.icon} ${main.name} (${main.ko})${rel.length ? ` · <b>관련 단계:</b> ${rel.map(r => `${r.icon} ${r.name}`).join(', ')}` : ''}</p>`;
}

// 대응 결정 화면의 페이지 순서 (한 페이지에 한 단계)
const PHASE_PAGES = ['preparedness', 'mitigation', 'response', 'recovery'];
let polPage = 0;

function phaseUsed(ph) { return ph.keys.filter(k => polLevel(game, k) > 0 || (k === 'bed' && game.set.bed > 0)).length; }

// 선택한 단계 한 페이지의 정책 카드
function policyPageHtml() {
  return [PHASE_BY_ID[PHASE_PAGES[polPage]]].map(ph => {
    const used = ph.keys.filter(k => polLevel(game, k) > 0 || (k === 'bed' && game.set.bed > 0)).length;
    return `<section class="phase ph-${ph.id}"><div class="phase-head"><h3>${ph.icon} ${ph.name} <small>${ph.ko}</small></h3>
      <span class="phase-count">${used ? `${used}/${ph.keys.length} 시행 중` : `${ph.keys.length}개`}</span></div>
      <p class="phase-desc">${ph.desc}</p>
      ${ph.keys.map(k => policyCardHtml(k).replace('<article ', `<article data-key="${k}" `)).join('')}</section>`;
  }).join('');
}
