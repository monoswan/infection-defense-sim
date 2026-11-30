// event-window.js — 특별사건 통합 창: 왼쪽 '자세한 상황', 오른쪽 '대응 결정'을 한 창에 동시에 보여 준다.
// 선택(game.evSel)은 창을 닫았다 열어도 유지되고, 선택을 바꿔도 왼쪽 설명은 다시 그리지 않는다. 효과는 확정(chooseEvent) 때 한 번만 적용된다.

const EV_POLICY_HINT = [[/병상|중환자/, 'bed'], [/마스크|물자|보호|방역물자/, 'mask'], [/백신/, 'vax'], [/학교|등교/, 'school'], [/검사|추적/, 'test'],
  [/격리|시설|요양|집단/, 'isolate'], [/국경|입국|유입|해외/, 'border'], [/경제|지원|생계|자영/, 'support']];
const evPolicyKey = ev => ev.policyKey || (EV_POLICY_HINT.find(([re]) => re.test(ev.title)) || [0, 'dist'])[1];
const evIsBed = ev => /병상|중환자/.test(ev.title) || ev.choices.some(c => ((c.fx.mod || {}).beds || 0) > 0);

function evMetric(label, value, sub, cls = '') {
  return `<div class="ev-m"><div class="ev-m-l">${label}</div><div class="ev-m-v ${cls}">${value}</div>${sub ? `<div class="ev-m-s">${sub}</div>` : ''}</div>`;
}

function evStatusHtml() {
  const st = game.st, set = game.set, cap = bedCapacity(set), use = st.I2 / cap * 100;
  const prev = game.hist[game.hist.length - 8], cur = st.I1 + st.I2;
  const trend = prev && prev.active > 0 ? `7일 ${cur >= prev.active ? '▲' : '▼'} ${Math.abs(Math.round((cur / prev.active - 1) * 100))}%` : '';
  const rt = currentRt();
  return `<div class="ev-metrics">
    ${evMetric('🦠 현재 감염자', fmtNum(cur), trend, prev && cur > prev.active * 1.3 ? 'bad' : '')}
    ${evMetric('🛏 병상 사용률', Math.round(use) + '%', `중증 ${fmtNum(st.I2)} / ${fmtNum(cap)}`, use > 90 ? 'bad' : use > 70 ? 'mid' : '')}
    ${evMetric('💰 남은 예산', fmtNum(game.budget) + '억', `하루 ${dailyCost(set).toFixed(1)}억`)}
    ${evMetric('📈 재생산수', rt.toFixed(2), rt > 1 ? '확산 중' : '감소 중', rt > 1.05 ? 'bad' : '')}
    ${evMetric('👥 시민 신뢰', Math.round(game.trust), '', game.trust < 40 ? 'bad' : '')}
    ${evMetric('🏭 경제지수', game.econ.toFixed(0), '', game.econ < 50 ? 'bad' : '')}
    ${evMetric('🩺 의료 안정성', Math.round(game.med), '', game.med < 40 ? 'bad' : '')}
    ${evMetric('📦 의료물자 재고', Math.round(game.stock), shortageOf(game.stock) > 0 ? '부족 위험' : '충분', shortageOf(game.stock) > 0 ? 'bad' : '')}
  </div>`;
}

// 예산 충원 이벤트용: 이 나라의 재정 상황과 지금까지의 추가 확보 현황
function evFiscalHtml() {
  const dc = dailyCost(game.set), left = dc > 0 ? Math.floor(game.budget / dc) : null, c = COUNTRY_BY_ID[SCN.id];
  return `<div class="ev-metrics">
    ${evMetric('🏦 초기 예산(가상)', fmtNum(BUDGET) + '억', '')}
    ${evMetric('💰 남은 예산', fmtNum(game.budget) + '억', `초기의 ${Math.round(game.budget / BUDGET * 100)}%`, game.budget < BUDGET * 0.2 ? 'bad' : game.budget < BUDGET * 0.4 ? 'mid' : '')}
    ${evMetric('🧾 하루 비용', dc.toFixed(1) + '억', left === null ? '' : `약 ${left}일 유지`)}
    ${evMetric('➕ 추가 확보', `${game.grants}/${MAX_GRANTS}회`, `+${fmtNum(game.grantTotal)}억`)}
    ${evMetric('📉 재정 부담', Math.round(game.debt), '높을수록 이자성 비용↑ · 재정 건전성 점수↓', game.debt >= 50 ? 'bad' : game.debt >= 25 ? 'mid' : '')}
  </div>
  <p class="hint">${c ? esc(c.name) : ''}의 정책 비용 구조: 기본 ×${SCN.costMul} · 의료 ×${SCN.medMul} · 조정·행정 ×${SCN.admMul}. 추가 예산은 감염자를 직접 줄이지 않고, 정책에 투자할 때만 간접 효과가 납니다. 한 판에 최대 ${MAX_GRANTS}회까지 확보할 수 있습니다.</p>`;
}

// 이 사건에서 일어날 수 있는 위험과 파급효과 (선택지의 실제 효과와 현재 지표에서 뽑는다)
function evRiskHtml(ev) {
  const dims = new Set();
  ev.choices.forEach(c => eventTags(c, ev).forEach(t => dims.add(t.name)));
  const use = game.st.I2 / bedCapacity(game.set) * 100, items = [];
  items.push(`<li>영향을 받는 영역: <b>${[...dims].filter(d => d !== '예산 절약').join(' · ') || '일부'}</b></li>`);
  if (use > 70) items.push(`<li class="bad">병상이 이미 ${Math.round(use)}% 사용 중이라 의료 부담이 커질 수 있습니다.</li>`);
  if (game.budget < BUDGET * 0.25) items.push(`<li class="bad">남은 예산이 ${fmtNum(game.budget)}억으로 적어 비용이 큰 선택은 어렵습니다.</li>`);
  if (shortageOf(game.stock) > 0) items.push('<li class="bad">의료물자 재고가 부족해 방역 효율이 떨어지고 있습니다.</li>');
  if (ev.choices.some(c => c.risk)) items.push('<li>일부 선택지는 확률적으로 더 나쁜 일이 생길 수 있습니다.</li>');
  items.push('<li>정답은 없습니다. 어떤 선택이든 얻는 것과 잃는 것이 함께 있습니다.</li>');
  return `<ul class="ev-list">${items.join('')}</ul>`;
}

// 내가 시행한 Preparedness 정책이 이 사건에 주는 영향
function evPrepHtml(ev) {
  const pe = prepEffects(game.pol, game.st.day), on = k => effLevel(k, game.pol[k], game.st.day) > 0;
  const rows = [];
  const line = (k, ok, text) => rows.push(`<li class="${ok ? 'good' : 'dim'}">${PREP_META[k].icon} <b>${PREP_META[k].name}</b> — ${text}</li>`);
  if (isSupplyEvent(ev)) on('stock') ? line('stock', true, `이 사건의 나쁜 영향이 약 ${Math.round(pe.supplyGuard * 100)}% 줄어듭니다.`) : line('stock', false, '미시행: 비축이 있었다면 이 사건의 피해가 줄었을 것입니다.');
  if (evIsBed(ev)) {
    on('bedplan') ? line('bedplan', true, `선택으로 늘어나는 병상 +${Math.round(pe.eventBed * 100)}%, 예비 병상 +${fmtNum(Math.round(pe.beds))}개, 확충 비용 −${Math.round((1 - pe.bedCostMul) * 100)}%.`) : line('bedplan', false, '미시행: 사전 확보계획이 있었다면 더 빠르고 싸게 병상을 늘렸을 것입니다.');
    on('train') ? line('train', true, `병상이 넘쳐도 사망률 배수가 2.0 → ${pe.overPen.toFixed(1)}로 완화됩니다.`) : line('train', false, '미시행: 의료진 교육이 없어 병상 초과 시 사망 페널티가 그대로입니다.');
  }
  if (on('watch')) line('watch', true, `감염자 발견률 +${Math.round(pe.detect * 100)}%p, 자동 거리두기 반응 지연 ${pe.lag}일.`);
  if (on('plan')) line('plan', true, `긴급 정책의 시행 지연 −${delayCutOf(game.pol, game.st.day)}일, 시행 비용 −${Math.round((1 - pe.setupMul) * 100)}%.`);
  if (on('risk')) line('risk', true, `마스크·거리두기 협조도 +${Math.round((pe.comply - 1) * 100)}%.`);
  if (on('train') && !evIsBed(ev)) line('train', true, '병상 위기 때 사망 페널티가 완화되어 있습니다.');
  if (on('stock') && !isSupplyEvent(ev)) line('stock', true, `재고 ${Math.round(game.stock)}단위로 물자 부족을 막고 있습니다.`);
  if (on('bedplan') && !evIsBed(ev)) line('bedplan', true, `예비 병상 +${fmtNum(Math.round(pe.beds))}개가 확보되어 있습니다.`);
  const any = PREP_KEYS.some(on);
  return `<ul class="ev-list">${rows.join('') || ''}${any ? '' : '<li class="dim">시행 중인 대비 정책이 없습니다. 위기 전에 대비해 두면 이런 사건의 피해를 줄일 수 있습니다.</li>'}</ul>
    <p class="hint">교육용 게임의 가정이며 실제 코로나19 당시 검증된 효과가 아닙니다.</p>`;
}

function evHistoryHtml(ev) {
  const key = evPolicyKey(ev);
  const cases = HISTORY.filter(h => h.country === SCN.id && h.policy === key).slice(0, 2);
  const head = ev.real ? '이 사건은 실제로 있었던 일입니다.' : '이 사건은 가상 시나리오입니다. 실제 사례를 참고하세요.';
  return `<p class="hint">${head}</p>` + (cases.length ? `<ul class="ev-list">${cases.map(h => `<li>${h.type === 'law' ? '⚖' : '🛠'} ${esc(h.name)} <small>(${esc(h.when)})</small></li>`).join('')}</ul>` : '<p class="hint">이 나라에서 연결해 둔 사례가 없습니다.</p>');
}

function evConceptHtml(ev) {
  const ids = POLICY_CONCEPT[evPolicyKey(ev)] || ['response'];
  return `<ul class="ev-list">${ids.map(id => `<li>${CONCEPTS[id].icon} <b>${CONCEPTS[id].name}</b> — ${CONCEPTS[id].short}</li>`).join('')}</ul>`;
}

function evLeftHtml(ev) {
  const rd = realDate(game.st.day), c = COUNTRY_BY_ID[SCN.id];
  return `<div class="ev-date">📅 ${game.st.day}일차${rd ? ` · 실제 ${rd}경` : ''} · ${c ? esc(c.name) : ''}</div>
    <h2>${ev.icon} ${esc(ev.title)}</h2>${eventBadge(ev)}
    <section><h4>사건의 배경</h4><p class="ev-text">${esc(ev.text)}</p></section>
    <section><h4>${c ? esc(c.name) : '우리나라'}의 현재 상황</h4>${evStatusHtml()}</section>
    ${ev.fund ? `<section><h4>💰 재정 상황</h4>${evFiscalHtml()}</section>` : ''}
    <section><h4>예상되는 위험과 파급효과</h4>${evRiskHtml(ev)}</section>
    <section><h4>🧰 내 대비 정책(Preparedness)의 영향</h4>${evPrepHtml(ev)}</section>
    <section><h4>📖 관련 실제 코로나19 사례</h4>${evHistoryHtml(ev)}</section>
    <section><h4>📘 관련 재난관리 개념</h4>${evConceptHtml(ev)}</section>`;
}

// ── 오른쪽: 대응 결정 ──
function fxLines(ch) {
  const fx = fxOf(ch), m = fx.mod || {}, out = [], pe = prepEffects(game.pol, game.st.day);
  const add = (text, good) => out.push(`<li class="${good ? 'good' : 'bad'}">${good ? '✔' : '✖'} ${text}</li>`);
  const sgn = v => (v > 0 ? '+' : '−') + Math.abs(v);
  if (fx.budget) add(`예산 ${sgn(fx.budget)}억${ch.fx.grant ? ` (초기 예산의 ${Math.round(ch.fx.grant * 100)}%)` : ''}`, fx.budget > 0);
  if (fx.debt) add(`재정 부담 ${sgn(fx.debt)} (${Math.round(game.debt)} → ${Math.max(0, Math.round(game.debt + fx.debt))})`, fx.debt < 0);
  if (fx.infect) add(`신규 감염 약 ${fmtNum(Math.round(fx.infect * PS()))}명 발생`, false);
  if (fx.econ) add(`경제지수 ${sgn(fx.econ)}`, fx.econ > 0);
  if (fx.trust) add(`시민 신뢰 ${sgn(fx.trust)}`, fx.trust > 0);
  if (fx.equity) add(`형평성 ${sgn(fx.equity)}`, fx.equity > 0);
  if (fx.med) add(`의료 안정성 ${sgn(fx.med)}`, fx.med > 0);
  const d = m.days ? ` (${m.days}일간)` : '';
  if (m.beta) add(`전파력 ${m.beta < 1 ? '−' : '+'}${Math.abs(Math.round((m.beta - 1) * 100))}%${d}`, m.beta < 1);
  if (m.contact) add(`접촉 ${m.contact < 1 ? '−' : '+'}${Math.abs(Math.round((m.contact - 1) * 100))}%${d}`, m.contact < 1);
  if (m.beds) add(`병상 ${sgn(Math.round(m.beds * bedScale() * (m.beds > 0 ? 1 + pe.eventBed : 1)))}개${d}${m.beds > 0 && pe.eventBed ? ' (병상 확보계획 반영)' : ''}`, m.beds > 0);
  if (m.vax) add(`하루 접종률 ${m.vax > 0 ? '+' : '−'}${Math.abs(m.vax * 100).toFixed(2)}%p${d}`, m.vax > 0);
  if (m.cost) add(`하루 비용 ${sgn(m.cost)}억${d}`, m.cost < 0);
  if (m.econ) add(`경제 하루 ${sgn(m.econ)}${d}`, m.econ > 0);
  if (m.detect) add(`발견·격리율 ${m.detect > 0 ? '+' : '−'}${Math.abs(Math.round(m.detect * 100))}%p${d}`, m.detect > 0);
  if (m.imp) add(`해외 유입 ${m.imp < 1 ? '−' : '+'}${Math.abs(Math.round((m.imp - 1) * 100))}%${d}`, m.imp < 1);
  if (m.sever) add(`중증화 ${m.sever < 1 ? '−' : '+'}${Math.abs(Math.round((m.sever - 1) * 100))}%${d}`, m.sever < 1);
  if (m.fatal) add(`사망률 ${m.fatal < 1 ? '−' : '+'}${Math.abs(Math.round((m.fatal - 1) * 100))}%${d}`, m.fatal < 1);
  if (ch.risk) add(`${Math.round(ch.risk.p * 100)}% 확률로 추가 악화: ${esc(ch.risk.text)}`, false);
  return out.join('');
}

function evChoiceHtml(ch, i, sel) {
  const fx = fxOf(ch), short = game.budget + (fx.budget || 0) < 0, tags = eventTags(ch);
  const pros = tags.filter(t => t.good).map(t => `${t.name} ${t.text}`.trim()), cons = tags.filter(t => !t.good).map(t => `${t.name} ${t.text}`.trim());
  const need = ch.fx.grant ? `추가 확보 예산 +${fmtNum(fx.budget)}억 (남는 예산 ${fmtNum(game.budget + fx.budget)}억)` : fx.budget < 0 ? `필요 예산 ${Math.abs(fx.budget)}억 (남는 예산 ${fmtNum(game.budget + fx.budget)}억)` : fx.budget > 0 ? `예산 +${fx.budget}억` : '추가 예산 없음';
  const time = (fx.mod && fx.mod.days) ? `확정 즉시 적용 · 효과 ${fx.mod.days}일 지속` : '확정 즉시 1회 적용';
  return `<button class="choice ${i === sel ? 'picked' : ''}" data-i="${i}" ${short ? 'disabled' : ''}>
    <div class="ch-h"><b>${esc(ch.label)}</b>${short ? '<i>예산 부족</i>' : ''}</div>
    <div class="choice-note">${esc(ch.note)}</div>
    <div class="ch-pc">${pros.length ? `<span class="pro">👍 ${pros.join(' · ')}</span>` : ''}${cons.length ? `<span class="con">👎 ${cons.join(' · ')}</span>` : ''}</div>
    <div class="ch-meta">💰 ${need}${fx.debt ? `<br>🏦 재정 부담 ${fx.debt > 0 ? '+' : '−'}${Math.abs(fx.debt)} (현재 ${Math.round(game.debt)} → ${Math.max(0, Math.round(game.debt + fx.debt))})` : ''}<br>⏱ ${time}</div></button>`;
}

// 선택한 대응의 예상 효과·부작용 (선택이 바뀌면 이 부분만 바꾼다)
function evDetailHtml(ev) {
  const sel = game.evSel === undefined ? -1 : game.evSel, ch = ev.choices[sel];
  if (!ch) return '<div class="ev-detail empty"><p class="hint">선택지를 누르면 예상 효과와 부작용이 여기에 강조되어 나옵니다. 왼쪽의 상황 설명은 그대로 보입니다.</p></div>';
  const [cid, why] = conceptsOf(ch);
  return `<div class="ev-detail"><h4>선택한 대응의 예상 효과와 부작용</h4><ul class="ev-fx">${fxLines(ch)}</ul>
    <p class="hint">${CONCEPTS[cid].icon} ${CONCEPTS[cid].name}: ${esc(why)}</p></div>`;
}

function evRightHtml(ev) {
  const sel = game.evSel === undefined ? -1 : game.evSel;
  return `<h4>대응 결정 <small>선택지를 눌러 비교하세요</small></h4>
    <div class="choices">${ev.choices.map((c, i) => evChoiceHtml(c, i, sel)).join('')}</div><div id="ev-detail-slot">${evDetailHtml(ev)}</div>
    <div class="ev-foot"><span class="hint">▲▼ 등은 게임이 가정한 값입니다. 확정하기 전에는 아무 효과도 적용되지 않습니다.</span>
      <button id="ev-confirm" class="big" ${sel < 0 ? 'disabled' : ''} title="${sel < 0 ? '먼저 대응 선택지를 고르세요' : ''}">이 대응으로 확정</button></div>`;
}

// 선택은 즉시 표시한다: 눌린 선택지 강조 + 효과 설명 부분만 교체 (전체를 다시 그리지 않으므로 클릭이 사라지지 않는다)
function pickEventChoice(i) {
  const ev = game.pending;
  if (!ev || !ev.choices[i] || game.evSel === i) return;
  const c = document.querySelector('#ev-right .choice[data-i="' + i + '"]');
  if (!c || c.disabled) return;
  game.evSel = i;
  document.querySelectorAll('#ev-right .choice').forEach((x, k) => x.classList.toggle('picked', k === i));
  const slot = document.getElementById('ev-detail-slot');
  slot.innerHTML = evDetailHtml(ev);
  const cf = document.getElementById('ev-confirm');
  cf.disabled = false; cf.title = '';
}

// 버튼은 창을 다시 그려도 유지되도록 위임으로 한 번만 연결한다
function buildEventWindow() {
  document.getElementById('event-box').addEventListener('click', e => {
    if (e.target.closest('#ev-dismiss')) return dismissEvent();
    const ch = e.target.closest('#ev-right .choice');
    if (ch) return pickEventChoice(Number(ch.dataset.i));
    const cf = e.target.closest('#ev-confirm');
    if (cf && !cf.disabled && game.evSel >= 0) { cf.disabled = true; cf.textContent = '적용 중…'; chooseEvent(game.evSel); }   // 누르는 즉시 잠가 중복 확정을 막는다
  });
}

function renderEventRight(ev) {
  const right = document.getElementById('ev-right');
  const top = right.scrollTop;
  right.innerHTML = evRightHtml(ev);
  right.scrollTop = top;
}

function showEvent(ev) {
  const box = document.getElementById('event-box');
  const key = ev.id + ':' + game.st.day;
  if (box.dataset.key !== key || !box.firstChild) {   // 같은 사건을 다시 열 때는 내용을 다시 만들지 않는다 (스크롤·선택 그대로)
    box.dataset.key = key;
    box.innerHTML = `<div class="ev-top"><span class="ev-tag">⚠ 특별사건 · 게임 일시정지 중</span>
        <button id="ev-dismiss" class="ghost" title="결정을 보류하고 현황을 확인합니다. 게임은 멈춘 채 유지됩니다.">잠시 닫기 ✕</button></div>
      <div class="ev-grid"><div class="ev-left" id="ev-left">${evLeftHtml(ev)}</div><div class="ev-right" id="ev-right"></div></div>`;
    renderEventRight(ev);
  }
  showModal('event');
  renderAll();
}
