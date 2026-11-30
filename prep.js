// prep.js — Preparedness(재난 대비) 정책 6개: 효과표, 효과 계산, 재고, 표시 문구
// ★ 모든 수치는 교육용 게임의 가정이며, 실제 코로나19 당시 정량적으로 검증된 효과가 아니다.
// 기존 신규 정책(effects.js)과 같은 틀을 쓴다: 단계(level), 시행 비용(setup), 하루 유지비(daily), 준비 기간(delay).
// 대비 정책은 감염자를 즉시 줄이지 않고 '앞으로의 대응 능력'을 바꾼다. 효과가 켜지는 날이 늦을수록 배율(prepTiming)이 줄어든다.

const PREP_KEYS = ['plan', 'train', 'stock', 'watch', 'bedplan', 'risk'];
const STOCK_BASE = 30, STOCK_MAX = 150;   // 의료물자 재고(단위): 시작 재고, 최대
const STOCK_USE = 600;                    // 하루 소모 = 현재 감염자 비율 × 600 (감염자 0.1%면 하루 0.6단위)
const STOCK_ADD = [0, 45, 100];           // 비축 단계별 추가 재고
const STOCK_SHORT_AT = 12;                // 재고가 이 아래로 내려가면 부족 페널티가 서서히 커진다

Object.assign(POLICY_FX, {
  plan: { levels: ['미수립', '수립'], setup: [0, 30], daily: [0, 0.4], delay: 12, fx: [{}, {}] },
  train: { levels: ['미실시', '교육·훈련 실시'], setup: [0, 55], daily: [0, 0.8], delay: 25, fx: [{}, {}] },
  stock: { levels: ['미비축', '기본 비축', '대규모 비축'], setup: [0, 40, 90], daily: [0, 0.6, 1.2], delay: 7, fx: [{}, {}, {}] },
  watch: { levels: ['미구축', '구축'], setup: [0, 45], daily: [0, 0.9], delay: 14, fx: [{}, {}] },
  bedplan: { levels: ['미수립', '확보계획 수립'], setup: [0, 50], daily: [0, 0.8], delay: 20, fx: [{}, {}] },
  risk: { levels: ['미실시', '교육·소통 체계'], setup: [0, 35], daily: [0, 0.6], delay: 14, fx: [{}, {}] },
});
NEW_POLICIES.push(...PREP_KEYS);
ALL_POLICIES.push(...PREP_KEYS);

const PREP_META = {
  plan: { name: '국가 감염병 비상대응계획', icon: '📋', side: '비용이 들고 즉시 감염을 줄이지는 않습니다. 계획만 있고 다른 정책이 없으면 효과가 없습니다.',
    short: '긴급 정책의 시행 지연 단축, 정책 시행 비용 절감' },
  train: { name: '의료진 사전 교육·대응 훈련', icon: '🩺', side: '교육 효과가 나타나기까지 시간이 오래 걸리고, 병상 위기가 없으면 체감하기 어렵습니다.',
    short: '병상 초과 시 사망 페널티 완화, 중증 사망 감소, 의료진 소진 완화' },
  stock: { name: '의료물자·보호장비 비축', icon: '📦', side: '초기 예산이 크고 보관비가 듭니다. 쓰면 줄어들고 바닥나면 효과가 없습니다.',
    short: '물자 재고 확보로 부족 시 페널티 방지, 물자 부족 이벤트 피해 감소' },
  watch: { name: '조기경보·감시체계', icon: '📡', side: '초기 투자가 크고, 감염자가 매우 많아지면 발견 효율이 포화됩니다.',
    short: '감염자 발견·격리율 상승, 자동 거리두기의 반응 지연 단축' },
  bedplan: { name: '병상·의료자원 사전 확보계획', icon: '🏗', side: '실제 병상 확충이 아니라 계획과 예비 자원입니다. 병상 위기가 없으면 낭비가 됩니다.',
    short: '예비 병상, 병상 확충·인력지원 비용 절감, 병상 이벤트 효과 증가' },
  risk: { name: '대국민 예방교육·위험소통', icon: '📣', side: '정책이 없으면 협조도를 높일 대상이 없습니다. 효과는 천천히 쌓입니다.',
    short: '마스크·거리두기 협조도 증가, 시민 신뢰 상승, 장기 제한의 피로 완화' },
};

// 효과가 켜지는 날(선택일 + 준비 기간)이 늦을수록 효과 배율이 줄어든다: 30일 이전 100% → 150일 40%
function prepTimingAt(activeDay) { return Math.min(1, Math.max(0.4, 1 - 0.6 * (activeDay - 30) / 120)); }
function prepTiming(key, p) { return prepTimingAt(p.since + POLICY_FX[key].delay + SCN.lawDelay); }

// 지금 효과를 내고 있는 대비 정책들의 효과를 하나로 합친다 (중립값이면 기존 계산과 완전히 같다)
function prepEffects(pol, day) {
  const e = { delayCut: 0, setupMul: 1, overPen: 2, fatal: 1, medDecay: 1, supplyGuard: 0, detect: 0, lag: 7, beds: 0, bedCostMul: 1, eventBed: 0, comply: 1, trust: 0, fatigue: 1 };
  const on = k => { const l = effLevel(k, pol[k], day); return l ? { l, t: prepTiming(k, pol[k]) } : null; };
  let x;
  if ((x = on('plan'))) { e.delayCut = Math.max(1, Math.round(2 * x.t)); e.setupMul = 1 - 0.15 * x.t; }
  if ((x = on('train'))) { e.overPen = 2 - 0.4 * x.t; e.fatal = 1 - 0.07 * x.t; e.medDecay = 1 - 0.4 * x.t; }
  if ((x = on('stock'))) e.supplyGuard = (x.l === 2 ? 0.6 : 0.4) * x.t;
  if ((x = on('watch'))) { e.detect = 0.05 * x.t; e.lag = Math.max(2, Math.round(7 - 4 * x.t)); }
  if ((x = on('bedplan'))) { e.beds = BED_STEP * 0.2 * x.t; e.bedCostMul = 1 - 0.3 * x.t; e.eventBed = 0.3 * x.t; }
  if ((x = on('risk'))) { e.comply = 1 + 0.12 * x.t; e.trust = 0.015 * x.t; e.fatigue = 1 - 0.4 * x.t; }
  return e;
}

// 신규 정책의 효과 지연을 줄이는 일수 (비상대응계획이 효과를 내는 동안)
function delayCutOf(pol, day) {
  return effLevel('plan', pol.plan, day) ? Math.max(1, Math.round(2 * prepTiming('plan', pol.plan))) : 0;
}

// 재고가 부족한 정도 (0 = 충분, 1 = 바닥)
const shortageOf = stock => Math.min(1, Math.max(0, 1 - stock / STOCK_SHORT_AT));
const staffCost = set => Math.round(STAFF_COST * costK('bed') * lawOf(set).bedCostMul);
const isSupplyEvent = ev => /물자|마스크|보호구|비축/.test(ev.title);

// ── 화면용 문구 ──
function prepPreview(key, level = 1) {
  const day = game.st.day, p = game.pol[key];
  const activeDay = day + POLICY_FX[key].delay + SCN.lawDelay;
  const t = prepTimingAt(activeDay);
  return { activeDay, t, left: DAYS - activeDay };
}
function prepEffectLines(key) {
  const sc = BED_STEP * 0.2;
  return {
    plan: ['긴급 정책(학교·검사·격리·국경·지원)의 효과 지연 −1~2일', '이 정책들의 시행 비용 −15%'],
    train: ['병상 초과 시 사망률 배수 2.0 → 약 1.6', '중증 환자 사망 −7%', '병상 초과 때 의료진 소진 −40%'],
    stock: ['재고 +45(기본) / +100(대규모) 단위. 감염자가 많을수록 빨리 소모', '재고가 바닥나면 전파·사망 증가, 검사 효율 감소', '물자 부족 이벤트의 피해 −40% / −60%'],
    watch: ['감염자 발견·격리율 +5%p', '자동 거리두기가 감염 증가에 반응하는 지연 7일 → 약 3일'],
    bedplan: [`예비 병상 +${fmtNum(Math.round(sc))}개`, '병상 확충·의료인력 지원 비용 −30%', '병상 이벤트로 늘어나는 병상 +30%'],
    risk: ['마스크·거리두기의 효과 +12% (시민 협조)', '시민 신뢰 +0.015/일', '강한 거리두기의 신뢰·형평성 피로 −40%'],
  }[key];
}
