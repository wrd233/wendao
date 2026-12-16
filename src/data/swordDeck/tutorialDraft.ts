/** The mentor lends these three slips and one pendant for this lesson only.
 * Names, costs, effects and the second fork still come from the live tables. */
export const DRAFT_SLIPS = ['cloud', 'volley', 'ford'] as const;
export const DRAFT_RELIC = 'river';

export const DRAFT_FORKS = {
  camp: { title: '营火休整', line: '先歇脚，再迎战' },
  battle: { title: '寻常剑卫', line: '胜后挑牌' },
  elite: { title: '强敌精英', line: '胜后还得古器' },
} as const;
