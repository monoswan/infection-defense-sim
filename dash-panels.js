// dash-panels.js — 하단 독(상황 파악 / 대응 결정 / 결과 분석 / 학습)과 화면 전환, 이벤트 창 임시 닫기
// 화면(view)은 팝업이 아니라 콘텐츠 영역을 대체한다. 한 번에 하나만 보이고, game 상태는 그대로 유지된다.

const VIEW_IDS = ['laws', 'medical', 'detail', 'compare', 'learn', 'evlog', 'alerts', 'records'];
// 독 그룹별 하위 화면. go 문자열은 openPanel이 해석한다.
const GROUPS = {
  home: [['home', '🏠 현황'], ['alerts', '🔔 알림'], ['evlog', '🗂 이벤트 기록']],
  act: [['policy', '📜 정책 관리'], ['medical', '🏥 의료자원']],
  analyze: [['detail-pane:stats', '📊 전체 지표'], ['detail-pane:charts', '📉 상세 그래프'], ['detail-pane:map', '🗺 도시 지도'], ['compare', '🔬 정책 비교']],
  learn: [['learn', '📘 재난관리 학습'], ['records', '🏆 기록·업적']],
};
const lastInGroup = { home: 'home', act: 'policy', analyze: 'detail-pane:stats', learn: 'learn' };
let detailPane = 'stats';

function hideViews() { for (const id of VIEW_IDS) document.getElementById(id).classList.add('hidden'); }
function hidePanels() { hideViews(); hideModal('event', false); }   // 이벤트는 미해결 상태로 남는다

// 지금 보이는 화면을 'go' 문자열로 돌려준다 (없으면 'home')
function currentGo() {
  const v = VIEW_IDS.find(id => !document.getElementById(id).classList.contains('hidden'));
  if (!v) return 'home';
  return { laws: 'policy', detail: 'detail-pane:' + detailPane }[v] || v;
}
const groupOf = go => Object.keys(GROUPS).find(g => GROUPS[g].some(([k]) => k === go)) || 'home';

// go: 'policy' | 'medical' | 'detail:지표이름' | 'detail-pane:charts' | 'compare' | 'learn' | 'records' | 'evlog' | 'alerts' | 'event' | 'home'
function openPanel(go) {
  const [name, arg] = String(go).split(/:(.*)/s);
  if (name === 'event') { hideViews(); if (game.pending) showEvent(game.pending); syncDock(); return; }
  hidePanels();
  if (name === 'policy') openPolicies();
  else if (name === 'medical') { document.getElementById('medical').classList.remove('hidden'); renderMedical(); }
  else if (name === 'compare') openCompare();
  else if (name === 'learn') openLearn();
  else if (name === 'records') openRecords();
  else if (name === 'detail') showDetail('stats', arg);
  else if (name === 'detail-pane') showDetail(arg || 'stats');
  else if (name === 'evlog') { document.getElementById('evlog').classList.remove('hidden'); renderEvlog(); }
  else if (name === 'alerts') { document.getElementById('alerts').classList.remove('hidden'); renderAlerts(); }
  syncDock();
}

function syncDock() {
  const go = currentGo(), g = groupOf(go);
  if (g !== 'home') lastInGroup[g] = go;   // 🏠를 누르면 항상 현황으로 돌아온다
  document.querySelectorAll('#dock .dock-main button').forEach(b => b.classList.toggle('on', b.dataset.group === g));
  setHtml(document.getElementById('dock-sub'), GROUPS[g].map(([k, t]) => {
    const n = k === 'alerts' && (game.alerts || []).length ? ` <i class="badge">${game.alerts.length}</i>` : '';
    return `<button data-go="${k}" class="${k === go ? 'on' : ''}">${t}${n}</button>`;
  }).join(''));
  if (go === 'home') drawTrend();
}

function setBarSizes() {
  const r = document.documentElement.style;
  r.setProperty('--topH', document.getElementById('topbar').offsetHeight + 'px');
  r.setProperty('--dockH', document.getElementById('dock').offsetHeight + 'px');
}

function showDetail(pane, label) {
  detailPane = pane || detailPane;
  document.getElementById('detail').classList.remove('hidden');
  for (const p of ['stats', 'charts', 'map']) document.getElementById('dpane-' + p).classList.toggle('hidden', p !== detailPane);
  renderStats();
  chartsDirty = true;   // 그래프는 보일 때만 그리므로 열 때 한 번 다시 그린다
  if (detailPane === 'charts' || detailPane === 'map') windowResized();
  document.querySelectorAll('#stats .stat').forEach(s => s.classList.remove('hl'));
  if (label) {
    const el = [...document.querySelectorAll('#stats .stat')].find(s => s.dataset.label === label);
    if (el) { el.classList.add('hl'); el.scrollIntoView({ block: 'center' }); }
  }
}

function renderAlerts() {
  const list = game.alerts || [];
  setHtml(document.getElementById('alerts-body'), list.length
    ? list.map(a => `<button class="alert-item ${a.kind}" data-go="${esc(a.go)}"><b>${a.icon} ${esc(a.title)}</b><span>${esc(a.msg)}</span></button>`).join('')
    : '<p class="summary">현재 경고가 없습니다.</p>');
}

function renderEvlog() {
  const d = game.decisions || [];
  setHtml(document.getElementById('decisions'), d.length
    ? '<ul class="declist">' + d.slice().reverse().map(x =>
      `<li>${x.day}일차 · ${x.icon} <b>${esc(x.title)}</b><br>→ ${esc(x.label)}${x.bad ? ` <span class="bad-note">(${esc(x.bad)})</span>` : ''}</li>`).join('') + '</ul>'
    : '<p class="hint">아직 내린 결정이 없습니다. 특별사건이 발생하면 여기에 쌓입니다.</p>');
}

// 열려 있는 화면만 새로 그린다 (renderAll마다 호출)
function renderPanelsLive() {
  if (!document.getElementById('alerts').classList.contains('hidden')) renderAlerts();
  if (!document.getElementById('evlog').classList.contains('hidden')) renderEvlog();
  syncDock();
}

// 특별사건 창만 잠깐 닫는다. 이벤트·선택지·일시정지는 그대로 유지된다.
function dismissEvent() {
  hideModal('event');
  renderAll();
}

function buildDash() {
  window.addEventListener('resize', setBarSizes);
  if (window.ResizeObserver) { const ro = new ResizeObserver(setBarSizes); ro.observe(document.getElementById('topbar')); ro.observe(document.getElementById('dock')); }   // 메뉴 높이가 바뀔 때만 계산 (매 렌더마다 레이아웃을 읽지 않는다)
  setBarSizes();
  buildPolPager();
  buildPrepSetup();
  buildEventWindow();
  document.querySelectorAll('#dock .dock-main button').forEach(b => {
    b.onclick = () => openPanel(lastInGroup[b.dataset.group]);
  });
  document.getElementById('dock-sub').onclick = e => { const t = e.target.closest('[data-go]'); if (t) openPanel(t.dataset.go); };
  document.getElementById('btn-pending-ev').onclick = () => openPanel('event');
  document.getElementById('btn-result').onclick = reopenResult;
  const go = e => { const t = e.target.closest('[data-go]'); if (t) openPanel(t.dataset.go); };
  document.getElementById('dash').addEventListener('click', go);
  document.getElementById('dash').addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { const t = e.target.closest('[data-go]'); if (t) { e.preventDefault(); openPanel(t.dataset.go); } }
  });
  document.getElementById('alerts-body').onclick = go;
  for (const [btn, id] of [['detail-close', 'detail'], ['alerts-close', 'alerts'], ['evlog-close', 'evlog']]) {
    document.getElementById(btn).onclick = () => document.getElementById(id).classList.add('hidden');
  }
  // 바깥 클릭·닫기·Esc 등 어떤 방식으로 닫아도 독 표시가 따라가도록 한다
  const obs = new MutationObserver(syncDock);
  for (const id of VIEW_IDS) {
    obs.observe(document.getElementById(id), { attributes: true, attributeFilter: ['class'] });
    document.getElementById(id).onclick = null;
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hideViews(); });
}
