// budget.js — 국가별 비용 구조, 재정 부담(국가채무) 지표, 예산 충원 한도, 이벤트 효과의 예산 환산
// ★ 모든 금액·배율은 게임 균형을 위한 가상 값이다. 실제 국가 예산이나 실제 정책 비용이 아니다.
// 비용 구조는 국가별 costMul(전체 단가: 인구·행정 규모), medMul(의료 단가), admMul(조정·행정 단가: 연방·주 분담 등)로 나뉜다.

const MED_COST_KEYS = ['bed', 'train', 'stock', 'bedplan', 'isolate'];    // 의료 체계 단가가 곱해지는 정책
const ADM_COST_KEYS = ['plan', 'watch', 'risk', 'test'];                  // 조정·행정 단가가 곱해지는 정책
const costK = key => SCN.costMul * (MED_COST_KEYS.includes(key) ? SCN.medMul : ADM_COST_KEYS.includes(key) ? SCN.admMul : 1);
const fmtCost = v => (v >= 10 ? String(Math.round(v)) : (Math.round(v * 10) / 10).toString());

const MAX_GRANTS = 3;            // 한 판에서 추가 재정을 확보할 수 있는 최대 횟수 (정기 2회 + 긴급 1회)
const DEBT_SERVICE = 0.00003;    // 재정 부담 1점당 하루 이자성 비용 = 초기 예산 × 이 값
const DEBT_MAX = 150;

// 이벤트 선택의 예산 효과를 이 나라의 단가로 환산한다 (일반 이벤트 비용은 costMul 배, grant는 초기 예산의 비율)
function scaleFx(fx) {
  if (!fx) return fx;
  const k = SCN.costMul || 1, out = { ...fx };
  if (fx.budget) out.budget = Math.round(fx.budget * k);
  if (fx.grant) out.budget = (out.budget || 0) + Math.round(fx.grant * BUDGET);
  if (fx.mod && fx.mod.cost) out.mod = { ...fx.mod, cost: fx.mod.cost * k };
  return out;
}

// 재정 건전성 점수 (0~100): 재정 부담이 클수록 낮다
const fiscalScore = w => Math.min(100, Math.max(0, 100 - 1.3 * w.debt));
// 쓴 돈 (초기 예산 + 추가 확보 − 남은 예산)
const spentOf = w => BUDGET + w.grantTotal - w.budget;
