import { RELIC_MAP } from '../data/relicsAndTechniques';
import { REALMS } from '../data/realms';
import type { GameState, SystemId } from '../types/game';
import { meetsPathRequirements } from './attentionEngine';
import { towerWorldLimit } from './combat/runRules';
import { affordableMeridians } from './meridianEngine';
import { computeDerivedStats } from './modifierEngine';
import { originalStarMultiplier, weaponDamageRatio } from './natalCraft/growth/battle';
import { enhanceCapFor, nextEnhanceMilestone, trainingPrice24 } from './natalCraft/growth/training';
import { readLifetime } from './natalCraft/lifetime/core';

export interface SmartNextAction {
  kind: 'meridian' | 'breakthrough' | 'star' | 'enhance' | 'tower';
  label: string;
  badge: string;
  system: SystemId | 'hub';
  tone: 'gold' | 'jade';
}

function equippedWeaponOriginal(state: GameState) {
  const bag = readLifetime(state);
  const oid = bag.slots.weapon;
  if (!oid) return null;
  const item = bag.items.find((o) => o.id === oid && o.owner === 'self' && o.holder === 'self' && o.phase === 'body');
  if (!item) return null;
  const meta = RELIC_MAP[item.species];
  return meta ? { item, name: item.name || meta.name } : null;
}

/**
 * Pure priority recommender for one-tap post-boss / Hub coffer guidance.
 * Always verifies live currency & unlock rules so every CTA executes honestly.
 */
export function pickSmartNextAction(state: GameState): SmartNextAction | null {
  if (state.realmIndex < REALMS.length - 1 && meetsPathRequirements(state)) {
    return {
      kind: 'breakthrough',
      label: '破境条件已齐 · 归山破境',
      badge: '可破境',
      system: 'hub',
      tone: 'gold',
    };
  }

  if (state.unlockedSystems.includes('meridian')) {
    const available = affordableMeridians(state);
    const benefits = [
      ['qi_1', '吐纳加速'], ['sword_1', '飞剑 +1'], ['small_cycle', '灵气 ×1.6 · 伤害 ×1.35'],
      ['spirit_1', '神识 +1.5/s'], ['qi_2', '吐纳加算 +45%'], ['sword_2', '攻速加算 +30%'], ['spirit_2', '神识上限 +60'],
    ] as const;
    for (const [id, benefit] of benefits) {
      const node = available.find(n => n.id === id);
      if (!node) continue;
      let badge: string = benefit;
      if (id === 'qi_1') {
        const after = computeDerivedStats({ ...state, unlockedMeridians: [...state.unlockedMeridians, id] });
        badge = '灵气 ×' + (after.qiPerSec / computeDerivedStats(state).qiPerSec).toFixed(1);
      }
      return { kind: 'meridian', label: '冲开' + node.name, badge, system: 'meridian', tone: 'jade' };
    }
  }

  if (state.unlockedSystems.includes('gear')) {
    const weapon = equippedWeaponOriginal(state);
    if (weapon) {
      const { item, name } = weapon;
      if (item.stars < 5) {
        const starPrice = trainingPrice24('star', item.stars + 1);
        if (state.spiritStones >= starPrice.stones && state.relicEssence >= starPrice.essence) {
          const nextMult = originalStarMultiplier(item.stars + 1);
          return {
            kind: 'star',
            label: `${name} 可升至 ${item.stars + 1}★`,
            badge: `星威 ×${nextMult.toFixed(2)}`,
            system: 'gear',
            tone: 'gold',
          };
        }
      }

      const lv = item.enhance ?? 0;
      const cap = enhanceCapFor(item, state);
      if (lv < cap) {
        let stones = state.spiritStones;
        let affordable = 0;
        let lvCursor = lv;
        while (lvCursor < cap && affordable < 20) {
          const price = trainingPrice24('enhance', lvCursor + 1).stones;
          if (stones < price) break;
          stones -= price;
          lvCursor++;
          affordable++;
        }
        const milestone = nextEnhanceMilestone(lv, cap);
        if (milestone !== null && lv + affordable >= milestone) {
          return {
            kind: 'enhance',
            label: `${name} 可直达 Lv.${milestone} 小淬锋`,
            badge: `直达 Lv.${milestone} 质变`,
            system: 'gear',
            tone: 'gold',
          };
        }
        if (affordable >= 3 || (lv < 10 && affordable >= 1)) {
          return {
            kind: 'enhance',
            label: `${name} 可淬锋 +${affordable} 级`,
            badge: `伤害 +${Math.round((weaponDamageRatio(state, item.id, lvCursor) - 1) * 1000) / 10}%`,
            system: 'gear',
            tone: 'gold',
          };
        }
      }
    }
  }

  if (state.unlockedSystems.includes('combat')) {
    const limit = towerWorldLimit(state.ascensionCount > 0, state.immortalRank);
    const target = Math.min(limit, state.bestTowerWave + 1);
    return {
      kind: 'tower',
      label: `再探锁妖塔 · 第 ${target} 层`,
      badge: target % 5 === 0 ? '妖王关' : '赚灵石',
      system: 'combat',
      tone: 'jade',
    };
  }

  return null;
}
