export interface PracticeTrial {
  id: string;
  name: string;
  codexId: string;
  ruleText: string;
  goalText: string;
  rewardText: string;
  rules: { forbidPills?: boolean; reverseElements?: boolean; maxEquippedRelics?: number };
  target: { realm: number } | { tower: number };
  reward: { pillEffect?: number; techniqueSlots?: number; cycleBonus?: number; inheritanceSlots?: number };
}

export const PRACTICE_TRIALS: readonly PracticeTrial[] = [
  {
    id: 'no_pills', name: '绝丹证道', codexId: 'codex_trial_no_pills',
    ruleText: '本世禁服一切丹药，丹房可照常炼制。',
    goalText: '结成金丹', rewardText: '永久丹药药效 +35%，功法槽位 +1',
    rules: { forbidPills: true }, target: { realm: 4 },
    reward: { pillEffect: .35, techniqueSlots: 1 },
  },
  {
    id: 'reversed_elements', name: '逆行五行', codexId: 'codex_trial_reversed',
    ruleText: '本世洞府相生与相克互换。原相克顺序可结成逆五行大周天。',
    goalText: '突破元婴', rewardText: '永久五行大周天倍率 +0.4',
    rules: { reverseElements: true }, target: { realm: 5 }, reward: { cycleBonus: .4 },
  },
  {
    id: 'lone_sword', name: '孤剑破天', codexId: 'codex_trial_lone_sword',
    ruleText: '本世至多穿戴一件法宝。',
    goalText: '通关锁妖塔第 20 层', rewardText: '永久护道传承槽位 +1，筑基后提前开启法衣位',
    rules: { maxEquippedRelics: 1 }, target: { tower: 20 }, reward: { inheritanceSlots: 1 },
  },
];

export const PRACTICE_TRIAL_MAP: Readonly<Record<string, PracticeTrial>> =
  Object.fromEntries(PRACTICE_TRIALS.map((trial) => [trial.id, trial]));
