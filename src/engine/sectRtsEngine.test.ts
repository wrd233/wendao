import { describe, expect, it } from 'vitest';
import {
  castCommanderSkill, createSectRts, dispatchTroops, nodeCapacity, RTS_STEP, stepSectRts,
  type RtsBattle,
} from './sectRtsEngine';

function advance(battle: RtsBattle, seconds: number) {
  for (let tick = 0; tick < Math.round(seconds / RTS_STEP); tick++) stepSectRts(battle, RTS_STEP);
}

describe('宗道夺脉演武', () => {
  it('兵营持续产兵，派遣整数兵力并夺取中立点', () => {
    const battle = createSectRts('jade_spring', 'earth');
    advance(battle, 2);
    expect(battle.nodes.home.troops).toBeCloseTo(31.2);
    expect(dispatchTroops(battle, 'home', 'west', 0.5)).toBe(true);
    expect(battle.armies.find((army) => army.side === 'player')?.troops).toBe(15);
    advance(battle, 4);
    expect(battle.nodes.west.owner).toBe('player');
    expect(battle.nodes.west.troops).toBeGreaterThan(8);
  });

  it('两秒内不同来路才触发合围，金主帅提高倍率', () => {
    const assault = (root: 'earth' | 'metal', sameSource = false) => {
      const battle = createSectRts('jade_spring', root);
      battle.nextDecision = Infinity;
      battle.nodes.west.owner = 'player';
      battle.nodes.west.troops = 24;
      battle.nodes.shrine.troops = 19;
      dispatchTroops(battle, sameSource ? 'west' : 'home', 'shrine', 0.25);
      dispatchTroops(battle, 'west', 'shrine', 0.5);
      advance(battle, 3.3);
      return battle;
    };
    const repeat = assault('earth', true);
    const normal = assault('earth');
    const metal = assault('metal');
    expect(repeat.effects).not.toContainEqual(expect.objectContaining({ text: '合围 ×1.28' }));
    expect(normal.effects).toContainEqual(expect.objectContaining({ text: '合围 ×1.28' }));
    expect(metal.effects).toContainEqual(expect.objectContaining({ text: '合围 ×1.45' }));
    expect(metal.nodes.shrine.troops).toBeGreaterThan(normal.nodes.shrine.troops);
  });

  it('技能只在有效施法时扣香火，并让金钟挡住攻城', () => {
    const battle = createSectRts('jade_spring', 'earth');
    battle.nextDecision = Infinity;
    battle.sides.player.faith = 100;
    expect(castCommanderSkill(battle, 'minor', 'enemy')).toBe(false);
    expect(battle.sides.player.faith).toBe(100);
    expect(castCommanderSkill(battle, 'minor', 'home')).toBe(true);
    expect(battle.sides.player.faith).toBe(55);
    expect(battle.sides.player.readyAt.minor).toBe(12);
    expect(castCommanderSkill(battle, 'minor', 'home')).toBe(false);
    battle.nodes.west.owner = 'enemy';
    battle.nodes.west.troops = 30;
    battle.nodes.home.troops = 0;
    dispatchTroops(battle, 'west', 'home', 1, 'enemy');
    advance(battle, 3.3);
    expect(battle.nodes.home.owner).toBe('player');
    expect(battle.effects).toContainEqual(expect.objectContaining({ text: '金钟挡下' }));
  });

  it.each([
    ['jade_spring', 'rusher'],
    ['dragon_crown', 'turtle'],
    ['nine_horizons', 'flanker'],
  ] as const)('%s 的 %s 可持续决策 90 秒', (map, ai) => {
    const battle = createSectRts(map, 'water', ai);
    dispatchTroops(battle, 'home', map === 'nine_horizons' ? 'portal' : 'west', 0.5);
    advance(battle, 90);
    expect(battle.time).toBe(90);
    expect(battle.nextArmy).toBeGreaterThan(2);
    expect(Object.values(battle.nodes).some((node) => node.owner === 'enemy' && !node.hq)).toBe(true);
    expect(Object.values(battle.nodes).every((node) => node.troops >= 0 && node.troops <= nodeCapacity(node))).toBe(true);
    expect(battle.armies.every((army) => Number.isFinite(army.progress) && army.troops > 0)).toBe(true);
  });
});
