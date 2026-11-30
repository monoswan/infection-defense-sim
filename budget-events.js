// budget-events.js — 예산 충원(추가 재정 확보) 특별사건: 국가별 3종(정기 2회 + 긴급 1회)과 발생 조건
// ★ 정책 명칭·법률·시행 시기는 실제 사실(출처 링크)이고, 확보 규모·재정 부담·효과는 모두 교육용 게임의 가정이다.
// 규칙: 한 판에서 추가 재정 확보는 MAX_GRANTS(3)회까지 · 같은 이벤트는 한 번만 · 추가 예산은 감염자를 직접 줄이지 않고 정책에 쓸 때만 간접 효과가 난다.
// fx.grant = 초기 예산에 대한 비율(확보 금액), fx.debt = 재정 부담 지표 변화

const FUND_FRAC = { f1: { A: 0.30, B: 0.15 }, f2: { A: 0.26, B: 0.13 }, em: { A: 0.22, B: 0.11 } };
const FUND_DEBT = { f1: { A: 28, B: 13 }, f2: { A: 24, B: 12 }, em: { A: 26, B: 12 } };
// 국가별 선택지 성격: [A 대규모, B 중규모, C 보류·긴축]의 라벨·설명과 부가 효과
const FUND_STYLE = {
  kr: { A: ['대규모 추경 편성', '재원이 크게 늘고 경제·취약계층 지원도 커지지만 국채 발행으로 재정 부담이 큽니다.', { econ: 2, equity: 1 }],
        B: ['방역·고용 중심 선별 증액', '꼭 필요한 곳에 쓸 재원만 늘려 재정 부담을 줄입니다.', { equity: 1 }],
        C: ['기정 예산 재배정으로 버티기', '재정 부담은 줄지만 새 정책을 시행할 여력이 늘지 않고 불만이 생깁니다.', { trust: -1 }] },
  us: { A: ['연방 대규모 패키지 (CARES Act형)', '연방 재정으로 크게 지원하지만 막대한 부채가 쌓입니다.', { econ: 3, equity: 1 }],
        B: ['연방·주 비용 분담 지원', '주정부 재정을 돕는 중간 규모. 지원 배분을 두고 주마다 불만이 남습니다.', { equity: 2, trust: 1 }],
        C: ['주정부 자체 재원에 맡김', '연방 부담은 없지만 주마다 격차가 벌어져 취약 지역이 흔들립니다.', { equity: -3, trust: -2 }] },
  uk: { A: ['고용 유지 지원 + NHS 추가 재원', '일자리와 의료를 함께 지키지만 지출이 매우 큽니다.', { econ: 3, equity: 1 }],
        B: ['NHS·지방정부 긴급 기금 증액', '의료 현장 지원에 집중한 중간 규모입니다.', { med: 3, trust: 1 }],
        C: ['재원 동결, 기존 기금 내 운용', '재정 부담은 줄지만 NHS 현장의 부담과 불만이 커집니다.', { trust: -2, med: -2 }] },
  de: { A: ['추가경정예산 + 채무제동 예외 활용', '대규모 차입으로 재원을 확보하지만 균형재정 원칙을 포기한다는 비판이 따릅니다.', { econ: 2, trust: -1 }],
        B: ['연방·주 공동 재원 협력 패키지', '연방과 주가 비용을 나눠 부담하는 중간 규모입니다.', { equity: 1, trust: 1 }],
        C: ['균형재정 유지, 기존 재원 안에서 운영', '재정 건전성은 지키지만 새 정책을 시행할 여력이 늘지 않습니다.', { trust: 1 }] },
  nz: { A: ['대응·회복 기금(CRRF) 대규모 추가 배정', '의료와 경제 회복에 크게 쓰지만 재정 부담이 큽니다.', { econ: 3 }],
        B: ['의료·국경 관리 중심 배정', '의료와 국경 대응에 집중한 중간 규모입니다.', { med: 2, trust: 1 }],
        C: ['기금 잔액 유보', '재정 부담은 줄지만 재유행에 대비할 여력이 줄어듭니다.', { econ: -1 }] },
};

// 국가별 이벤트 내용: f1(2020년 중반), f2(2021년 봄), em(긴급 재정 검토)
const FUND_DATA = {
  kr: {
    f1: { icon: '🏛', title: '3차 추가경정예산 편성', when: '2020년 7월 3일 (3차 추경 35.1조 원 국회 통과)', src: ['korea.kr 정책뉴스', 'https://www.korea.kr/news/policyNewsView.do?newsId=148870454'],
      text: '2020년 3월 17일 1차 추경(11.7조 원), 4월 30일 2차 추경(긴급재난지원금 중심, 12.2조 원)에 이어 7월 3일 35.1조 원 규모의 3차 추경이 국회를 통과했습니다. 감염병 대응과 고용·민생 지원에 쓸 재원을 얼마나 더 확보할지 정해야 합니다.' },
    f2: { icon: '🏛', title: '2021년 제1회 추가경정예산 (4차 재난지원금)', when: '2021년 3월 25일 (14조 9,391억 원 국회 의결)', src: ['korea.kr 보도자료', 'https://www.korea.kr/briefing/pressReleaseView.do?newsId=156442777'],
      text: '소상공인 긴급 피해지원 7.3조 원, 고용취약계층 1.1조 원, 긴급 고용대책 2.5조 원, 백신 구입 등 방역대책 4.2조 원이 담긴 14.9조 원 규모의 추경이 의결되었습니다. 이번에 얼마나 재원을 늘릴지 정해야 합니다.' },
    em: { icon: '🚨', title: '긴급 재정 검토 — 추경과 지출 구조조정', when: '추가경정예산 사례 참고 (2020.3.17 · 4.30 · 7.3 · 9.22 · 2021.3.25)', src: ['korea.kr 코로나19 경제대책', 'https://www.korea.kr/special/policyCurationView.do?newsId=148872965'],
      text: '남은 예산이 초기 예산의 20% 이하로 줄었습니다. 한국은 2020년 한 해에만 추경을 네 차례(2020.9.22 4차 7.8조 원) 편성했습니다. 긴급히 재원을 더 확보할지, 지출을 구조조정할지 정해야 합니다.' },
  },
  us: {
    f1: { icon: '🏛', title: '연방 추가 재정 지원 — CARES Act 이후', when: '2020년 3월 27일 CARES Act 서명 (약 2.2조 달러, Public Law 116-136)', src: ['미국 의회도서관(LoC)', 'https://www.loc.gov/item/global-legal-monitor/2020-03-27/united-states-president-signs-cares-act-in-response-to-coronavirus-pandemic/'],
      text: 'CARES Act는 약 2.2조 달러 규모로, 주·지방정부 지원 기금(Coronavirus Relief Fund 1,500억 달러)과 소기업 급여보호프로그램(PPP 3,490억 달러, 4월 24일 법으로 약 6,700억 달러로 확대)을 포함했습니다. 방역은 연방과 50개 주가 나누어 맡아 재정 지원을 누가 얼마나 부담할지가 쟁점입니다.' },
    f2: { icon: '🏛', title: '미국 구조계획법(American Rescue Plan Act)', when: '2021년 3월 11일 서명 (약 1.9조 달러)', src: ['미국 의회 (H.R.1319)', 'https://www.congress.gov/bill/117th-congress/house-bill/1319'],
      text: '백신 접종 확대, 주·지방정부 재정 지원, 가계 지원을 담은 약 1.9조 달러 규모의 법이 서명되었습니다. 연방 재정을 얼마나 더 끌어올지, 그 부담을 어떻게 질지 정해야 합니다.' },
    em: { icon: '🚨', title: '긴급 재정 검토 — 의료기관 긴급 지원', when: '2020년 3월 27일 CARES Act (의료기관 지원 자금 포함)', src: ['미국 의회도서관(LoC)', 'https://www.loc.gov/item/global-legal-monitor/2020-03-27/united-states-president-signs-cares-act-in-response-to-coronavirus-pandemic/'],
      text: '남은 예산이 초기 예산의 20% 이하입니다. CARES Act는 병원 등 의료기관 지원 자금을 별도로 마련했습니다. 연방 긴급재정을 요청해 재원을 보강할지 정해야 합니다.' },
  },
  uk: {
    f1: { icon: '🏛', title: '고용 유지 지원 연장과 NHS 재원 (Plan for Jobs)', when: '2020년 3월 20일 고용유지제도(CJRS) 발표 · 2020년 7월 8일 Summer Economic Update', src: ['Wikipedia - Coronavirus Job Retention Scheme', 'https://en.wikipedia.org/wiki/Coronavirus_Job_Retention_Scheme'],
      text: '코로나19 고용유지제도(CJRS, 일명 furlough)는 3월 20일 발표되어 임금의 80%(월 최대 2,500파운드)를 지원했고 2020년 3월부터 2021년 9월까지 운영되어 약 700억 파운드가 들었습니다. 7월 8일 여름 경제 발표(일자리 계획)로 추가 지원이 이어졌습니다. 고용과 NHS 재원을 얼마나 더 늘릴지 정해야 합니다.' },
    f2: { icon: '🏛', title: '2021년 봄 예산 — 고용유지 연장', when: '2021년 3월 3일 (고용유지제도를 2021년 9월 말까지 연장)', src: ['Wikipedia - Coronavirus Job Retention Scheme', 'https://en.wikipedia.org/wiki/Coronavirus_Job_Retention_Scheme'],
      text: '봄 예산에서 고용유지제도가 2021년 9월 말까지 연장되었습니다. 재개방과 백신 접종이 진행되는 가운데 재정 지원을 얼마나 더 이어갈지 정해야 합니다.' },
    em: { icon: '🚨', title: '긴급 재정 검토 — NHS 긴급 대응 기금', when: '2020년 3월 11일 예산: 50억 파운드 긴급 대응 기금 → 4월 13일 140억 파운드 이상으로 확대', src: ['영국 정부(gov.uk)', 'https://www.gov.uk/government/news/chancellor-provides-over-14-billion-for-our-nhs-and-vital-public-services'],
      text: '남은 예산이 초기 예산의 20% 이하입니다. 영국은 2020년 3월 예산에서 NHS와 공공서비스를 위한 50억 파운드 긴급 대응 기금을 만들었고 4월 13일까지 140억 파운드 이상으로 늘렸습니다. 추가 재원을 요청할지 정해야 합니다.' },
  },
  de: {
    f1: { icon: '🏛', title: '2020년 제2차 추가경정예산과 경기부양 패키지', when: '2020년 6월 경기부양 패키지(약 1,300억 유로) · 7월 제2차 추경(약 240억 유로)', src: ['독일 연방의회(Bundestag)', 'https://www.bundestag.de/dokumente/textarchiv/pandemie-856154'],
      text: '3월 25일 연방의회가 채무제동을 정지하고 1,560억 유로 규모의 추경을 통과시킨 데 이어, 6월 약 1,300억 유로 규모의 경기부양 패키지가 정해졌고 7월 제2차 추경(약 240억 유로)이 통과되었습니다. 연방과 주가 비용을 나눠 지는 구조에서 재원을 얼마나 더 확보할지 정해야 합니다.' },
    f2: { icon: '🏛', title: '2021년 추가경정예산', when: '2021년 4월 (연방의회 승인, 그해 신규 차입 약 2,400억 유로로 확대)', src: ['Focus Economics 보도', 'https://www.focus-economics.com/countries/germany/news/special/parliament-approves-additional-budget-for-this-year-to-further/'],
      text: '연방의회가 2021년 추가경정예산을 승인해 그해 신규 차입이 약 2,400억 유로로 늘었습니다(출처에 따라 수치 표기가 다를 수 있음). 재정 지원을 더 이어갈지, 균형재정으로 돌아갈지 정해야 합니다.' },
    em: { icon: '🚨', title: '긴급 재정 검토 — 추경과 KfW 지원', when: '2020년 3월 25일 추경(신규 차입 1,560억 유로) · KfW 대출 보증 최대 2,000억 유로', src: ['CGTN/로이터 보도', 'https://news.cgtn.com/news/2020-03-26/German-parliament-suspends-debt-brake-to-fight-coronavirus-outbreak-PamzgNCAAo/index.html'],
      text: '남은 예산이 초기 예산의 20% 이하입니다. 독일은 2020년 3월 25일 채무제동을 정지하고 1,560억 유로 추경과 KfW 지원 한도(최대 2,000억 유로)를 마련했습니다. 긴급 재원을 확보할지 정해야 합니다.' },
  },
  nz: {
    f1: { icon: '🏛', title: 'COVID-19 대응·회복 기금(CRRF) 추가 배정', when: '2020년 5월 14일 예산(CRRF 500억 NZ달러) · 2020년 8월 임금보조 추가 연장', src: ['뉴질랜드 재무부', 'https://www.treasury.govt.nz/publications/wellbeing-budget/wellbeing-budget-2020'],
      text: '2020년 5월 14일 예산(Rebuilding Together)은 COVID-19 Response and Recovery Fund(CRRF) 500억 NZ달러를 담았고, 8월에는 임금보조(Wage Subsidy)의 추가 연장이 발표되었습니다. 의료와 경제 회복에 기금을 얼마나 더 배정할지 정해야 합니다.' },
    f2: { icon: '🏛', title: '2021년 예산 — Securing Our Recovery', when: '2021년 5월 20일 (CRRF에서 신규 사업 재원 배정, 재유행 대비 51억 NZ달러 유보)', src: ['뉴질랜드 재무부', 'https://www.treasury.govt.nz/publications/wellbeing-budget/wellbeing-budget-2021-securing-our-recovery'],
      text: '2021년 예산은 CRRF에서 신규 사업(운영 26억, 자본 20억 NZ달러)을 배정하고, 재유행에 대비해 51억 NZ달러를 남겨 두었습니다. 남은 기금을 얼마나 쓸지 정해야 합니다.' },
    em: { icon: '🚨', title: '긴급 재정 검토 — 임금보조와 의료 재원', when: '2020년 3월 17일 경제 대응 패키지 121억 NZ달러 (임금보조 51억, 의료 5억 포함)', src: ['뉴질랜드 재무부/정부', 'https://www.treasury.govt.nz/news-and-events/news/covid-19-economic-package-updated'],
      text: '남은 예산이 초기 예산의 20% 이하입니다. 뉴질랜드는 2020년 3월 17일 121억 NZ달러 규모의 경제 대응 패키지(임금보조 51억, 의료 5억 포함)를 발표했습니다. 추가 재원을 확보할지 정해야 합니다.' },
  },
};

function fundChoice(cc, phase, tier) {
  const [label, note, extra] = FUND_STYLE[cc][tier === 'C' ? 'C' : tier];
  const fx = { ...extra };
  if (tier === 'C') {
    if (phase === 'em') { fx.grant = 0.04; fx.debt = 0; fx.trust = (fx.trust || 0) - 2; fx.equity = (fx.equity || 0) - 2; }   // 긴급: 지출 구조조정으로 소폭 확보
    else { fx.grant = 0; fx.debt = -5; }
  } else { fx.grant = FUND_FRAC[phase][tier]; fx.debt = FUND_DEBT[phase][tier]; }
  const nm = phase === 'em' && tier === 'C' ? '지출 구조조정 · 긴축 (' + label + ')' : label;
  return { label: `${tier}. ${nm}`, note, fx };
}

for (const cc of Object.keys(FUND_DATA)) {
  for (const phase of ['f1', 'f2', 'em']) {
    const d = FUND_DATA[cc][phase];
    EVENTS.push({
      id: `${cc}-${phase === 'em' ? 'fund-em' : 'fund' + phase.slice(1)}`, country: cc, fund: true, policyKey: 'support', icon: d.icon, title: d.title,
      real: { when: d.when, source: { label: d.src[0], url: d.src[1] } },
      text: d.text + ' (정책 명칭과 시기는 실제이며, 확보 규모·재정 부담·효과는 게임 가정입니다.)',
      ok: () => false, w: () => 0,    // 무작위 추첨에는 나오지 않고 아래 조건에서만 발생
      choices: ['A', 'B', 'C'].map(t => fundChoice(cc, phase, t)),
    });
  }
}

// 이번 판의 정기 예산 충원 시점 (40~60일, 100~120일)
function drawFundPlan(rand) { return { d1: 40 + Math.floor(rand() * 21), d2: 100 + Math.floor(rand() * 21) }; }

// 오늘 발생해야 하는 예산 충원 이벤트 (없으면 null). 남은 예산 비율에 따라 시점이 당겨지거나 늦춰진다.
function dueFundEvent() {
  const g = game, day = g.st.day, cc = SCN.id, ratio = g.budget / BUDGET;
  if (!g.fundPlan || g.grants >= MAX_GRANTS || day > DAYS - 10) return null;
  if (g.lastFundDay !== undefined && day - g.lastFundDay < 12) return null;
  const seen = s => g.fundIds.includes(`${cc}-${s}`) || g.fundSkip.includes(s);
  const find = s => EVENTS.find(e => e.id === `${cc}-${s}`);
  if (day >= 10 && ratio <= 0.2 && !seen('fund-em')) return find('fund-em');
  if (!seen('fund1') && day >= 40 && day <= 75) {
    const t = ratio < 0.5 ? 40 : ratio > 0.8 ? 60 : g.fundPlan.d1;   // 예산이 빨리 줄면 일찍, 넉넉하면 늦게
    if (day >= t) return find('fund1');
  }
  if (!seen('fund2') && day >= 100) {
    if (ratio > 0.8) { if (day >= 120) g.fundSkip.push('fund2'); }   // 예산이 넉넉하면 기회가 오지 않는다
    else if (day >= (ratio < 0.4 ? 100 : g.fundPlan.d2)) return find('fund2');
  }
  return null;
}
