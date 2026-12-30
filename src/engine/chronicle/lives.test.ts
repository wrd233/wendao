import { afterEach, describe, expect, it, vi } from 'vitest';
import { ASCENSION_RITE } from '../../data/ascension';
import { MAHAYANA_REALM_INDEX, REALMS } from '../../data/realms';
import type { GameState } from '../../types/game';
import { useWorldStore as store } from '../../store/worldStore';
import { advanceAscension, completeAscension, guardAscension, returnToMortalRealm, startAscension } from '../ascensionEngine';
import { collectRelics, equipmentTraining } from '../equipmentCollection';
import { techniqueMasteryInfo } from '../gearDepthEngine';
import { equipmentPatch } from '../gearSetEngine';
import { advanceIdleProduction, calculateOfflineProgress } from '../offlineEngine';
import { prestigeBreakdown, resetMortalLife } from '../prestigeEngine';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { readLifetime } from '../natalCraft/lifetime/core';
import { actLives, readLives, type LivesAction } from './lives';
import { afterDissolution, keepsake, markSignatures } from './livesCarry';
import { elapseLives, hasLivesMail, worldYear, YEAR_SEC } from './livesClock';
import { answerTiandao, pendingTiandao } from './tiandaoProtocol';

const id = '1:qingxuan';
const other = '1:asheng';
const pill = 'qi_gathering_pill';
const sword = 'relic_cloud_sword';
const art = 'tech_qingyun_sword';
const fresh = () => createInitialState(1000);
const admit = { type: 'admit', id } as const;
const teach = { type: 'teach', id, item: art } as const;
const give = { type: 'gift', id, item: sword } as const;
const visit = { type: 'visit', id } as const;
const learn = { type: 'learn', id } as const;

function senior(): GameState {
  const s = fresh();
  s.caveGrid[0][0] = { row: 0, col: 0, buildingId: 'herb_plot',
    farm: { herbId: 'green_spirit_grass', keptSec: 12, plantedAt: 1, progressSec: 4 } };
  return { ...s, realmIndex: 6, bestTowerWave: 25, sect: { ...s.sect, name: '青石门' },
    alchemy: { ...s.alchemy, mastered: { [pill]: 'gentle' }, signatures: { [pill]: { name: '雨初歇', note: 'clear' } } },
    caveCare: { decor: ['tea'], autoGather: false, gentleSealUsed: false },
    ...collectRelics(s, [sword]), ...equipmentPatch({ ...s.equippedBySlot, weapon: sword }),
    natalWeaponId: sword, relicLockedAffix: { [sword]: 0 }, relicStars: { [sword]: 5 },
    weaponForgeTier: { [sword]: 3 }, relicSpiritExp: { [sword]: 940 }, relicRefineLevels: { [sword]: 7 },
    relicInscriptions: { [sword]: { id: 'storm_etch', tierId: 'silver' } },
    relicAffixes: { [sword]: [{ id: 'keen', grade: 2 }, { id: 'fury', grade: 1 }] },
    swordTrials: { ...s.swordTrials, nineThunderRelics: [sword] },
    tamedSwordSpirits: ['thunder'], boundSwordSpirits: { [sword]: 'thunder' } };
}

function step(s: GameState, ...actions: LivesAction[]) {
  for (const a of actions) {
    const before = JSON.stringify(s);
    const patch = actLives(s, a);
    expect(patch, a.type).not.toBeNull();
    expect(JSON.stringify(s)).toBe(before);
    s = { ...s, ...patch };
  }
  return s;
}

function reload(s: GameState) {
  const next = parseSave(serializeSave(s, 1000), 1000);
  expect(next).not.toBeNull();
  return next!;
}

function nextLife(s: GameState): GameState {
  const next = resetMortalLife(s, fresh(), null, 0);
  expect(actLives(next, visit)).toBeNull();
  return reload({ ...next, activeDestinyId: next.pendingDestinyChoices[0], pendingDestinyChoices: [] });
}

afterEach(() => {
  vi.unstubAllGlobals();
  store.setState(fresh());
});

describe('亲传与天地纪年', () => {
  it('旧档照读，不能把旧世缺失的人物与年月补写出来', () => {
    for (const schemaVersion of [20, 21]) {
      const old = { ...senior(), schemaVersion, reincarnationCount: 7 };
      const s = parseSave(JSON.stringify(old), 1000)!;
      expect(s.schemaVersion).toBe(21);
      expect(s.lives).toBeUndefined();
      expect(s.relicStars[sword]).toBe(5);
      const tracked = step(s, { type: 'admit', id: '8:qingxuan' });
      const view = readLives(nextLife(tracked));
      expect(view.life).toBe(9);
      expect(view.history.map(l => l.life)).toEqual([8]);
      expect(view.echoes[0].id).toBe('8:qingxuan');
    }
  });

  it('亲传非外门：三席，自愿，随历练开放，旧人不能换个岁数重收', () => {
    const s = fresh();
    expect(actLives(s, admit)).toBeNull();
    expect(readLives({ ...s, realmIndex: 2, bestTowerWave: 4 }).candidates).toHaveLength(0);
    expect(readLives({ ...s, realmIndex: 2, bestTowerWave: 5 }).candidates.map(p => p.name)).toEqual(['清玄']);
    const a = senior();
    const b = step(a, admit, { type: 'admit', id: other }, { type: 'admit', id: '1:zhiyao' });
    expect(b.sect).toBe(a.sect);
    expect(readLives(b).candidates).toHaveLength(0);
    expect(actLives(b, admit)).toBeNull();
    expect(actLives(b, { type: 'admit', id: '1:guest' })).toBeNull();
    const c = { ...nextLife(b), realmIndex: 6 };
    expect(readLives(c).students).toHaveLength(0);
    expect(readLives(c).candidates.map(p => p.name)).toEqual(['江渡', '长庚', '青禾']);
    expect(actLives(c, admit)).toBeNull();
    expect(readLives(step(c, { type: 'admit', id: '2:qingxuan' })).echoes[0].student.name).toBe('清玄');
  });

  it('离线超出产出上限，年月仍走；不替玩家作答，也不会离线直接失约', () => {
    const start = step(senior(), admit);
    expect(hasLivesMail(start)).toBe(false);
    expect(actLives(start, { type: 'choose', id, choice: 'free' })).toBeNull();
    const online = { ...start, ...advanceIdleProduction(start, YEAR_SEC - .5) };
    expect(worldYear(online)).toBe(1);
    const due = { ...online, ...advanceIdleProduction(online, .5) };
    expect(worldYear(due)).toBe(2);
    expect(hasLivesMail(due)).toBe(true);
    const away = reload({ ...start, ...calculateOfflineProgress(start, YEAR_SEC * 30).nextState });
    expect(worldYear(away)).toBe(31);
    expect(away.lives!.students[0].choice).toBeUndefined();
    const reborn = nextLife(away);
    expect(worldYear(reborn)).toBe(92);
    const later = { ...reborn, lives: elapseLives(reborn, YEAR_SEC * 200) };
    const met = step(reload(later), visit);
    expect(readLives(met).echoes[0]).toMatchObject({ met: 292, dead: false });
    const after = readLives(nextLife(met)).echoes;
    expect(after.find(e => e.dead)!.occurred).toBeGreaterThan(292);
  });

  it('师命不是替他选人生：三种答信各有余波，重复回覆不改变结果', () => {
    const s = step(senior(), admit, teach);
    const note = pendingTiandao(s, id)!;
    const echoes = new Set<string>();
    for (const choice of ['free', 'stay', 'wait']) {
      const answer = answerTiandao(s, note.token, choice);
      expect(answer.ok).toBe(true);
      const started = reload({ ...s, ...answer.patch });
      expect(answerTiandao(started, note.token, choice).patch).toBeNull();
      expect(hasLivesMail(started)).toBe(true);
      const read = step(started, { type: 'reply', id });
      expect(actLives(read, { type: 'reply', id })).toBeNull();
      expect(hasLivesMail(read)).toBe(false);
      const echo = readLives(nextLife(read)).echoes[0];
      expect(echo.student.reply).toContain('青云御剑诀');
      echoes.add(echo.form + echo.voice);
    }
    expect(echoes.size).toBe(3);
  });
});

describe('真赠与临行托付', () => {
  it('名剑连同星淬、词缀、器魂、铭文转手，不借图鉴造物；同式新剑另起', () => {
    const s = step(senior(), admit, { type: 'admit', id: other });
    expect(prestigeBreakdown(s).inscriptionScore).toBeGreaterThan(0);
    const gone = reload(step(s, give));
    expect(gone.lives!.students[0].gift).toEqual({
      id: sword, uid: '1:qingxuan:relic_cloud_sword', name: '冰霜流云剑', year: 1, origin: '早年所得，来处未记',
      stars: 5, refinement: 7, spirit: 940, forge: 3, inscription: s.relicInscriptions[sword],
      affixes: s.relicAffixes[sword], swordSpirit: 'thunder',
    });
    expect(gone.historicalRelics).toContain(sword);
    expect(gone.ownedRelics).not.toContain(sword);
    expect(gone.equippedRelics).not.toContain(sword);
    expect(gone.equippedBySlot.weapon).toBeNull();
    expect(gone.natalWeaponId).toBeNull();
    expect(gone.swordTrials.nineThunderRelics).not.toContain(sword);
    for (const map of [gone.relicAffixes, gone.relicLockedAffix, gone.relicStars, gone.relicRefineLevels,
      gone.relicSpiritExp, gone.relicInscriptions, gone.weaponForgeTier, gone.boundSwordSpirits]) {
      expect(map).not.toHaveProperty(sword);
    }
    expect(prestigeBreakdown(gone).inscriptionScore).toBe(0);
    expect(actLives(gone, { ...give, id: other })).toBeNull();
    const replacement = { ...gone, ...collectRelics(gone, [sword]) };
    expect(equipmentTraining(replacement, 'relic', sword)).toEqual({ stars: 1, refinement: 0 });
    expect(actLives(replacement, give)).toBeNull();
    const both = step(replacement, { ...give, id: other }).lives!.students;
    expect(both[0].gift!.uid).not.toBe(both[1].gift!.uid);
    expect(both[1].gift).toMatchObject({ stars: 1, refinement: 0, spirit: 0, forge: 0 });
  });

  it('传承、出借、临摹、待洗练与未醒真身不能再赠。已掌握法门方能传道', () => {
    const s = step(senior(), admit);
    for (const patch of [
      { inheritedRelicIds: [sword] }, { epochInheritance: { kind: 'relic', id: sword } },
      { starterReplicaIds: [sword] }, { sectTeaching: { 1: { relicId: sword } } },
      { realmIndex: 1, phantomRelicIds: [sword], relicStars: { [sword]: 1 } },
      { pendingRelicRoll: { relicId: sword, affixes: s.relicAffixes[sword] } },
    ] satisfies Partial<GameState>[]) {
      const blocked = { ...s, ...patch };
      expect(actLives(blocked, give)).toBeNull();
      expect(actLives(blocked, { type: 'plan', plan: { gift: { id, item: sword } } })).toBeNull();
    }
    expect(actLives({ ...s, unlockedTechniques: [] }, teach)).toBeNull();
    expect(actLives(step(s, teach), teach)).toBeNull();
  });

  it('承方人留下当日抄本，师父改名不追改。下世仍识原方，未悟不能传', () => {
    const s = step(senior(), admit);
    const recipe = { type: 'recipe', id, item: pill } as const;
    expect(actLives({ ...s, alchemy: { ...s.alchemy, mastered: undefined } }, recipe)).toBeNull();
    const copy = step(s, recipe);
    const alchemy: GameState['alchemy'] = { ...s.alchemy, signatures: { [pill]: { name: '雪霁', note: 'warm' } } };
    const changed = reload({ ...copy, alchemy, lives: markSignatures(copy, alchemy, elapseLives(copy, YEAR_SEC)) });
    expect(readLives(changed).students[0].recipe).toMatchObject({ name: '雨初歇', year: 1 });
    expect(readLives(changed).current.recipes[0]).toMatchObject({ name: '雪霁', year: 2 });
    expect(actLives(changed, recipe)).toBeNull();
    const next = nextLife(step(changed, { type: 'plan', plan: { recipe: pill } }));
    expect(next.learnedRecipes).toEqual(s.learnedRecipes);
    expect(next.alchemy).toEqual(fresh().alchemy);
    expect(next.lives!.history[0].estate!.recipe!.name).toBe('雪霁');
    const pupil = step({ ...next, realmIndex: 6 }, { type: 'admit', id: '2:qingxuan' });
    expect(actLives(pupil, { ...recipe, id: '2:qingxuan' })).toBeNull();
  });

  it('临行前可变更心意，正式兵解只留一件，铭不折果，草木与山门留迹不复制产出', () => {
    const s = step(senior(), admit);
    const planned = reload(step(s, { type: 'plan', plan: { gift: { id, item: sword }, sect: true, cave: true, recipe: pill } }));
    expect(planned.ownedRelics).toEqual(s.ownedRelics);
    expect(planned.lives!.students[0].gift).toBeUndefined();
    expect(prestigeBreakdown(planned).inscriptionScore).toBe(0);
    expect(step(planned, { type: 'plan', plan: {} })).toEqual(s);
    const lost = afterDissolution(planned, { ownedRelics: [] });
    expect(lost.lives!.plan.gift).toBeUndefined();
    const next = nextLife(planned);
    expect(next.ownedRelics).not.toContain(sword);
    expect(next.relicStars).not.toHaveProperty(sword);
    expect(next.relicRefineLevels).not.toHaveProperty(sword);
    expect(next.lives!.history[0].students[0].gift).toMatchObject({ id: sword, onDeparture: true, stars: 5 });
    expect(next.lives!.history[0].estate).toMatchObject({ sect: '青石门', recipe: { name: '雨初歇' },
      cave: { decor: ['tea'], herbs: [{ id: 'green_spirit_grass', keptSec: 12 }] } });
    expect(next.caveGrid).toEqual(fresh().caveGrid);
    expect(next.caveCare).toBeUndefined();
    expect(next.lives!.plan).toEqual({});
  });
});

describe('故山再访、习得与历史核验', () => {
  it('拜访前无所得。分灯小成有实际倍率，不强收旧物，后世见遗信不能重学', () => {
    const s = step(senior(), admit, teach, give, { type: 'choose', id, choice: 'free' });
    const next = nextLife(s);
    expect(actLives(next, learn)).toBeNull();
    expect(readLives(next).echoes[0]).toMatchObject({ id, form: '分灯', age: 80, occurred: 38, dead: false });
    expect(readLives(next).echoes[0].opening).toMatch(/冰霜流云剑.*暴击落雷.*青云御剑诀/);
    const met = reload(step(next, visit));
    expect(actLives(met, visit)).toBeNull();
    expect(techniqueMasteryInfo(met, art).scale).toBe(1);
    const learned = reload(step(met, learn));
    expect(learned.lives!.visits[id]).toEqual({ met: 62, metLife: 2, learned: 62, learnedLife: 2 });
    expect(techniqueMasteryInfo(learned, art)).toMatchObject({ exp: 120, scale: 1.2, name: '小成' });
    expect(actLives(learned, learn)).toBeNull();
    expect(learned.ownedRelics).not.toContain(sword);
    const late = nextLife({ ...learned, realmIndex: 6 });
    const note = readLives(late).echoes.find(e => e.dead)!;
    expect(note.occurred).toBeGreaterThan(100);
    const after = reload(step(late, { type: 'visit', id: note.id }));
    expect(actLives(after, { type: 'learn', id: note.id })).toBeNull();
    expect(readLives(after).echoes).toHaveLength(2);
    after.lives!.visits[note.id] = { ...after.lives!.visits[note.id], learned: worldYear(after), learnedLife: 3 };
    expect(parseSave(serializeSave(after, 1000), 1000)).toBeNull();
  });

  it('阿生不曾习艺则留遗信，所赠多留三年。一招改了他的寿数', () => {
    const early = step(senior(), { type: 'admit', id: other }, { ...give, id: other });
    const later = nextLife(early);
    const letter = readLives(later).echoes[0];
    expect(letter).toMatchObject({ dead: true, occurred: 49, place: '北崖故居' });
    const after = step(later, { type: 'visit', id: letter.id }, { type: 'learn', id: letter.id });
    expect(after.deductionPoints).toBe(later.deductionPoints + 1);
    expect(after.deductionPointsEarned).toBe(later.deductionPointsEarned + 1);
    expect(readLives(nextLife(step(early, { ...teach, id: other }))).echoes[0]).toMatchObject({ dead: false });
  });

  it('临行赠剑不改写旧信；遗札只在旧居展开，过往的剑、抄方和鞋留在同一幅画里', () => {
    const q = step(senior(), admit, teach, { type: 'choose', id, choice: 'free' }, { type: 'reply', id });
    const letter = readLives(q).students[0].reply;
    const later = nextLife(step(q, { type: 'plan', plan: { gift: { item: sword, id }, sect: true, cave: true } }));
    expect(readLives(later).history[0].students[0].reply).toBe(letter);
    expect(readLives(later).echoes[0].opening).toMatch(/青灵草.*冰霜流云剑.*一点灯花分落两盏。$/);
    const third = nextLife({ ...later, realmIndex: 6 });
    const shrine = readLives(third).echoes[0];
    expect(shrine.place).toBe('青石门祖师堂');
    expect(shrine.opening).toMatch(/祖师像.*冰霜流云剑.*暴击落雷.*镇山.*画轴/);
    expect(step(third, { type: 'visit', id: shrine.id }).ownedRelics).not.toContain(sword);
    const a = step(senior(), { type: 'admit', id: other },
      { type: 'plan', plan: { gift: { id: other, item: sword }, cave: true, sect: true, recipe: pill } });
    const note = readLives(nextLife(a)).echoes[0];
    expect(note.opening).toMatch(/屋里无人。梁下悬着冰霜流云剑.*《雨初歇》.*一双小鞋。$/);
    expect(note.opening).not.toMatch(/正殿|药柜/);
    expect(note.voice).toMatch(/桥.*脱鞋/);
  });

  it('已知人物、年代、宗旨、王层与信物均守原状；不读伪造卷页', () => {
    const valid = step(nextLife(step(senior(), admit, give)), visit, learn);
    const before = serializeSave(valid, 1000);
    for (const corrupt of [
      (s) => { s.lives!.history[0].kingFloor = 13; },
      (s) => { s.lives!.history[0].doctrine = 'fake' as GameState['lifeDoctrine']; },
      (s) => { s.lives!.history[0].students[0].admitted = 2; },
      (s) => { s.lives!.history[0].students[0].gift!.uid = 'bad'; },
      (s) => { s.lives!.visits[id].learned = 99; },
      (s) => { s.lives!.visits[id].met = 28; },
      (s) => { s.lives!.visits[id + ':letter'] = { met: 62, metLife: 2 }; },
      (s) => { s.lives!.visits['1:unheard'] = { met: 62, metLife: 2 }; },
      (s) => { s.lives!.plan.gift = { id, item: sword }; },
    ] satisfies ((s: GameState) => void)[]) {
      const forged: GameState = JSON.parse(before);
      corrupt(forged);
      expect(parseSave(JSON.stringify(forged), 1000)).toBeNull();
    }
    expect(parseSave(before, 1000)).not.toBeNull();
  });

  it('飞升不切断当世，返凡才封一世，天地只过一甲子有一', () => {
    const realm = REALMS[MAHAYANA_REALM_INDEX];
    const s = step(senior(), admit, teach, give);
    const ready: GameState = { ...s, realmIndex: realm.index, realmSubStage: 2, ascensionMirrorCleared: true,
      qi: realm.qiCap, spirit: realm.breakthroughReq.spiritMin, spiritStones: realm.breakthroughReq.spiritStones!,
      towerManualFirstClears: [100], bestTowerWave: 104, towerPeakWave: 107, towerRewardWave: 100,
      daoEvidence: { verifiedLaws: ['inverted_elements', 'double_pupil'] },
      learnedLaws: ['inverted_elements', 'double_pupil'], equippedLaws: ['inverted_elements', 'double_pupil'],
      pocketCores: [{ id: 2, generation: 3, qiPerSec: 850, spiritPerSec: 44, relicExpPerSec: .6 }],
      lives: elapseLives(s, YEAR_SEC * 2) };
    ready.caveGrid[2][2] = { row: 2, col: 2, buildingId: 'pocket_core', pocketCoreId: 2 };
    let current = { ...ready, ascensionTrial: startAscension(ready) };
    expect(current.ascensionTrial).not.toBeNull();
    for (let i = 0; i < ASCENSION_RITE.lightning.length; i++) {
      const old = current.ascensionTrial!;
      current.ascensionTrial = advanceAscension(old, old.strikeTimeLeft - .4).trial;
      const guard = guardAscension(current, i === 0 ? 'law' : 'spirit');
      expect(guard).not.toBeNull();
      current = { ...current, ...guard };
      current.ascensionTrial = advanceAscension(current.ascensionTrial!, .4).trial;
    }
    const upper = reload(completeAscension(current, current.ascensionTrial!, fresh())!);
    expect(readLives(upper)).toMatchObject({ life: 1, year: 3, history: [], current: { ending: 'ascension' } });
    const back = reload(returnToMortalRealm({ ...upper, ascensionResult: null }, fresh())!);
    expect(readLives(back)).toMatchObject({ life: 2, year: 64, history: [{ ending: 'return', end: 3 }] });
    expect(back.lives!.history[0].students[0].gift!.id).toBe(sword);
  });
});

describe('原生世界入口', () => {
  it.each([
    ['tower:11:0:0:tower:11:legacy-due:0','锁妖塔第11层所得'],
    ['sweep:23:0:0:sweep:23:1','扫荡锁妖塔第23层所得'],
    ['arena:lu_qingsong:0:0:arena:lu_qingsong:full:linked','擂台论道所得'],
    ['unknown','早年所得，来处未记'],
  ])('礼物只显示对应原物的中文来历 %s', (source, expected) => {
    const s=step(senior(),admit);
    const relicLifetime=readLifetime(s);
    const item=relicLifetime.items.find(o=>o.species===sword)!;
    item.source=source;
    relicLifetime.items.push({...item,id:'r999',source:'tower:99:year:1'});
    const gift=keepsake({...s,relicLifetime},s.lives!.students[0],sword,item.id);
    expect(gift.origin).toBe(expected);
    expect(gift.originalId).toBe(item.id);
  });
  it('塔获才记来处；已赠保底不重发；亲传经正常兵解、择命、学习与重读', () => {
    const get = store.getState;
    store.setState({ ...fresh(), realmIndex: 6 });
    const loot = { spiritStones: 0, herbs: {}, newCodexIds: [] };
    get().recordCombatProgress(11, loot, true);
    get().recordTowerBossDefeat(10, true);
    expect(readLives(get()).current.kingFloor).toBe(10);
    const run = (a: LivesAction) => get().chronicleAction(s => actLives(s, a));
    expect(run(admit)).toBe(true);
    expect(run(teach)).toBe(true);
    expect(run(give)).toBe(true);
    expect(run(give)).toBe(false);
    expect(get().lives!.students[0].gift!.origin).toContain('锁妖塔第11层所得');
    get().recordCombatProgress(12, loot, true);
    expect(get().ownedRelics).not.toContain(sword);
    expect(get().performReincarnation()).toBe(true);
    expect(run(visit)).toBe(false);
    get().chooseDestiny(get().pendingDestinyChoices[0]);
    expect(run(visit)).toBe(true);
    expect(run(learn)).toBe(true);
    expect(techniqueMasteryInfo(reload(get()), art).name).toBe('小成');
  });

  it('另一窗已写入，拒绝失去旧剑或写出第二世', () => {
    store.setState(step(senior(), admit));
    vi.stubGlobal('window', {});
    const setItem = vi.fn();
    vi.stubGlobal('localStorage', { getItem: () => 'other game', setItem });
    const get = store.getState;
    expect(get().chronicleAction(s => actLives(s, give))).toBe(false);
    expect(get().saveStatus).toBe('stale');
    expect(get().ownedRelics).toContain(sword);
    expect(get().lives!.students[0].gift).toBeUndefined();
    expect(get().performReincarnation()).toBe(false);
    expect(get().reincarnationCount).toBe(0);
    expect(setItem).not.toHaveBeenCalled();
  });
});
