// result-pages.js — 결과 화면 1~3페이지 (종합 / 확산 분석 / 정책·의사결정) 와 공통 헬퍼
// 계산은 기존 함수(calcResult, policyImpact, strategyAnalysis ...)를 그대로 쓰고, 여기서는 보여 주는 방식만 정한다.

const RES_COMPACT = () => window.innerWidth < 720 || window.innerHeight < 640;   // 좁거나 낮은 화면에서는 항목 수를 줄인다

function resGrade(res) {
  if (res.collapse) return 'D';
  return res.total >= 86 ? 'S' : res.total >= 78 ? 'A' : res.total >= 62 ? 'B' : 'C';
}
const scoreColor = v => (v >= 60 ? 'var(--good)' : v >= 40 ? 'var(--mid)' : 'var(--bad)');

function pageTitle(no, title, sub) {
  return `<h3 class="rp-title"><span class="rp-no">${no}</span>${title}<small>${sub || ''}</small></h3>`;
}
function bigStat(label, value, sub, cls = '') {
  return `<div class="rp-stat"><div class="rp-stat-l">${label}</div><div class="rp-stat-v ${cls}">${value}</div><div class="rp-stat-s">${sub || ''}</div></div>`;
}

// ── 페이지 1: 종합 결과 ──
function resPage1(w, res, missions, ach) {
  const st = w.st, peakBed = Math.max(...w.hist.map(p => p.bedUse)) * 100;
  const stats = [
    bigStat('🦠 누적 감염', fmtNum(st.cumInf), `10만 명당 ${fmtPer100k(st.cumInf)}명`),
    bigStat('🕯 사망', fmtNum(st.D), `10만 명당 ${per100k(st.D).toFixed(1)}명`),
    bigStat('🛏 병상 초과', `${w.overflowDays}일`, `최고 사용률 ${peakBed.toFixed(0)}%`, w.overflowDays > 0 ? 'bad' : ''),
    bigStat('💰 예산 사용', `${Math.round(res.spentPct)}%`, `남은 ${fmtNum(w.budget)}억`, w.budgetOutDay !== null ? 'bad' : ''),
  ].join('');
  const icons = ['🦠', '🏭', '🏥', '👥', '🤝', '💡', '🏦'];
  const bars = res.metrics.map((m, i) => `<div class="rp-bar"><div class="rp-bar-h"><span>${icons[i] || ''} ${m.name}</span><b style="color:${scoreColor(m.value)}">${Math.round(m.value)}</b></div>
      <div class="bar"><i style="width:${Math.round(m.value)}%;background:${scoreColor(m.value)}"></i></div></div>`).join('');
  const done = missions.filter(m => m.ok).length;
  const chips = ach.map(a => `<span class="chip done" title="${esc(a.title + ' — ' + a.desc)}">${a.icon}</span>`).join('');
  return `${pageTitle(1, '종합 결과', '6가지 평가 점수 (0~100)')}
    <div class="rp-stats">${stats}</div>
    <div class="rp-bars">${bars}</div>
    <div class="rp-line">🎯 미션 <b>${done}/${missions.length}</b> 달성 ${missions.map(m => `<span title="${esc(m.desc)}">${m.ok ? '✅' : '⬜'} ${esc(m.title)}</span>`).join(' ')}
      ${chips ? `<span class="rp-ach">🏆 ${chips}</span>` : ''}</div>`;
}

// ── 페이지 2: 감염병 확산 분석 ──
function spreadFacts(w, base) {
  const act = w.hist.map(p => p.active);
  let peak = 0; act.forEach((v, i) => { if (v > act[peak]) peak = i; });
  const th = act.findIndex(v => v >= POP * 0.001);
  const over = w.hist.findIndex(p => p.bedUse > 1);
  let half = -1; for (let i = peak + 1; i < act.length; i++) if (act[i] <= act[peak] / 2) { half = i; break; }
  const items = [
    ['🔺', '유행 정점', `${peak}일차 · ${fmtNum(act[peak])}명`],
    ['⚠', '인구 0.1% 감염 돌파', th < 0 ? '없음' : `${th}일차`],
    ['🛏', '병상 초과 시작', over < 0 ? '없음' : `${over}일차`],
    ['📉', '정점 대비 절반으로', half < 0 ? '아직 아님' : `${half}일차`],
  ];
  const avertedInf = base.st.cumInf - w.st.cumInf, avertedDead = base.st.D - w.st.D;
  return { peak, items, avertedInf, avertedDead, pct: base.st.cumInf > 0 ? avertedInf / base.st.cumInf * 100 : 0 };
}

function resPage2(w, res) {
  const f = spreadFacts(w, res.base), st = w.st;
  const stats = [
    bigStat('🦠 누적 감염', fmtNum(st.cumInf), `인구의 ${(st.cumInf / POP * 100).toFixed(1)}%`),
    bigStat('🕯 사망', fmtNum(st.D), `치명률 ${(st.cumInf ? st.D / st.cumInf * 100 : 0).toFixed(2)}%`),
    bigStat('🛡 정책으로 줄인 감염', f.avertedInf > 0 ? fmtNum(f.avertedInf) : '0', `정책 없이 대비 ${f.pct.toFixed(0)}% 감소`, 'good'),
    bigStat('💚 정책으로 줄인 사망', f.avertedDead > 0 ? fmtNum(f.avertedDead) : '0', '정책 없이 대비', 'good'),
  ].join('');
  const pts = f.items.map(([i, l, v]) => `<div class="rp-pt"><span>${i} ${l}</span><b>${v}</b></div>`).join('');
  return `${pageTitle(2, '감염병 확산 분석', '일별 현재 감염자 · 정책 시행 시점')}
    <div class="rp-stats">${stats}</div>
    <div class="rp-chart-wrap"><canvas class="rp-canvas" data-chart="spread"></canvas></div>
    <div class="rp-points">${pts}</div>`;
}

// ── 페이지 3: 정책 및 의사결정 평가 ──
function resPolicyRows(w) {
  const rows = [];
  for (const key of ALL_POLICIES) {
    const imp = policyImpact(key, w.st.day);
    if (!imp) continue;
    const days = levelSeries(w, key).filter(v => v > 0).length;
    rows.push({ key, days, imp, per: imp.cost > 0 ? imp.infectionsAverted / imp.cost * 100 : Infinity });
  }
  const ranked = rows.filter(r => r.imp.infectionsAverted > 0).sort((a, b) => b.per - a.per);
  return { rows, best: ranked[0] && ranked[0].key, worst: rows.length > 1 ? [...rows].sort((a, b) => a.per - b.per)[0].key : null };
}

function resPage3(w) {
  const { rows, best, worst } = resPolicyRows(w);
  const compact = RES_COMPACT();
  const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '') + fmtNum(Math.abs(v));
  const shown = (compact ? [...rows].sort((a, b) => b.imp.infectionsAverted - a.imp.infectionsAverted).slice(0, 4) : rows);
  const tr = shown.map(r => `<tr class="${r.key === best ? 'best' : r.key === worst ? 'warnrow' : ''}">
    <td>${POLICY_META[r.key].icon} ${esc(POLICY_META[r.key].name.split(' ')[0])}${r.key === best ? ' 🏅' : r.key === worst ? ' ⚠' : ''}</td>
    <td class="opt">${r.days}일</td><td>${sgn(r.imp.infectionsAverted)}</td><td>${sgn(r.imp.deathsAverted)}</td>
    <td class="opt">${r.imp.econGain >= 0 ? '+' : '−'}${Math.abs(r.imp.econGain).toFixed(1)}</td><td class="opt">${fmtNum(r.imp.cost)}억</td></tr>`).join('');
  const table = rows.length
    ? `<table class="rp-table"><thead><tr><th>정책</th><th class="opt">시행</th><th>줄인 감염</th><th>줄인 사망</th><th class="opt">경제 영향</th><th class="opt">지출</th></tr></thead><tbody>${tr}</tbody></table>${rows.length > shown.length ? `<div class="rp-more">외 ${rows.length - shown.length}개 정책</div>` : ''}`
    : '<p class="hint">이번 게임에서는 정책을 시행하지 않았습니다.</p>';
  const verdict = rows.length
    ? `<div class="rp-verdict"><span class="good">🏅 성공적: <b>${best ? esc(POLICY_META[best].name.split(' ')[0]) : '없음'}</b></span><span class="bad">⚠ 개선 필요: <b>${worst ? esc(POLICY_META[worst].name.split(' ')[0]) : '없음'}</b></span><span class="hint">비용 대비 효과 기준</span></div>` : '';
  const decs = w.decisions.map(d => ({ d, e: EVENTS.find(x => x.id === d.id) })).filter(x => x.e);
  const lim = compact ? 3 : 6;
  const dl = decs.slice(0, lim).map(({ d, e }) => {
    const ch = e.choices[d.i];
    const tags = eventTags(ch, e).slice(0, compact ? 2 : 4).map(t => `<span class="tag ${t.good ? 'good' : 'bad'}">${t.name} ${t.text}</span>`).join('');
    return `<li><div class="rp-dec-h">${d.day}일차 ${e.icon} <b>${esc(e.title)}</b></div><div class="rp-dec-c">→ ${esc(ch.label)} ${tags}${d.bad ? ` <span class="bad-note">⚠ ${esc(d.bad)}</span>` : ''}</div></li>`;
  }).join('');
  const decHtml = decs.length ? `<ul class="rp-decs">${dl}</ul>${decs.length > lim ? `<div class="rp-more">외 ${decs.length - lim}건 (게임 화면 → 이벤트 기록)</div>` : ''}` : '<p class="hint">이번 게임에서는 특별사건이 발생하지 않았습니다.</p>';
  return `${pageTitle(3, '정책 및 의사결정 평가', '각 정책만 뺐을 때와 비교한 가정 계산')}
    <div class="rp-cols"><div class="rp-col"><h4>🧾 시행한 정책의 효과</h4>${table}${verdict}</div>
    <div class="rp-col"><h4>🗳 특별사건에서 내린 결정</h4>${decHtml}</div></div>`;
}
