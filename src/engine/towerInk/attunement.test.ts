import { describe, expect, it } from 'vitest';
import { TECHNIQUE_COMBOS } from '../../data/gearDepth';
import { GEAR_SETS, type EquippedBySlot } from '../../data/gearSets';
import { INSCRIPTIONS } from '../../data/refining';
import { RELICS } from '../../data/relicsAndTechniques';
import type { GameState } from '../../types/game';
import { collectRelics, collectTechniques } from '../equipmentCollection';
import { relicDissolveEssence } from '../gearDepthEngine';
import { equipmentPatch, equipRelicSlot } from '../gearSetEngine';
import { computeDerivedStats } from '../modifierEngine';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { autoHordeSetup, makeHordeSetup, makeInkSetup, type InkCarry } from '../towerFusion';
import { ARENA_LIMIT, createArena, inkResult, queueInput, runInkDuel, stepArena } from './index';
import {
  comboMechanism, compareMechanisms, inscriptionMechanism, mechanismSummary, relicMechanism,
  relicTrainingLine, resolveGearMechanisms, setMechanism, towerTrainingState,
} from '../gearMechanisms';

const empty = { split: 0, storm: 0, venom: 0, bell: 0, orbit: 0, reflux: 0 };
const sword = 'relic_cloud_sword';
const sabre = 'relic_iron_cleaver';
const vial = 'relic_venom_gourd';
const box = 'relic_thunder_box';
const etch = (id: string) => ({ id, tierId: 'silver' });

function outfit(positions: Partial<EquippedBySlot>, spare: string[] = []): GameState {
  const state = createInitialState(888);
  const patch = equipmentPatch({ weapon: null, armor: null, artifact: null, ornament: null, natal: null, ...positions });
  return { ...state, ...patch, ...collectRelics(state, [...patch.equippedRelics, ...spare]) };
}

describe('只从真实上阵的器、铭和道法读战印', () => {
  it('青竹在三星或器灵三阶之前沿用原本节拍；一部功法不是合击', () => {
    const state = createInitialState(888);
    expect(resolveGearMechanisms(state)).toEqual(empty);
    const id = 'relic_wooden_sword';
    state.relicSpiritExp[id] = 224;
    expect(resolveGearMechanisms(state).split).toBe(0);
    state.relicSpiritExp[id] = 225;
    expect(resolveGearMechanisms(state).split).toBe(1);
    state.relicSpiritExp[id] = 0;
    state.relicStars[id] = 3;
    expect(resolveGearMechanisms(state).split).toBe(1);
  });

  it('两套实装给不同战印与连携；换装只比较产生实效的改变', () => {
    const old = outfit({ weapon: sword, artifact: box });
    const next = outfit({ weapon: sabre, artifact: vial });
    expect(resolveGearMechanisms(old)).toEqual({ ...empty, split: 1, storm: 1 });
    expect(resolveGearMechanisms(next)).toEqual({ ...empty, venom: 1, bell: 1 });
    expect(mechanismSummary(old).reactions.join()).toContain('引雷');
    expect(mechanismSummary(next).reactions.join()).toContain('震');
    const delta = compareMechanisms(old, next);
    expect(delta.gained.join()).toContain('毒爆');
    expect(delta.lost.join()).toContain('链雷');
    expect(compareMechanisms(old, structuredClone(old))).toEqual({ gained: [], lost: [] });
  });

  it('藏物、图录、赠徒、错位、未开本命与重复引用不能生造战印', () => {
    const s = outfit({ weapon: sword }, [box, vial]);
    expect(resolveGearMechanisms(s)).toEqual({ ...empty, split: 1 });
    expect(resolveGearMechanisms({ ...s, ownedRelics: [box] })).toEqual(empty);
    expect(resolveGearMechanisms({ ...s, sectTeaching: { 7: { relicId: sword } } })).toEqual(empty);
    expect(resolveGearMechanisms({ ...s, equippedRelics: [] })).toEqual(empty);
    expect(resolveGearMechanisms(outfit({ artifact: sword }))).toEqual(empty);
    expect(resolveGearMechanisms(outfit({ natal: sword }))).toEqual(empty);
    expect(resolveGearMechanisms({ ...s, equippedRelics: [sword, sword] }).split).toBe(1);
  });

  it('虚影灵醒启本器，真身才可引铭；不能靠借星提前解封', () => {
    const s = outfit({ weapon: sword }, [sabre]);
    s.phantomRelicIds = [sword];
    s.relicInscriptions[sword] = etch('storm_etch');
    s.relicStars[sabre] = 5;
    s.relicRefineLevels[sabre] = 10;
    expect(towerTrainingState(s)).toBe(s);
    expect([0, 2, 4, 5].map(realmIndex => {
      const r = resolveGearMechanisms({ ...s, realmIndex });
      return [r.split, r.storm];
    })).toEqual([[0, 0], [0, 0], [1, 0], [1, 1]]);
    expect(relicMechanism(s, sword)).toContain('灵醒');
  });

  it('四枚主铭、同系成双和同源封顶均由真实铭文生效，不混入未选中的铭', () => {
    const s = outfit({ weapon: sword, artifact: box });
    for (const [etchId, key] of [
      ['storm_etch','storm'], ['venom_etch','venom'], ['reflux_etch','reflux'], ['piercing_etch','bell'],
    ] as const) {
      s.relicInscriptions[sword] = etch(etchId);
      expect(resolveGearMechanisms(s)[key]).toBe(key === 'storm' ? 2 : 1);
    }
    s.relicInscriptions[box] = etch('piercing_etch');
    expect(resolveGearMechanisms(s).bell).toBe(2);
    s.relicStars[box] = 5;
    s.relicInscriptions[sword] = etch('storm_etch');
    expect(resolveGearMechanisms(s).storm).toBe(2);
    expect(mechanismSummary(s).stamps.find(x => x.key === 'storm')?.sources.join()).toContain('暴击落雷');
  });

  it('同套两／四件仍守原门槛，万象只补第三件以后的战印', () => {
    const s = outfit({ weapon: sword, armor: 'relic_qingming_robe', artifact: 'relic_qingming_case' });
    s.realmIndex = 4;
    s.daoTiers.gear_soul = 2;
    s.relicInscriptions[sword] = etch('set_wildcard');
    expect(resolveGearMechanisms(s).orbit).toBe(1);
    expect(mechanismSummary(s).stamps.flatMap(x => x.sources).join()).toContain('青冥剑套');
    expect(resolveGearMechanisms({ ...s, daoTiers: {} }).orbit).toBe(0);
    expect(resolveGearMechanisms({ ...s, relicInscriptions: {} }).orbit).toBe(0);
    expect(resolveGearMechanisms({ ...s, ownedRelics: [sword, 'relic_qingming_robe'] }).orbit).toBe(0);
  });

  it('十合击必须同运、已悟、已开合击；次序不改变战力', () => {
    for (const combo of TECHNIQUE_COMBOS) {
      const s = outfit({});
      const equippedTechniques = [...combo.pair];
      const known = { ...s, realmIndex: 2, ...collectTechniques(s, equippedTechniques), equippedTechniques };
      expect(resolveGearMechanisms(known)).toEqual(empty);
      known.daoTiers.gear_soul = 1;
      expect(resolveGearMechanisms(known)).not.toEqual(empty);
      expect(resolveGearMechanisms({ ...known, equippedTechniques: [...equippedTechniques].reverse() }))
        .toEqual(resolveGearMechanisms(known));
      expect(resolveGearMechanisms({ ...known, unlockedTechniques: [combo.pair[0]] })).toEqual(empty);
      expect(resolveGearMechanisms({ ...known, equippedTechniques: [combo.pair[0]] })).toEqual(empty);
      expect(comboMechanism(combo.id)).toBeTruthy();
    }
  });

  it('同一身战印、套装与铭签说同一句：青冥三剑、霆鸣四敌；裸签不夸大', () => {
    const s = outfit({ weapon: sword, armor: 'relic_qingming_robe', artifact: box });
    s.realmIndex = 6;
    s.relicInscriptions[sword] = etch('storm_etch');
    const stamps = mechanismSummary(s).stamps;
    const split = stamps.find(x => x.key === 'split')?.line;
    const storm = stamps.find(x => x.key === 'storm')?.line;
    expect(split).toContain('分出三剑');
    expect(storm).toContain('最多连四敌');
    expect(relicMechanism(s, sword)).toBe(split);
    expect(setMechanism('qingming', 2, s)).toBe(split);
    expect(inscriptionMechanism('storm_etch', s, sword)).toBe(storm);
    expect(relicMechanism(s, box)).toBe(storm);
    expect(setMechanism('qingming', 2)).toContain('分出两剑');
    expect(setMechanism('jiuxiao', 2, s)).toContain('最多连三敌');
    expect(inscriptionMechanism('storm_etch')).toContain('最多连三敌');
  });

  it('试换按换后的真铭算，不挪用旧主兵、赠物或孤剑禁上的那一份', () => {
    const s = outfit({ weapon: sabre, artifact: box }, [sword]);
    s.relicInscriptions[sword] = etch('storm_etch');
    const original = structuredClone(s);
    const next = { ...s, ...equipRelicSlot(s, 'weapon', sword) };
    const bare = { ...s, ...equipRelicSlot(s, 'artifact', null) };
    const borrowed = (state: GameState) => inscriptionMechanism('storm_etch', state, sword);
    expect(borrowed(s)).toContain('最多连四敌');
    expect(borrowed(next)).toBe(borrowed(s));
    expect(borrowed(bare)).toContain('最多连三敌');
    expect(borrowed({ ...s, sectTeaching: { 1: { relicId: sword } } })).toContain('最多连三敌');
    expect(s).toEqual(original);
    bare.relicInscriptions[sabre] = etch('storm_etch');
    expect(borrowed(bare)).toContain('最多连三敌');
    bare.relicInscriptions[box] = etch('storm_etch');
    bare.trials.activeId = 'lone_sword';
    expect(equipRelicSlot(bare, 'artifact', box)).toBeNull();
    expect(inscriptionMechanism('storm_etch', bare, box)).toContain('最多连三敌');
    expect(relicMechanism(bare, box)).toContain('最多连三敌');
  });

  it('窄屏只露前三印，也能看见参战主兵与它的搭档，不让合击挤走', () => {
    const staff = 'relic_mingwang_staff';
    const s = outfit({ weapon: staff });
    const equippedTechniques = ['tech_qingyun_sword', 'tech_sword_rain_intent'];
    const armed = { ...s, ...collectTechniques(s, equippedTechniques), equippedTechniques, realmIndex: 6 };
    armed.daoTiers.gear_soul = 1;
    expect(mechanismSummary(armed).stamps.map(x => x.key)).toEqual(['bell', 'split', 'storm']);
    armed.relicInscriptions[staff] = etch('venom_etch');
    const shown = mechanismSummary(armed);
    expect(shown.stamps.map(x => x.key)).toEqual(['bell', 'venom', 'split', 'storm']);
    expect(shown.reactions[0]).toContain('金钟');
    const removed = { ...armed, ...equipRelicSlot(armed, 'weapon', null) };
    expect(mechanismSummary(removed).stamps.map(x => x.key)).toEqual(['split', 'storm']);
  });

  it('签覆盖当前图鉴、九套与十二铭，印面不变成长说明', () => {
    const s = outfit({});
    for (const relic of RELICS) expect(relicMechanism(s, relic.id), relic.id).toBeTruthy();
    for (const { id } of GEAR_SETS) {
      expect(setMechanism(id, 2)).toBeTruthy();
      expect(setMechanism(id, 4)).toBeTruthy();
    }
    for (const { id } of INSCRIPTIONS) expect(inscriptionMechanism(id), id).toBeTruthy();
    for (const x of mechanismSummary(outfit({ weapon: sword, artifact: box })).stamps) {
      expect(x.name.length).toBeLessThanOrEqual(4);
      expect(x.line.length).toBeLessThanOrEqual(18);
    }
    expect(relicMechanism(s, 'unknown')).toBe('');
    expect(inscriptionMechanism('unknown')).toBe('');
  });
});

describe('共修只投影上阵值，不修改原物', () => {
  it('同位只取星淬、器灵各自最高，不乘叠；换回原器、炼魄、铭文都不变', () => {
    const other = 'relic_silk_sword';
    const s = outfit({ weapon: sabre }, [sword, other, box]);
    s.relicStars[sword] = 5;
    s.relicRefineLevels[sword] = 4;
    s.relicSpiritExp[sword] = 100;
    s.relicSpiritExp[other] = 900;
    s.relicSpiritExp[box] = 2500;
    s.relicInscriptions[sword] = etch('storm_etch');
    const original = structuredClone(s);
    const worth = relicDissolveEssence(s, sabre);
    const projected = towerTrainingState(s);
    expect(projected.relicStars[sabre]).toBe(5);
    expect(projected.relicRefineLevels[sabre]).toBe(4);
    expect(projected.relicSpiritExp[sabre]).toBe(900);
    expect(projected.relicInscriptions[sabre]).toBeUndefined();
    expect(computeDerivedStats(projected).swordDamage).toBeGreaterThan(computeDerivedStats(s).swordDamage);
    expect(resolveGearMechanisms(s)).toEqual({ ...empty, bell: 2 });
    expect(relicTrainingLine(s, sabre)).toContain('共修');
    expect(towerTrainingState(projected)).toBe(projected);
    expect(relicDissolveEssence(s, sabre)).toBe(worth);
    expect(s).toEqual(original);
  });

  it('不从复刻、虚影、已赠、缺席、异槽或其他在阵器借力', () => {
    const s = outfit({ weapon: sabre }, [sword, box]);
    s.relicStars[sword] = s.relicStars[box] = 5;
    const changes: Partial<GameState>[] = [
      { starterReplicaIds: [sword] }, { phantomRelicIds: [sword] },
      { sectTeaching: { 7: { relicId: sword } } }, { ownedRelics: [sabre, box] },
      { realmIndex: 6, daoTiers: { gear_soul: 4 }, ...equipmentPatch({ ...s.equippedBySlot, natal: sword }) },
    ];
    for (const patch of changes) {
      const game = { ...s, ...patch };
      expect(towerTrainingState(game)).toBe(game);
    }
  });
});

describe('塔前一眼与真正入场是同一份战力', () => {
  it('换装借底、旧值缓存与重开一致，闲置器的雷铭和虚空触发不随星淬搬家', () => {
    const old = 'relic_roaring_sword';
    const s = outfit({ weapon: old }, [sabre]);
    s.relicStars[old] = 5;
    s.relicRefineLevels[old] = 6;
    s.relicSpiritExp[old] = 900;
    s.relicInscriptions[old] = etch('storm_etch');
    const original = structuredClone(s);
    const patch = equipRelicSlot(s, 'weapon', sabre);
    expect(patch).not.toBeNull();
    const next = { ...s, ...patch };
    const preview = relicTrainingLine(s, sabre);
    expect(preview).toContain('淬锋+6');
    expect(preview).toBe(relicTrainingLine(next, sabre));
    const plan = { form: 'blade', stance: 'B', auto: true } as const;
    const stats = computeDerivedStats(next);
    const enter = makeHordeSetup(next, plan, 5, stats);
    expect(enter).toEqual(makeHordeSetup(next, plan, 5));
    expect(enter.player.attack).toBeGreaterThan(makeInkSetup(next, plan, 5, stats).player.attack);
    expect(enter.voidSword).toBe(false);
    expect(enter.mechanisms).toEqual({ ...empty, bell: 2 });
    expect(enter.fingerprint).not.toBe(makeHordeSetup(s, plan, 5).fingerprint);
    const reloaded = parseSave(serializeSave(next, 888), 888);
    expect(reloaded).not.toBeNull();
    expect(autoHordeSetup(reloaded!, plan, 5)).toEqual(enter);
    expect(reloaded!.relicStars[sabre]).toBe(1);
    expect(reloaded!.relicSpiritExp[sabre] ?? 0).toBe(0);
    expect(s).toEqual(original);
  });

  it('以同一份真器作换装对照时，签上的联动与战局中露出的六项完全对应', () => {
    const s = outfit({ weapon: sword, artifact: box }, [sabre, vial]);
    const alternate = { ...s, ...equipRelicSlot(s, 'weapon', sabre) };
    const b = { ...alternate, ...equipRelicSlot(alternate, 'artifact', vial) };
    for (const state of [s, alternate, b]) {
      const ranks = makeHordeSetup(state, state.towerInk, 1).mechanisms;
      const { stamps } = mechanismSummary(state);
      expect({ ...empty, ...Object.fromEntries(stamps.map(x => [x.key, x.rank])) }).toEqual(ranks);
    }
    expect(mechanismSummary(s).reactions).toContain('分剑暴击也能引雷');
    expect(mechanismSummary(alternate).reactions).toEqual([]);
    expect(mechanismSummary(b).reactions).toContain('金钟一震，引爆毒瘴');
  });

  it('同一位的闲置底子只借给一个出战者；已上阵的本命真器不再供给主兵', () => {
    const echo = 'relic_silk_sword';
    const s = outfit({ weapon: sabre, natal: sword }, [echo]);
    s.realmIndex = 6;
    s.daoTiers.gear_soul = 4;
    s.relicStars[echo] = 5;
    s.relicRefineLevels[echo] = 10;
    const trial = towerTrainingState(s);
    expect(trial.relicStars[sabre]).toBe(5);
    expect(trial.relicStars[sword]).toBe(1);
    expect(trial.relicRefineLevels[sword]).toBeUndefined();
    expect(resolveGearMechanisms(s)).toEqual({ ...empty, split: 1, bell: 2 });
    const stripped = { ...s, ...equipRelicSlot(s, 'weapon', null) };
    expect(towerTrainingState(stripped).relicStars[sword]).toBe(5);
    expect(resolveGearMechanisms(stripped)).toEqual({ ...empty, split: 2 });
  });

  it('装备来源调换、强度相同就不谎报质变，同系强弱改变才提醒', () => {
    const s = outfit({ weapon: sword });
    const other = outfit({ weapon: 'relic_silk_sword' });
    const bright = { ...s, relicInscriptions: { [sword]: etch('blade_etch') } };
    expect(compareMechanisms(s, other)).toEqual({ gained: [], lost: [] });
    expect(compareMechanisms(s, bright)).toEqual({ gained: ['分剑穿阵更强'], lost: [] });
    expect(compareMechanisms(bright, s)).toEqual({ gained: [], lost: ['分剑穿阵转弱'] });
  });
});

describe('真器试刀：不替换战局数值，也不由测试直接点亮战印', () => {
  function wear(weapon: string, artifact: string | null, realmIndex = 1) {
    const base = createInitialState(812);
    const ids = artifact ? [weapon, artifact] : [weapon];
    const acquired = { ...base, realmIndex, ...collectRelics(base, ids) };
    const armed = { ...acquired, ...equipRelicSlot(acquired, 'weapon', weapon) };
    const prepared = { ...armed, ...equipRelicSlot(armed, 'artifact', artifact) };
    expect(prepared.equippedRelics).toEqual(ids);
    return prepared;
  }

  it.each([
    [sword, box, 'sword', ['分剑', '链雷', '虚空剑']],
    [sabre, vial, 'blade', ['毒雾', '毒爆', '金钟']],
    [sword, 'relic_star_cannon', 'sword', ['星环', '星阵', '分剑']],
  ] as const)('%s 搭配 %s：三种实伤都出现，分潮拾珠、破王、复演同果', (weapon, artifact, form, expected) => {
    const state = wear(weapon, artifact);
    const plan = { form, stance: 'A', auto: true } as const;
    const hits = new Set<string>();
    let previous: InkCarry | undefined;
    for (const [index, beads] of [6, 8, 10, 12, 0].entries()) {
      const setup = makeHordeSetup(state, plan, index + 1, undefined, previous);
      const arena = createArena(setup);
      if (index === 4) {
        expect(arena.player.charge).toBe(100);
        expect(arena.flow.momentum).toBe(100);
      }
      while (arena.status === 'running' && arena.tick < ARENA_LIMIT) stepArena(arena);
      for (const hit of arena.log) if (hit.target && hit.actual > 0) hits.add(hit.kind);
      const result = inkResult(arena);
      expect(result.won).toBe(true);
      expect(arena.flow.picked).toBe(beads);
      expect(runInkDuel(setup, result.tape)).toEqual(result);
      const { carryMomentum, carryCharge } = result;
      if (carryMomentum === undefined || carryCharge === undefined) throw Error('妖潮散尽，剑势未接续');
      previous = { carryMomentum, carryCharge };
    }
    for (const name of expected) expect(hits.has(name), name).toBe(true);
  });

  it('流莹丝剑只淬霆鸣，整份人物面板不变，战场却多了雷弧命中', () => {
    const id = 'relic_silk_sword';
    const s = wear(id, null, 6);
    const sameBlade = { ...s, relicInscriptions: { [id]: etch('storm_etch') } };
    const play = (state: GameState) => stepArena(createArena(makeHordeSetup(state, {
      form: 'sword', stance: 'A', auto: true,
    }, 4)), ARENA_LIMIT);
    const a = play(s);
    const b = play(sameBlade);
    expect(a.setup.player).toEqual(b.setup.player);
    expect(a.setup.fingerprint).not.toBe(b.setup.fingerprint);
    const arcs = (battle: typeof a) => battle.log.filter(x => x.kind === '链雷' && x.actual > 0);
    expect(arcs(a)).toHaveLength(0);
    expect(arcs(b).length).toBeGreaterThan(0);
  });

  it('玄铁重刀与幽冥葫芦亲控守白尖，化解催爆、随后巨刃，全程只按一次', () => {
    const setup = makeHordeSetup(wear(sabre, vial), { form: 'blade', stance: 'A', auto: false }, 5);
    const scene = stepArena(createArena(setup), 277);
    queueInput(scene, { type: 'guard' });
    stepArena(scene, 120);
    const counter = scene.log.find(x => x.kind === '化解' && x.actual);
    expect(counter?.tick).toBe(306);
    expect(scene.log.some(x => x.kind === '毒爆' && x.tick === counter?.tick && x.actual > 0)).toBe(true);
    expect(scene.log.some(x => x.kind === '巨刃' && x.tick > 306 && x.actual > 0)).toBe(true);
    stepArena(scene, ARENA_LIMIT);
    const replay = inkResult(scene);
    expect(replay.tape).toHaveLength(1);
    expect(runInkDuel(setup, replay.tape)).toEqual(replay);
  });
});
