// result-pages2.js — 결과 화면 4~5페이지 (비교 시뮬레이션 / 재난관리 학습)와 그래프 그리기

// 선·면 그래프. series: [{vals, color, dash, label, area}], marks: [{day, color}]
function drawResChart(cv, series, marks = [], peakDay = null) {
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const fmtAxis = v => (v >= 1e8 ? +(v / 1e8).toFixed(1) + '억' : v >= 1e4 ? +(v / 1e4).toFixed(1) + '만' : fmtNum(v));
  const L = 46, R = 10, T = 22, B = 20;
  const n = Math.max(...series.map(s => s.vals.length));
  const yMax = niceMax(Math.max(10, ...series.map(s => Math.max(...s.vals))));
  const X = i => L + i / Math.max(1, n - 1) * (w - L - R);
  const Y = v => T + (1 - v / yMax) * (h - T - B);
  ctx.font = '11px "Noto Sans KR", sans-serif';
  ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = '#243247'; ctx.lineWidth = 1; ctx.textAlign = 'right';
  for (let k = 0; k <= 3; k++) {
    const v = yMax * k / 3, y = Y(v);
    ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(w - R, y); ctx.stroke();
    ctx.fillText(fmtAxis(Math.round(v)), L - 5, y + 4);
  }
  ctx.textAlign = 'center';
  for (let d = 0; d < n; d += 30) ctx.fillText(d + '일', X(d), h - 5);
  for (const m of marks) {
    ctx.fillStyle = m.color || '#fbbf24';
    ctx.beginPath(); ctx.moveTo(X(m.day), h - B - 1); ctx.lineTo(X(m.day) - 4, h - B + 7); ctx.lineTo(X(m.day) + 4, h - B + 7); ctx.fill();
  }
  for (const s of series) {
    ctx.beginPath(); s.vals.forEach((v, i) => (i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v))));
    if (s.area) {
      ctx.save(); ctx.lineTo(X(s.vals.length - 1), Y(0)); ctx.lineTo(X(0), Y(0));
      const g = ctx.createLinearGradient(0, T, 0, h - B); g.addColorStop(0, s.color + '55'); g.addColorStop(1, s.color + '00');
      ctx.fillStyle = g; ctx.fill(); ctx.restore();
      ctx.beginPath(); s.vals.forEach((v, i) => (i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v))));
    }
    ctx.setLineDash(s.dash ? [6, 4] : []); ctx.strokeStyle = s.color; ctx.lineWidth = s.dash ? 2 : 2.8; ctx.lineJoin = 'round'; ctx.stroke(); ctx.setLineDash([]);
  }
  if (peakDay !== null && series[0]) {
    const v = series[0].vals[peakDay];
    ctx.fillStyle = '#f1f5f9'; ctx.beginPath(); ctx.arc(X(peakDay), Y(v), 4, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = peakDay > n * 0.7 ? 'right' : 'left'; ctx.fillText('정점 ' + fmtAxis(v), X(peakDay) + (peakDay > n * 0.7 ? -8 : 8), Y(v) - 6);
  }
  ctx.textAlign = 'left'; let lx = L + 4;
  for (const s of series) {
    ctx.fillStyle = s.color; ctx.fillRect(lx, 6, 14, 3);
    ctx.fillStyle = '#cbd5e1'; ctx.fillText(s.label, lx + 18, 11); lx += 24 + ctx.measureText(s.label).width;
  }
}

// 정책을 처음 켠 날 (그래프 아래 ▲ 표시)
function policyStartMarks(w) {
  const out = [];
  for (const key of ALL_POLICIES) {
    const i = levelSeries(w, key).findIndex(v => v > 0);
    if (i >= 0) out.push({ day: i, color: '#fbbf24' });
  }
  return out;
}

// ── 페이지 4: 비교 시뮬레이션 ──
const resSim = { w: null, res: null, list: null, sel: 0 };

function resScenarios(w, res) {
  const list = [{ id: 'none', label: '정책을 쓰지 않았다면', world: res.base }];
  const used = resPolicyRows(w).rows.filter(r => r.imp.infectionsAverted > 0).sort((a, b) => b.imp.infectionsAverted - a.imp.infectionsAverted).slice(0, 2);
  for (const r of used) list.push({ id: 'rm-' + r.key, label: `${POLICY_META[r.key].name.split(' ')[0]} 없이`, world: r.key && compareRun({ mode: 'remove', key: r.key }).B });
  if (used[0]) list.push({ id: 'early', label: `${POLICY_META[used[0].key].name.split(' ')[0]} 14일 일찍`, world: compareRun({ mode: 'shift', key: used[0].key, days: -14 }).B });
  return list;
}

function resSimBody() {
  const { w, list, sel } = resSim, alt = list[sel].world;
  const a = summarizeWorld(w), b = summarizeWorld(alt);
  const rows = ['cum', 'dead', 'overflowDays', 'econ', 'budget'].map(k => {
    const r = COMPARE_ROWS.find(x => x.k === k), d = b[k] - a[k];
    const good = d === 0 ? '' : (r.better ? d > 0 : d < 0) ? 'good' : 'bad';   // 가상 시나리오가 더 좋은가
    const dt = d === 0 ? '같음' : (d > 0 ? '+' : '−') + r.fmt(Math.abs(d)).replace('-', '');
    return `<tr class="${k === 'overflowDays' || k === 'budget' ? 'opt' : ''}"><td>${r.label}</td><td>${r.fmt(a[k])}</td><td>${r.fmt(b[k])}</td><td class="${good}">${dt}</td></tr>`;
  }).join('');
  const dc = b.cum - a.cum, dd = b.dead - a.dead, de = b.econ - a.econ;
  const word = (v, hi, lo) => (v > 0 ? hi : lo);
  const text = `가상 시나리오에서는 실제보다 감염자 ${fmtNum(Math.abs(dc))}명 ${word(dc, '많고', '적고')}, 사망자 ${fmtNum(Math.abs(dd))}명 ${word(dd, '많고', '적고')}, 경제지수는 ${Math.abs(de).toFixed(1)} ${word(de, '높습니다', '낮습니다')}.`;
  return `<div class="rp-chart-wrap"><canvas class="rp-canvas" data-chart="sim"></canvas></div>
    <div class="rp-sim-table"><table class="rp-table"><thead><tr><th>지표</th><th>실제 플레이</th><th>가상</th><th>차이</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="rp-note">${text}<br><span class="hint opt">같은 이벤트·난수 조건에서 정책만 바꾼 게임 가정 시뮬레이션입니다.</span></p></div>`;
}

function resPage4(w, res) {
  resSim.w = w; resSim.res = res; resSim.list = resScenarios(w, res); resSim.sel = 0;
  const chips = resSim.list.map((s, i) => `<button class="rp-chip ${i === 0 ? 'on' : ''}" data-sc="${i}">${esc(s.label)}</button>`).join('');
  return `${pageTitle(4, '비교 시뮬레이션', '실제 플레이 vs 다른 정책을 썼다면')}
    <div class="rp-chips">${chips}</div><div class="rp-sim" id="rp-sim">${resSimBody()}</div>`;
}

// ── 페이지 5: 재난관리 학습 결과 ──
function resPage5(w, res) {
  const a = strategyAnalysis(w, res), compact = RES_COMPACT();
  const four = ['mitigation', 'preparedness', 'response', 'recovery'].map(k => {
    const v = Math.round(a.score[k]), c = CONCEPTS[k];
    return `<div class="rp-bar"><div class="rp-bar-h"><span>${c.icon} ${c.name}</span><b style="color:${scoreColor(v)}">${v}</b></div>
      <div class="bar"><i style="width:${v}%;background:${scoreColor(v)}"></i></div><div class="rp-bar-s opt">${c.short}</div></div>`;
  }).join('');
  const cases = HISTORY.filter(h => h.country === SCN.id && h.type === 'measure').slice(0, compact ? 1 : 3).map(h => {
    const days = levelSeries(w, h.policy).filter(v => v > 0).length;
    return `<li><span class="rp-case-real">📖 ${esc(h.name)} <small>(${esc(h.when)})</small></span><span class="rp-case-me">🎮 ${POLICY_META[h.policy] ? POLICY_META[h.policy].icon : ''} ${days ? days + '일 시행' : '시행 안 함'}</span></li>`;
  }).join('');
  const lessons = [STRATEGY_STYLE[a.best], '개선할 점: ' + STRATEGY_GAP[a.worst], '완화·대비는 위기 전에, 대응·복구는 위기 후에 — 네 단계는 순환하며, 정답 없이 가치 사이의 상충을 관리하는 일입니다.']
    .slice(0, compact ? 2 : 3).map(t => `<li>${esc(t)}</li>`).join('');
  return `${pageTitle(5, '재난관리 학습 결과', '내가 쓴 전략과 핵심 교훈')}
    <div class="rp-bars rp-bars4">${four}</div>
    <div class="rp-cols"><div class="rp-col"><h4>📖 실제 코로나19 대응 사례 vs 내 선택</h4><ul class="rp-cases">${cases || '<li class="hint">정리된 사례가 없습니다.</li>'}</ul></div>
    <div class="rp-col"><h4>💡 핵심 교훈</h4><ul class="rp-lessons">${lessons}</ul></div></div>
    <div class="rp-actions">
      <button id="res-again" class="big">🔁 다시 플레이하기</button>
      <button id="res-select" class="big alt">🌏 국가 선택으로 돌아가기</button>
      <button id="res-analyze" class="ghost">🔬 게임 화면에서 더 분석</button>
      <button id="res-records" class="ghost">🏆 국가별 기록</button>
    </div>`;
}
