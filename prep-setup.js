// prep-setup.js — 게임 시작 전 Preparedness(재난 대비) 정책 선택 창
// 창이 떠 있는 동안 게임은 0일차에 멈춰 있다. 확인하면 선택한 정책을 0일차에 시행(비용·준비 기간 적용)하고 1배속으로 시작한다.
// 시뮬레이션 계산은 건드리지 않고 기존 행동(applyAction 'pol')만 쓴다.

const prepSel = {};   // 선택한 단계: { plan: 0|1, ... }

function prepSetupCost(key, v) { return Math.round(POLICY_FX[key].setup[v] * costK(key)); }
function prepDailyCost(key, v) { return POLICY_FX[key].daily[v] * costK(key); }
function prepSetupTotals() {
  let setup = 0, daily = 0, n = 0;
  for (const k of PREP_KEYS) { const v = prepSel[k] || 0; if (v) { setup += prepSetupCost(k, v); daily += prepDailyCost(k, v); n++; } }
  return { setup, daily, n };
}

function prepRowHtml(key, tot) {
  const def = POLICY_FX[key], meta = PREP_META[key], cur = prepSel[key] || 0;
  const activeDay = def.delay + SCN.lawDelay, t = prepTimingAt(activeDay);
  const btns = def.levels.map((name, v) => {
    const extra = v ? prepSetupCost(key, v) - (cur ? prepSetupCost(key, cur) : 0) : 0;
    const short = v && tot.setup + extra > game.budget;
    return `<button data-key="${key}" data-v="${v}" class="${v === cur ? 'on' : ''}" ${short ? 'disabled title="예산이 부족합니다"' : ''}>${esc(name)}${v ? ` (${prepSetupCost(key, v)}억)` : ''}</button>`;
  }).join('');
  return `<article class="ps-row ${cur ? 'picked' : ''}">
    <div class="ps-top"><div class="ps-name">${meta.icon} ${esc(meta.name)}</div><div class="seg ps-seg">${btns}</div></div>
    <div class="pc-chips"><span>💰 ${pcCostChip(key)}</span><span>⏱ 준비 ${def.delay + SCN.lawDelay}일 → ${activeDay}일차부터 효과 (배율 ${Math.round(t * 100)}%)</span></div>
    <p class="ps-eff">${esc(meta.short)}</p></article>`;
}

function renderPrepSetup() {
  const tot = prepSetupTotals(), left = game.budget - tot.setup;
  const c = COUNTRY_BY_ID[SCN.id], days = tot.daily > 0 ? Math.floor(left / tot.daily) : null;
  document.getElementById('ps-list').innerHTML = PREP_KEYS.map(k => prepRowHtml(k, tot)).join('');
  document.getElementById('ps-summary').innerHTML = `<div><span>선택</span><b>${tot.n}개</b></div>
    <div><span>시행 비용</span><b>${fmtNum(tot.setup)}억 <small>(초기 예산의 ${Math.round(tot.setup / BUDGET * 100)}%)</small></b></div>
    <div><span>하루 유지비</span><b>${tot.daily.toFixed(1)}억</b></div>
    <div><span>남는 예산</span><b class="${left < BUDGET * 0.8 ? 'mid' : ''}">${fmtNum(left)}억</b></div>`;
  const go = document.getElementById('ps-go');
  go.textContent = tot.n ? `선택한 ${tot.n}개로 시작` : '정책을 선택하세요';
  go.disabled = !tot.n;
  document.getElementById('ps-title-sub').textContent = c ? `${c.name} · 초기 예산 ${fmtNum(BUDGET)}억(가상)` : '';
}

// 시작 전 창 열기: 게임을 멈추고 선택을 초기화한다
function openPrepSetup() {
  game.speed = 0;
  PREP_KEYS.forEach(k => { prepSel[k] = 0; });
  document.getElementById('prep-setup').classList.remove('hidden');
  renderPrepSetup();
  renderAll();
}

function startFromPrepSetup(skip) {
  const names = [];
  let paid = 0;
  if (!skip) {
    for (const k of PREP_KEYS) {
      const v = prepSel[k] || 0;
      if (!v) continue;
      const b0 = game.budget;
      if (applyAction(game, { t: 'pol', key: k, v }).ok) { names.push(PREP_META[k].name); paid += b0 - game.budget; }
    }
  }
  document.getElementById('prep-setup').classList.add('hidden');
  game.speed = 1;
  renderAll();
  notifyStart();
  if (names.length) { notify(`대비 정책 ${names.length}개 시행 (−${fmtNum(paid)}억): ${names.join(', ')}. 준비 기간이 지나야 효과가 납니다.`); setConceptCard(`${CONCEPTS.preparedness.icon} <b>${CONCEPTS.preparedness.name}</b> — ${CONCEPTS.preparedness.short}. 위기가 커지기 전에 미리 투자했습니다.`); }
}

function buildPrepSetup() {
  document.getElementById('ps-list').onclick = e => {
    const b = e.target.closest('button[data-key]');
    if (!b || b.disabled) return;
    const k = b.dataset.key, v = Number(b.dataset.v);
    prepSel[k] = prepSel[k] === v ? 0 : v;   // 같은 단계를 다시 누르면 해제
    renderPrepSetup();
  };
  document.getElementById('ps-go').onclick = () => startFromPrepSetup(false);
  document.getElementById('ps-skip').onclick = () => startFromPrepSetup(true);
}
