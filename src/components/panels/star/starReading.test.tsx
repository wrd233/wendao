import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { STAR_CORES } from '../../../data/starCores';
import { TALENT_MAP, TALENT_NODES } from '../../../data/talents';
import { starDisclosure } from '../../../engine/cultivationDisclosure';
import { myriadDeduce } from '../../../engine/progressionEngine';
import { createInitialState } from '../../../engine/saveEngine';
import { convertDeductionToTalentPoint } from '../../../engine/talentEngine';
import type { GameState } from '../../../types/game';
import { ChartCompass } from './ChartCompass';
import { branchMap } from './chartGeometry';
import { coreBenefit, enlightenment, starBenefit } from './starReading';

const sky = (tier: number, patch: Partial<GameState> = {}): GameState => ({
  ...createInitialState(1_000, () => .5), realmIndex: 5, daoTiers: { talent_sovereign: tier }, ...patch,
});

function draw(state: GameState, guide?: string) {
  return renderToStaticMarkup(<ChartCompass state={state} visible={starDisclosure(state)} guide={guide}
    view="path" omen="推演台" onOpen={() => {}} onChoose={() => {}} />);
}

describe('星盘短签 · 转盘、详签共用真实星印', () => {
  it('初开只看内环和观兆；一阶保留升阶入口，二阶展星宿，三阶展法则', () => {
    const plain = draw(sky(0));
    expect(plain).toContain('data-star-action="omens"');
    expect(plain).toContain('data-guide="talents-palace"');
    expect(plain.match(/data-seat="/g)).toHaveLength(8);
    const first = draw(sky(1));
    for (const html of [first, plain]) expect(html).not.toMatch(/虚空星孔|十二星宿|法则星穹|跨系|外垣/);
    expect(first).toContain('data-star-action="more"');
    const second = draw(sky(2));
    for (const entry of ['虚空星孔', '十二星宿', '跨系', '外垣']) expect(second).toContain(entry);
    expect(second).not.toContain('法则星穹');
    expect(draw(sky(3))).toContain('法则星穹');
  });

  it('引路可单独显露指定目标；已有星核能找到旧入口但不凭空获得镶嵌权限', () => {
    const guide = draw(sky(0), 'talents-constellations');
    expect(guide).toContain('data-guide="talents-constellations"');
    expect(guide).not.toMatch(/虚空星孔|法则星穹|跨系|外垣/);
    expect(draw(sky(0), 'talents-hybrid')).toContain('data-guide="talents-hybrid"');
    expect(draw(sky(0, { ownedStarCores: ['sword_core'] }))).toMatch(/data-star-action="cores"[^>]*data-veiled="true"/);
  });

  it('135 枚星印不再含笼统占位句，短签绝不改任何前置、费用或加成', () => {
    expect(TALENT_NODES).toHaveLength(135);
    for (const { node } of Object.values(branchMap).flat()) {
      const original = TALENT_MAP[node.id];
      expect({ ...node, description: original.description }).toEqual(original);
      expect(starBenefit(original)).not.toMatch(/对应星脉|增加飞剑真伤|窗口|[a-z]/i);
      expect(node.description.trim()).toBeTruthy();
      expect(node.description).not.toContain('对应星脉');
    }
    expect(starBenefit(TALENT_MAP.sword_upper)).toBe('每重飞剑伤害 +8%');
    expect(starBenefit(TALENT_MAP.body_lower)).toBe('每重飞剑真伤 +5%');
    expect(starBenefit(TALENT_MAP.thunder_burst)).toContain('+40%');
    expect(STAR_CORES.map(coreBenefit).join('')).not.toMatch(/结算|独立增伤|前置|[a-z]/i);
  });

  it('燃念门槛不是扣款额，差一点不能显示已集满', () => {
    expect(enlightenment(sky(1, { spirit: 99 })).canUse).toBe(false);
    expect(enlightenment(sky(1, { spirit: 1199 })).benefit).toBe('星光 11.9/12');
    expect(enlightenment(sky(1, { spirit: 0, deductionPoints: 12 }))).toEqual({
      burnsAll: false, canUse: true, benefit: '悟道点 +1',
    });
    for (const s of [
      sky(1, { spirit: 100 }), sky(1, { spirit: 1200 }), sky(1, { spirit: 750, unlockedTalents: ['spirit_deduce'] }),
      sky(1, { spirit: 5000, deductionTalentExchanges: 16 }), sky(1, { spirit: 5000, talentPointsEarned: 96 }),
    ]) {
      const before = JSON.stringify(s);
      const burn = myriadDeduce(s, 1);
      expect(burn?.spirit).toBe(0);
      const gift = convertDeductionToTalentPoint({ ...s, ...burn });
      expect(enlightenment(s).burnsAll).toBe(true);
      expect(enlightenment(s).benefit === '悟道点 +1').toBe(!!gift);
      expect(JSON.stringify(s)).toEqual(before);
    }
  });
});
