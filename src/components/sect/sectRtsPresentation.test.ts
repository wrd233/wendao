import { describe, expect, it } from 'vitest';
import { REGULAR_RTS_MAPS, type RtsMapId } from '../../data/sectRts';
import { fitCamera } from '../../engine/sectRtsCamera';
import { createSectRts, type SectRtsOutcome } from '../../engine/sectRtsEngine';
import { COMMANDER_BRIEF } from '../panels/SectRtsBriefing';
import { radialPositions } from './SectRtsStage';
import { buildBattleReview, describeMapMutators } from './sectRtsPresentation';

function mockOutcome(overrides: Partial<SectRtsOutcome['telemetry']> = {}, won = false): SectRtsOutcome {
  return {
    won,
    clearSec: 64.2,
    flankTriggered: (overrides.flankCount ?? 0) > 0,
    recaptureTriggered: (overrides.recaptureCount ?? 0) > 0,
    telemetry: {
      clearSec: 64.2,
      daoGap: 0,
      flankCount: 0,
      recaptureCount: 0,
      defenseMoraleCount: 0,
      maxForges: 0,
      enemyMaxForges: 1,
      skillsCast: 1,
      sectSealCast: 0,
      holyBuiltCount: 0,
      lamentFaithGained: 12,
      earlyCampUpgradesPunished: 0,
      enemyDoctrine: 'blitz',
      playerDoctrine: 'bloom',
      ...overrides,
    },
  };
}

describe('sectRtsPresentation', () => {
  it('木灵根展示文案与引擎 +10% 产兵数值一致', () => {
    expect(COMMANDER_BRIEF.wood[0]).toContain('+10%');
    expect(COMMANDER_BRIEF.wood[0]).not.toContain('+14%');
  });

  it('败北复盘按优先级诊断并匹配对应演武试炼', () => {
    const battle = createSectRts('ember_valley', 'wood', 'rusher', 0, null, undefined, { player: 2, enemy: 4 });
    const noFlank = buildBattleReview(battle, mockOutcome({ flankCount: 0, enemyMaxForges: 3, maxForges: 0, daoGap: 2 }));
    expect(noFlank.lines[0]).toContain('合围破防');
    expect(noFlank.lines[1]).toContain('炼剑炉');
    expect(noFlank.drillSuggestion?.id).toBe('drill_flank');

    const greedy = buildBattleReview(battle, mockOutcome({ flankCount: 2, earlyCampUpgradesPunished: 1, enemyMaxForges: 1, maxForges: 1 }));
    expect(greedy.lines[0]).toContain('开局升阶期');
    expect(greedy.drillSuggestion?.id).toBe('drill_rush_punish');
  });

  it('逆境越阶获胜输出越阶夸赞', () => {
    const battle = createSectRts('ember_valley', 'fire', 'rusher', 0, null, undefined, { player: 2, enemy: 4 });
    const win = buildBattleReview(battle, mockOutcome({ flankCount: 3, daoGap: 2 }, true));
    expect(win.lines[0]).toContain('逆伐');
    expect(win.lines[0]).toContain('合围 3 次');
    expect(win.drillSuggestion).toBeUndefined();
  });

  it('准确提取复合地图天象与四阶圣筑标签', () => {
    const apexTags = describeMapMutators('taixuan_apex').map((t) => t.id);
    expect(apexTags).toEqual(expect.arrayContaining(['tide', 'surge', 'portal']));

    const taixuan2Tags = describeMapMutators('taixuan_2').map((t) => t.id);
    expect(taixuan2Tags).toEqual(expect.arrayContaining(['zone-fire_vein', 'zone-thunder_ridge', 'holy']));
  });

  it('所有地图最左侧据点的轮盘操作按钮不会与左侧派兵栏重叠', () => {
    const viewports = [
      { width: 1280, height: 800 },
      { width: 1024, height: 768 },
      { width: 390, height: 844 },
    ];
    for (const mapId of Object.keys(REGULAR_RTS_MAPS) as RtsMapId[]) {
      const battle = createSectRts(mapId, 'fire');
      const nodes = Object.values(battle.nodes);
      const leftmost = [...nodes].sort((a, b) => a.x - b.x)[0];
      for (const vp of viewports) {
        const compact = vp.width <= 520;
        const buttonRadius = compact ? 20 : 23;
        const railWidth = compact ? 36 : Math.min(55, Math.max(44, vp.width * 0.05)) + 2;
        const railRight = 5 + railWidth;
        const railHalfH = compact ? 104 : 116;
        const scale = Math.min(1.32, Math.max(0.72, Math.min(vp.width / 640, vp.height / 530)));
        const board = { width: vp.width, height: vp.height, scale, camera: fitCamera() };
        const pts = radialPositions(board, leftmost, nodes, 4);
        expect(pts).toHaveLength(4);
        for (const pt of pts) {
          const inRailBand = Math.abs(pt.y - vp.height / 2) < railHalfH + buttonRadius;
          if (inRailBand) {
            expect(pt.x - buttonRadius, `${mapId} @ ${vp.width}x${vp.height}`).toBeGreaterThanOrEqual(railRight);
          }
          expect(pt.x - buttonRadius).toBeGreaterThanOrEqual(0);
          expect(pt.x + buttonRadius).toBeLessThanOrEqual(vp.width);
        }
      }
    }
  });
});
