import type { Battle } from './types';

export function proofText(b: Battle) {
  const p = b.proof;
  if (!p) return '';
  if (p.phase === 1) return p.hit ? '初相已印，气血过半见后相' : '初相须亲手命中';
  if (!p.hit) return p.gap ? `后相亲手命中，另须破定或弹反 ${p.gap} 次` : '后相再亲手命中';
  if (p.count < p.gap) return `后相破定或弹反，还差 ${p.gap - p.count} 次`;
  return '两相已证，亲手落最后一剑';
}

/** Eight independent observations; speak the most actionable one or two only. */
export function diagnose(b: Battle): string[] {
  const s = b.stats;
  const lines: string[] = [];
  if (b.proof && b.result !== 'won' && b.proof.phase === 2 && b.proof.count < b.proof.gap)
    lines.push('后相还差一纸剑证。亲手破定，或照影接剑，莫让器魂代劳。');
  if (s.openKill) lines.push('你没有抢那半息，待他露出空门才落最后一剑。');
  if (s.tempered) lines.push('你肯捧着那截烫手的断刃，天雷便成了自己的剑。');
  if (s.desperate && b.result === 'won') lines.push('油尽还有灯芯，你把末一口气留给了破势。');
  if (s.overheats) lines.push('剑越快，掌心越烫。十剑之后，留些锋芒给明朝。');
  if (s.idleTurns > 1 && b.result !== 'won') lines.push('只守不还，剑压会一重重落下。接一剑，便还一剑。');
  if (s.interrupts) lines.push(`截住蓄势${s.interrupts}次。看肩头，不必追着剑尖跑。`);
  else if (s.breaks === 0) lines.push('你看见了血，却没看见脚下。先叩石削定，再问胜负。');
  if (s.breaks && s.openDamage === 0) lines.push('门开时掌中已空。留一道金简，破定之后再递。');
  if (s.echoes) lines.push('灯满时那道回锋，像隔溪的竹叶，迟了一瞬才落。');
  else if (s.lit && b.turn > 3) lines.push('灯亮时先别急着收剑。攻守相换，让第五盏灯照一次金简。');
  if (s.parries) lines.push('你借了来剑的力，却没有被它牵走。');
  if (s.wastedEnergy >= b.turn) lines.push('尚有余气，先看掌中可有承上启下的一剑。');
  if (!lines.length) lines.push(s.blocked > s.taken ? '你知道哪一剑该接。下一回，也试试何时该放手。' : '接不下那一剑时，不妨先断对手的蓄势。');
  return lines.slice(0, 2);
}
