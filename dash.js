// dash.js — 메인 대시보드: 핵심 카드 3개 + 추세 그래프, 경고 우선순위, 지표 도움말
// 계산 로직은 건드리지 않고 game 상태를 읽기만 한다.

const METRIC_HELP = {
  '현재 감염자': '지금 병을 앓고 있는 사람(경증+중증)의 수입니다. 많을수록 확산 중이라는 뜻입니다.',
  '누적 감염자': '게임 시작부터 지금까지 감염된 모든 사람의 수입니다.',
  '사망자': '지금까지 숨진 사람의 누적 수입니다. 병상이 넘치면 사망률이 2배가 됩니다.',
  '중증 / 병상': '중증 환자 수와 쓸 수 있는 병상 수입니다. 중증이 병상보다 많으면 의료체계가 무너집니다.',
  '병상 사용률': '중증 환자 수 ÷ 쓸 수 있는 병상 수입니다. 90%를 넘으면 위험, 100%를 넘으면 사망률이 2배입니다.',
  '남은 예산': '정책과 이벤트에 쓸 수 있는 정부 예산(억 원)입니다. 바닥나면 정책이 자동으로 꺼집니다.',
  '하루 비용': '지금 시행 중인 정책을 하루 유지하는 데 드는 비용입니다. 재정 부담에 따른 이자성 비용도 포함됩니다.',
  '재정 부담': '추가 재정(추경·긴급 지원 등)을 확보할수록 쌓이는 가상의 국가채무 지표입니다. 높을수록 하루 이자성 비용이 늘고 종료 시 재정 건전성 점수가 낮아집니다.',
  '경제지수': '100에서 시작합니다. 낮을수록 경제가 타격을 받은 것입니다.',
  '시민 신뢰': '정부에 대한 시민의 신뢰·만족도입니다. 40 아래로 떨어지면 엔딩에 불리합니다.',
  '형평성': '취약계층이 얼마나 보호받는지를 나타냅니다.',
  '의료 안정성': '의료진 상태입니다. 병상이 넘치면 떨어지고, 낮으면 병상을 다 쓰지 못합니다.',
  '하루 접촉 수': '한 사람이 하루에 만나는 평균 인원입니다. 거리두기가 강할수록 줄어듭니다.',
  '실효 재생산수 (추정)': '감염자 1명이 평균 몇 명을 감염시키는지입니다. 1보다 크면 확산, 작으면 감소합니다.',
};

function helpHtml(label) {
  const t = METRIC_HELP[label];
  return t ? `<span class="help" tabindex="0" data-tip="${esc(t)}">ⓘ</span>` : '';
}

const ALERT_STYLE = { event: 'crit', bed: 'crit', budget: 'warn', surge: 'warn', trust: 'warn', low: 'info' };

// 지금 발생한 경고를 중요도 순으로 돌려준다 (go: 눌렀을 때 이동할 화면)
function computeAlerts() {
  const out = [];
  const push = (id, pri, icon, title, msg, go) => out.push({ id, pri, icon, title, msg, go, kind: ALERT_STYLE[id.split(':')[0]] || 'info' });
  const st = game.st, set = game.set, h = game.hist;
  if (game.pending) push('event', 100, '🚨', '미해결 긴급 이벤트', `「${game.pending.title}」 결정이 필요합니다. 게임은 멈춰 있습니다.`, 'event');
  const use = st.I2 / bedCapacity(set) * 100;
  if (use > 100) push('bed:over', 95, '🛏', `병상 초과 (${use.toFixed(0)}%)`, '중증 환자가 병상보다 많아 사망률이 2배입니다.', 'medical');
  else if (use > 90) push('bed:high', 90, '🛏', `병상 사용률 ${use.toFixed(0)}%`, '곧 병상이 부족해집니다. 의료자원을 확인하세요.', 'medical');
  const dc = dailyCost(set), left = DAYS - st.day;
  if (game.budget <= 0) push('budget:out', 88, '💰', '예산 소진', '예산이 바닥나 정책이 자동으로 꺼집니다.', 'policy');
  else if (game.budget < BUDGET * 0.15 || (dc > 0 && game.budget / dc < Math.min(15, left))) {
    const days = dc > 0 ? Math.floor(game.budget / dc) : null;
    push('budget:low', 80, '💰', '예산 부족', `남은 예산 ${fmtNum(game.budget)}억` + (days !== null ? ` · 현재 정책으로 약 ${days}일 유지` : ''), 'policy');
  }
  const prev = h[h.length - 8], cur = st.I1 + st.I2;
  if (prev && cur >= 5 * PS() && cur > prev.active * 1.5) {
    push('surge', 75, '📈', '감염자 급증', `7일 전보다 ${Math.round((cur / Math.max(1, prev.active) - 1) * 100)}% 늘었습니다.`, 'detail-pane:charts');
  }
  if (game.trust < 40) push('trust:low', 72, '👥', `시민 신뢰 ${Math.round(game.trust)}`, '신뢰가 40 아래입니다. 엔딩에 불리합니다.', 'detail:시민 신뢰');
  else if (prev && prev.trust - game.trust >= 8) push('trust:drop', 70, '👥', '시민 만족도 급락', `7일 사이 ${Math.round(prev.trust - game.trust)}점 떨어졌습니다.`, 'detail:시민 신뢰');
  if (game.debt >= 50) push('low:debt', 42, '🏦', `재정 부담 ${Math.round(game.debt)}`, '추가 재정으로 이자성 비용이 늘고 재정 건전성 점수가 낮아집니다.', 'detail:재정 부담');
  if (game.med < 40) push('low:med', 50, '🩺', `의료 안정성 ${Math.round(game.med)}`, '의료진이 소진되고 있습니다.', 'medical');
  if (game.econ < 50) push('low:econ', 45, '🏭', `경제지수 ${game.econ.toFixed(0)}`, '경제가 크게 위축되었습니다.', 'detail:경제지수');
  if (game.equity < 40) push('low:equity', 40, '🤝', `형평성 ${Math.round(game.equity)}`, '취약계층 보호가 부족합니다.', 'detail:형평성');
  return out.sort((a, b) => b.pri - a.pri);
}

function useColorClass(use) { return use > 90 ? 'bad' : use > 70 ? 'mid' : ''; }

function renderKpis(alerts) {
  const st = game.st, set = game.set, cap = bedCapacity(set);
  const use = st.I2 / cap * 100, dc = dailyCost(set);
  const has = id => alerts.some(a => a.id.startsWith(id));
  const days = dc > 0 ? Math.floor(game.budget / dc) : null;
  const cards = [
    ['현재 감염자', fmtNum(st.I1 + st.I2), has('surge') ? 'bad' : '', deltaHtml('active', true) || '<div class="kpi-sub">어제와 비슷</div>', 'detail:현재 감염자'],
    ['병상 사용률', `${use.toFixed(0)}%`, useColorClass(use),
      `<div class="bar"><i class="${useColorClass(use)}" style="width:${Math.min(100, use)}%"></i></div><div class="kpi-sub">중증 ${fmtNum(st.I2)} / 병상 ${fmtNum(cap)}</div>`, 'medical'],
    ['남은 예산', `${fmtNum(game.budget)}억`, has('budget') ? 'bad' : '',
      `<div class="kpi-sub">하루 ${dc.toFixed(1)}억${days !== null ? ` · 약 ${days}일 유지` : ''}</div>`, 'policy'],
  ];
  setHtml(document.getElementById('kpis'), cards.map(([label, value, cls, extra, go]) =>
    `<div class="kpi" role="button" tabindex="0" data-go="${esc(go)}">
      <div class="kpi-label">${label} ${helpHtml(label)}</div>
      <div class="kpi-value ${cls}">${value}</div>${extra}</div>`).join(''));
}

function renderBanner(alerts) {
  const el = document.getElementById('alert-banner');
  if (!alerts.length) {
    el.className = 'alert-banner ok';
    el.dataset.go = 'alerts';
    setHtml(el, '<span class="ab-main">✅ 긴급 알림 없음 — 지금은 안정적입니다</span>');
    return;
  }
  const a = alerts[0];
  el.className = 'alert-banner ' + a.kind;
  el.dataset.go = a.go;
  setHtml(el, `<span class="ab-main">${a.icon} <b>${esc(a.title)}</b> — ${esc(a.msg)}</span>` +
    `<span class="ab-side">${alerts.length > 1 ? `외 ${alerts.length - 1}개 · ` : ''}자세히 →</span>`);
}

// 최근 30일 현재 감염자 추세를 작은 선 그래프로 그린다
function drawTrend() {
  const cv = document.getElementById('trend-canvas');
  const w = cv.clientWidth;
  if (!w) return;
  const key = w + 'x' + cv.clientHeight + ':' + game.hist.length + ':' + game.st.cumInf;   // 같은 데이터·크기면 다시 그리지 않는다
  if (cv._k === key) return;
  cv._k = key;
  const dpr = window.devicePixelRatio || 1, hgt = cv.clientHeight || 110;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(hgt * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(hgt * dpr); }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, hgt);
  const vals = game.hist.slice(-31).map(p => p.active);
  const max = Math.max(10, ...vals) * 1.1, padX = 6, padY = 10;
  const X = i => padX + (vals.length < 2 ? 0 : i / (vals.length - 1)) * (w - padX * 2);
  const Y = v => hgt - padY - v / max * (hgt - padY * 2);
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(padX, hgt - padY); ctx.lineTo(w - padX, hgt - padY); ctx.stroke();
  if (vals.length < 2) return;
  const grad = ctx.createLinearGradient(0, 0, 0, hgt);
  grad.addColorStop(0, 'rgba(56,189,248,0.35)'); grad.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.beginPath(); ctx.moveTo(X(0), hgt - padY);
  vals.forEach((v, i) => ctx.lineTo(X(i), Y(v)));
  ctx.lineTo(X(vals.length - 1), hgt - padY); ctx.fillStyle = grad; ctx.fill();
  ctx.beginPath(); vals.forEach((v, i) => (i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v))));
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.arc(X(vals.length - 1), Y(vals[vals.length - 1]), 4, 0, Math.PI * 2); ctx.fillStyle = '#f1f5f9'; ctx.fill();
  // 추세 한 줄 요약
  const prev = game.hist[game.hist.length - 8];
  const note = document.getElementById('trend-note');
  if (!prev || prev.active < 1) { setText(note, ''); return; }
  const pct = Math.round((vals[vals.length - 1] / prev.active - 1) * 100);
  setText(note, Math.abs(pct) < 3 ? '7일간 보합' : `7일 전보다 ${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}%`);
  const nc = 'trend-note ' + (pct >= 3 ? 'bad' : pct <= -3 ? 'good' : '');
  if (note.className !== nc) note.className = nc;
}

function renderDash() {
  if (typeof game === 'undefined' || !game) return;
  const alerts = computeAlerts();
  game.alerts = alerts;
  renderKpis(alerts);
  renderBanner(alerts);
  drawTrend();
  const pend = document.getElementById('btn-pending-ev');
  pend.classList.toggle('hidden', !game.pending);
  document.getElementById('btn-result').classList.toggle('hidden', !game.ended || !document.getElementById('result').classList.contains('hidden'));
  const badge = document.getElementById('alert-badge');
  setText(badge, String(alerts.length));
  badge.classList.toggle('hidden', !alerts.length);
  if (typeof renderPanelsLive === 'function') renderPanelsLive();
}
