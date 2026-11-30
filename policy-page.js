// policy-page.js — 대응 결정 화면: 왼쪽 '자세한 상황' + 오른쪽 '재난관리 단계별 정책'(하단 페이지 넘김, 한 페이지에 한 단계)
// 정책 카드·시행/해제 버튼은 policy-ui.js의 것을 그대로 쓰고, 여기서는 배치와 페이지 이동만 맡는다.

function renderPolLeft() {
  const el = document.getElementById('pol-left');
  if (!el) return;
  const alerts = computeAlerts().filter(a => a.id !== 'event').slice(0, 3);
  const used = activePolicyList();
  const html = `<h3>📊 현재 상황</h3>${evStatusHtml()}
    <h4>⚠ 주요 위험</h4>
    ${alerts.length ? `<ul class="ev-list">${alerts.map(a => `<li class="${a.kind === 'crit' ? 'bad' : ''}">${a.icon} <b>${esc(a.title)}</b> — ${esc(a.msg)}</li>`).join('')}</ul>` : '<p class="hint">지금은 긴급한 위험이 없습니다.</p>'}
    <h4>📈 감염 추세 <small>현재 감염자 · 정책 시행 시점 ▲</small></h4>
    <div class="pol-chart"><canvas id="pol-trend"></canvas></div>
    <h4>🛡 시행 중인 정책 ${used.length}개</h4>
    ${used.length ? `<div class="pol-used">${used.map(t => `<span class="chip pol">${esc(t)}</span>`).join('')}</div>` : '<p class="hint">아직 시행 중인 정책이 없습니다. 오른쪽에서 고르세요.</p>'}
    <p class="hint">정책은 선택한 다음 날부터, 대비 정책은 준비 기간이 지난 뒤부터 효과가 납니다.</p>`;
  const changed = setHtml(el, html);
  const cv = document.getElementById('pol-trend');
  const key = cv.clientWidth + 'x' + cv.clientHeight + ':' + game.hist.length + ':' + game.log.length;   // 같은 데이터면 다시 그리지 않는다
  if (!changed && cv._k === key) return;
  cv._k = key;
  drawResChart(cv, [{ vals: game.hist.map(p => p.active), color: '#38bdf8', label: '현재 감염자', area: true }], policyStartMarks(game));
}

function renderPolPager() {
  const el = document.getElementById('pol-pager');
  if (!el) return;
  setHtml(el, `<button id="pp-prev" ${polPage === 0 ? 'disabled' : ''}>◀ 이전</button>
    <div class="pp-tabs">${PHASE_PAGES.map((id, i) => {
      const ph = PHASE_BY_ID[id];
      return `<button data-pp="${i}" class="${i === polPage ? 'on' : ''}" title="${ph.ko}"><span class="pp-ic">${ph.icon}</span><span class="pp-nm">${ph.name}</span><i>${phaseUsed(ph)}/${ph.keys.length}</i></button>`;
    }).join('')}</div>
    <span class="pp-count">${polPage + 1} / ${PHASE_PAGES.length}</span>
    <button id="pp-next" class="primary" ${polPage === PHASE_PAGES.length - 1 ? 'disabled' : ''}>다음 ▶</button>`);
}

function goPolPage(i) {
  polPage = Math.max(0, Math.min(PHASE_PAGES.length - 1, i));
  renderPolicies();
  const list = document.getElementById('laws-list');
  list.scrollTop = 0;
  list.classList.remove('flip'); void list.offsetWidth; list.classList.add('flip');   // 부드러운 전환
}

function buildPolPager() {
  document.getElementById('pol-pager').onclick = e => {
    if (e.target.closest('#pp-prev')) return goPolPage(polPage - 1);
    if (e.target.closest('#pp-next')) return goPolPage(polPage + 1);
    const b = e.target.closest('button[data-pp]');
    if (b) goPolPage(Number(b.dataset.pp));
  };
}
