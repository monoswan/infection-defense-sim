// result-nav.js — 결과 화면 틀: 고정 헤더(점수·등급) + 페이지 5장 + 이전/번호/다음. 페이지 안에는 스크롤이 없다.

const RES_PAGES = ['종합 결과', '확산 분석', '정책·결정', '비교 시뮬레이션', '재난관리 학습'];
let resIdx = 0, resCtx = null;

function resDrawChart(i, force) {
  const { w, res } = resCtx;
  const cv = document.querySelector(`#res-page-${i} .rp-canvas`);
  if (!cv) return;
  const key = cv.clientWidth + 'x' + cv.clientHeight + ':' + (cv.dataset.chart === 'sim' ? resSim.sel : 0);
  if (!force && cv._k === key) return;   // 이미 그린 그래프는 다시 계산하지 않는다
  cv._k = key;
  if (cv.dataset.chart === 'spread') {
    const f = spreadFacts(w, res.base);
    drawResChart(cv, [
      { vals: w.hist.map(p => p.active), color: '#38bdf8', label: '실제 현재 감염자', area: true },
      { vals: res.base.hist.map(p => p.active), color: '#94a3b8', dash: true, label: '정책 없이' },
    ], policyStartMarks(w), f.peak);
  } else {
    const alt = resSim.list[resSim.sel];
    drawResChart(cv, [
      { vals: w.hist.map(p => p.active), color: '#38bdf8', label: '실제 플레이', area: true },
      { vals: alt.world.hist.map(p => p.active), color: '#fb923c', dash: true, label: alt.label },
    ]);
  }
}

function resGo(i) {
  resIdx = Math.max(0, Math.min(RES_PAGES.length - 1, i));
  document.getElementById('res-track').style.transform = `translateX(-${resIdx * 100}%)`;
  document.querySelectorAll('.res-page').forEach((p, k) => p.classList.toggle('cur', k === resIdx));
  document.querySelectorAll('#res-dots button').forEach((b, k) => b.classList.toggle('on', k === resIdx));
  document.getElementById('res-prev').disabled = resIdx === 0;
  document.getElementById('res-next').disabled = resIdx === RES_PAGES.length - 1;
  document.getElementById('res-count').textContent = `${resIdx + 1} / ${RES_PAGES.length}`;
  resDrawChart(resIdx);
}

function resHeader(w, res) {
  const c = COUNTRY_BY_ID[SCN.id], e = res.ending, g = resGrade(res);
  return `<header class="res-head">
    <div class="rh-left"><div class="rh-kicker">🏁 게임 종료 · ${flagHtml(c)} ${esc(c.name)} · ${w.st.day}일</div>
      <div class="rh-title ${e.pass ? 'pass' : 'fail'}">${e.icon} ${e.title}</div><div class="rh-line">${esc(e.text)}</div></div>
    <div class="rh-score" title="가중 평균 종합 점수와 등급 (S≥86, A≥78, B≥62, 그 미만 C, 의료체계 붕괴 D)"><div class="rh-num">${res.total}<small>/100</small></div><div class="rh-grade g-${g}">${g}</div></div>
  </header>`;
}

function showResult() {
  const w = game, res = calcResult(w), missions = missionStatus(w), ach = evaluateAchievements(w, res);
  saveRecord(w, res, missions, ach);
  resCtx = { w, res };
  const pages = [resPage1(w, res, missions, ach), resPage2(w, res), resPage3(w), resPage4(w, res), resPage5(w, res)];
  const box = document.getElementById('result');
  box.innerHTML = `<div class="res-screen">${resHeader(w, res)}
    <div class="res-view"><div class="res-track" id="res-track">${pages.map((p, i) => `<section class="res-page" id="res-page-${i}">${p}</section>`).join('')}</div></div>
    <footer class="res-nav"><button id="res-prev">◀ 이전</button>
      <div class="res-pager"><div id="res-dots">${RES_PAGES.map((t, i) => `<button data-i="${i}" title="${t}">${i + 1}</button>`).join('')}</div><span id="res-count"></span></div>
      <button id="res-next" class="primary">다음 ▶</button></footer></div>`;
  showModal(box);   // 부드럽게 나타난다
  document.getElementById('res-prev').onclick = () => resGo(resIdx - 1);
  document.getElementById('res-next').onclick = () => resGo(resIdx + 1);
  document.getElementById('res-dots').onclick = e => { const b = e.target.closest('button[data-i]'); if (b) resGo(Number(b.dataset.i)); };
  document.querySelector('.rp-chips').onclick = e => {
    const b = e.target.closest('button[data-sc]'); if (!b) return;
    resSim.sel = Number(b.dataset.sc);
    document.querySelectorAll('.rp-chip').forEach((x, k) => x.classList.toggle('on', k === resSim.sel));
    document.getElementById('rp-sim').innerHTML = resSimBody();
    resDrawChart(3);
  };
  document.getElementById('res-again').onclick = restartGame;
  document.getElementById('res-select').onclick = () => { game.ended = true; goToSelect(); };
  document.getElementById('res-analyze').onclick = () => { hideModal(box); renderDash(); openPanel('compare'); };
  document.getElementById('res-records').onclick = () => { hideModal(box); renderDash(); openPanel('records'); };
  resGo(0);
  return res;
}

// 결과 화면을 닫고 게임 화면을 둘러본 뒤 다시 열 수 있다
function reopenResult() {
  if (!resCtx) return;
  hidePanels();
  showModal('result');
  renderDash();
  resGo(resIdx);
}

window.addEventListener('resize', () => {
  if (!document.getElementById('result').classList.contains('hidden') && resCtx) resDrawChart(resIdx);
});
document.addEventListener('keydown', e => {
  if (document.getElementById('result').classList.contains('hidden') || !resCtx) return;
  if (e.key === 'ArrowRight') resGo(resIdx + 1);
  if (e.key === 'ArrowLeft') resGo(resIdx - 1);
});
