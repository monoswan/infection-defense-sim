// ui-core.js — 렌더 게이트와 공통 UI 도우미: 클릭이 사라지는 문제의 근본 원인(누르는 사이 DOM 교체)을 막는다
// 1) setHtml: 내용이 같으면 DOM을 교체하지 않는다  2) 포인터를 누르고 있는 동안 화면 갱신을 보류했다가 click 처리 뒤에 반영한다
// 3) requestRender: 같은 프레임의 여러 갱신 요청을 한 번으로 합친다  4) showModal/hideModal: 짧은 열기·닫기 전환
// 감염병 계산은 건드리지 않는다. 화면을 그리는 시점만 정한다.

const REDUCED_MOTION = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

function setHtml(el, html) {
  if (!el || el._h === html) return false;
  el._h = html;
  el.innerHTML = html;
  return true;
}
function setText(el, t) { if (el && el.textContent !== t) el.textContent = t; }
const isShown = id => { const e = document.getElementById(id); return !!e && !e.classList.contains('hidden'); };

// ── 포인터를 누르고 있는 동안에는 화면을 갈아엎지 않는다 ──
let uiPressing = false, renderDeferred = false, renderQueued = false, pressSafety = null;
function endPress() {
  if (!uiPressing) return;
  uiPressing = false;
  clearTimeout(pressSafety);
  if (renderDeferred) setTimeout(() => { if (!uiPressing && renderDeferred) { renderDeferred = false; renderAll(); } }, 0);   // click 이벤트가 처리된 뒤에 반영
}
document.addEventListener('pointerdown', () => {
  uiPressing = true;
  clearTimeout(pressSafety);
  pressSafety = setTimeout(endPress, 2500);   // 포인터 해제를 놓쳐도 갱신이 영영 멈추지 않도록
}, { capture: true, passive: true });
// pointerup에서 '누름 종료'를 즉시 처리한다: 이어서 오는 click 핸들러의 화면 갱신은 바로 반영되고, 누르는 동안 보류된 갱신만 click 처리 뒤로 미뤄진다
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, endPress, { capture: true, passive: true });
window.addEventListener('blur', endPress);

// 화면 전체 갱신 진입점: 누르는 중이면 보류, 아니면 즉시 (정책 시행 직후처럼 방금 클릭을 처리한 뒤에는 즉시 반영된다)
function renderAll() {
  if (uiPressing) { renderDeferred = true; return; }
  renderQueued = false;
  renderDeferred = false;
  renderAllNow();
}
// 하루가 지나는 갱신: 같은 프레임의 여러 요청(고배속에서 한 프레임에 여러 날)을 한 번으로 합친다
function requestRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { if (renderQueued) renderAll(); });
}

// ── 같은 버튼을 짧은 시간에 다시 누르는 것(연타)을 막는다 (병상 확충처럼 누를 때마다 비용이 드는 행동용) ──
const lastActAt = {};
function tooSoon(key, ms = 450) {
  const n = performance.now();
  if (n - (lastActAt[key] || -1e9) < ms) return true;
  lastActAt[key] = n;
  return false;
}

// ── 모달 열기/닫기 전환 (약 180ms). 닫히는 동안은 클릭을 막지 않고 뒤 화면으로 통과시킨다 ──
function showModal(el) {
  if (typeof el === 'string') el = document.getElementById(el);
  clearTimeout(el._t);
  el.classList.remove('leaving');
  const wasHidden = el.classList.contains('hidden');
  el.classList.remove('hidden');
  if (wasHidden && !REDUCED_MOTION.matches) { el.classList.remove('entering'); void el.offsetWidth; el.classList.add('entering'); el._t = setTimeout(() => el.classList.remove('entering'), 220); }
}
function hideModal(el, animate = true) {
  if (typeof el === 'string') el = document.getElementById(el);
  if (el.classList.contains('hidden')) return;
  clearTimeout(el._t);
  el.classList.remove('entering');
  if (!animate || REDUCED_MOTION.matches) { el.classList.add('hidden'); el.classList.remove('leaving'); return; }
  el.classList.add('leaving');
  el._t = setTimeout(() => { el.classList.add('hidden'); el.classList.remove('leaving'); requestRender(); }, 170);   // 닫힘이 끝난 뒤 이 창에 의존하는 표시(결과 보기 버튼 등)를 갱신
}
