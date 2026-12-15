import { describe, expect, it } from 'vitest';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { resolveGathering } from '../gatheringEngine';
import { resolveGhost, marketSession } from '../ghostMarketEngine';
import { GARDEN_YEAR_SEC } from '../farmEngine';
import { recordMasterVictory } from '../arenaRules';
import { livesOf } from './livesClock';
import { resetMortalLife } from '../prestigeEngine';
import type { GameState } from '../../types/game';
import {
  answerTiandao, exportTiandao, herbGate, installOriginal, installTiandao, pendingTiandao, previewTiandao,
  tiandaoEntries, tiandaoShelf,
} from './tiandaoProtocol';
import { auditTiandao, parseTiandao, PACK_BYTES, type TiandaoArcPack, type TiandaoEffect } from './tiandaoSchema';
import { foldedPaper, shouldLightTiandao } from './tiandaoRead';

const fresh = () => createInitialState(1000);
function play(effects: TiandaoEffect[] = [], id = 'water'): TiandaoArcPack {
  return {
    format: 'TiandaoArcPack', version: 2, title: '汀上人家', id,
    scenes: [
      { id: 'tea', title: '分茶', mood: 'rain', body: '来时有人添柴。', from: '卖茶翁', choices: [
        { id: 'give', label: '解下蓑衣', hint: '留给下一位。', effects, next: 'bank' },
        { id: 'leave', label: '乘舟去', hint: '隔水，道一声好。', effects: [] },
      ] },
      { id: 'bank', title: '北岸', mood: 'mist', body: '烟色淡。', from: '渡娘', choices: [
        { id: 'stow', label: '靠岸', hint: '同饮一杯罢。', effects: [{ kind: 'titleNote', text: '北岸的故人' }] },
      ] },
    ],
  };
}
const raw = (p: TiandaoArcPack) => JSON.stringify(p);
function load(p = play(), s = fresh()) {
  const installed = installTiandao(s, raw(p));
  expect(installed.ok).toBe(true);
  return { ...s, ...installed.patch };
}
function carry(s: GameState) {
  const copy = parseSave(serializeSave(s, 1000), 1000);
  expect(copy).not.toBeNull();
  return copy!;
}
function reply(s: GameState, id = 'give', target?: string) {
  const letter = pendingTiandao(s, undefined, target)!;
  const result = answerTiandao(s, letter.token, id);
  expect(result.ok, result.message).toBe(true);
  return { ...s, ...result.patch };
}

describe('天机双卷 · 同源验真', () => {
  it('逐键指出越界，不在游戏内回显外来卷文；拒绝替换、额外权限、同名暗键与过量原始字节', () => {
    const text = raw(play([{ kind: 'stones', count: 6 }]));
    const s = fresh();
    for (const [bad, needle] of [
      [text.replace('"count":6', '"count":6,"c\\u006funt":6'), 'effects[0].count'],
      [text.replace('"count":6', '"count":6.0000000000000001'), 'effects[0].count'],
      [text.replace('"count":6', '"count":6,"盗印":1'), 'effects[0]'],
      [text.replace('"stones"', '"daoFruits"'), 'effects[0].kind'],
      [text.replace('"rain"', '"unreal"'), 'scenes[0].mood'],
      [text.replace('来时有人添柴。', '留个回执。'), 'scenes[0].body'],
      [text.replace('来时有人添柴。', 'ｈｔｔｐｓ：／／行。'), 'scenes[0].body'],
      [text.replace('来时有人添柴。', 'javascript:alert(1)'), 'scenes[0].body'],
      [text.replace('来时有人添柴。', 'www.example.org'), 'scenes[0].body'],
      [text.replace('来时有人添柴。', '照\u202e梅'), 'scenes[0].body'],
      [text.replace('来时有人添柴。', '伪\uFFFD笔'), 'scenes[0].body'],
      [text.replace('"version":2', '"version":1'), 'scenes[0].mood'],
      [text.replace('"next":"bank"', '"next":"tea"'), 'choices[0].next'],
      [text.replace(',"next":"bank"', ''), 'scenes[1]'],
      [text.padEnd(PACK_BYTES, ' '), '$'],
    ]) {
      expect(() => parseTiandao(bad), bad.slice(0, 40)).toThrow(needle);
      const result = previewTiandao(s, bad);
      expect(result.ok).toBe(false);
      expect(result.message).not.toMatch(/盗印|script|伪|scenes|effects|回执|试算/);
      expect(installTiandao(s, bad).patch).toBeNull();
    }
  });

  it('总量包括永不能同时取得的分支；逐项路径最大值不能凭空相加', () => {
    const p = play([{ kind: 'stones', count: 32 }, { kind: 'spirit', count: 2 }]);
    const other = p.scenes[0].choices[1].effects;
    other.push({ kind: 'stones', count: 28 }, { kind: 'spirit', count: 1 });
    p.scenes[1].choices[0].effects.push({ kind: 'pill', id: 'qi_gathering_pill', count: 1 });
    expect(auditTiandao(parseTiandao(raw(p)))).toEqual({
      paths: 2, total: { supplies: 3, stones: 60, spirit: 3 }, maximum: { supplies: 3, stones: 32, spirit: 2 },
    });
    other[0] = { kind: 'stones', count: 29 };
    expect(() => parseTiandao(raw(p))).toThrow('choices[1].effects[0]');
    other[0] = { kind: 'stones', count: 28 };
    other[1] = { kind: 'spirit', count: 2 };
    expect(() => parseTiandao(raw(p))).toThrow('choices[1].effects[1]');
  });

  it('禁掉无出口选择、空头约战、伪证与不可能的目标', () => {
    const p = play();
    const one = p.scenes[0];
    one.choices[0].when = { doctrine: 'body' };
    one.choices[1].when = { hasSignatureRecipe: true };
    expect(() => parseTiandao(raw(p))).toThrow('choices');
    delete one.choices[1].when;
    for (const effect of [
      { kind: 'challenge', target: 'tower', floor: 9 },
      { kind: 'challenge', target: 'tower', floor: 1005 },
      { kind: 'challenge', target: 'arena', id: 'other' },
      { kind: 'challenge', target: 'arena', id: 'lu_qingsong', won: true },
      { kind: 'titleNote', text: '山'.repeat(41) },
      { kind: 'stones', count: 0 }, { kind: 'spirit', count: 4 },
    ]) {
      one.choices[0].effects = [effect as TiandaoEffect];
      expect(() => parseTiandao(raw(p))).toThrow('effects[0]');
    }
    one.choices[0].effects = [];
    one.choices[1].effects = [{ kind: 'challenge', target: 'tower', floor: 5 }];
    expect(() => parseTiandao(raw(p))).toThrow('choices[1]');
  });
});

describe('验卷与读档不混权', () => {
  it('旧卷沿用原文边界，开新卷另验文风。相同解码对象走旧档与导入两道门结论一致', () => {
    const p = play([], 'old-paper');
    p.version = 1;
    p.scenes.forEach(scene => delete scene.mood);
    p.scenes[1].choices[0].effects = [{ kind: 'record', text: '掌柜抱着账本，低头数星星。' }];
    const valid = raw(p);
    const inputs = [
      valid, valid.replace('数星星', '看山门的www.example.com'),
      valid.replace('数星星', '看https://example.com'), valid.replace('数星星', '<b>好</b>'),
      valid.replace('数星星', '照\u200e梅'), valid.replace('北岸', '河'.repeat(19)),
      valid.replace('old-paper', 'local-x'), valid.replace('"next":"bank"', '"next":"tea"'),
      valid.replace('"record"', '"titleNote"'), valid.replace('"record"', '"seed"'),
      valid.replace('"record"', '"record","count":1'), valid.replace(',"next":"bank"', ''),
      valid.replace('"effects":[]', '"effects":[{"kind":"herb","id":"green_spirit_grass","count":4}]'),
    ];
    for (const [i, text] of inputs.entries()) {
      const game = fresh();
      const imported = installTiandao(game, text).ok;
      const tiandao = { volumes: [{ pack: JSON.parse(text), path: [] }] };
      const loaded = parseSave(JSON.stringify({ ...game, tiandao }), 1000);
      expect(imported, String(i)).toBe(i < 2);
      expect(Boolean(loaded)).toBe(imported);
    }
    expect(tiandaoEntries(reply(reply(carry(load(p))), 'stow'))[0].text).toContain('账本');
    expect(parseTiandao('\uFEFF' + valid)).toEqual(p);
    const bytes = new TextEncoder().encode(valid).length;
    expect(() => parseTiandao('\uFEFF' + valid + ' '.repeat(PACK_BYTES - bytes))).toThrow('KiB');
    expect(() => parseTiandao(raw(play()).replace('来时有人添柴。', 'API docs'))).toThrow('body');
  });

  it('卷封无权改存档；签收重审，落笔才增资，过页、重投与旧卷重名无利可图', () => {
    const p = play([{ kind: 'stones', count: 60 }, { kind: 'spirit', count: 3 },
      { kind: 'record', text: '小舟去，春未尽。' }]);
    const s = { ...fresh(), spirit: 400.5, spiritStones: 9.125 };
    const before = serializeSave(s, 1000);
    const cover = previewTiandao(s, raw(p));
    expect(cover.ok).toBe(true);
    if (cover.ok) cover.pack.scenes.length = 0;
    expect(serializeSave(s, 1000)).toBe(before);
    const first = carry(load(p, s));
    expect(first.spiritStones).toBe(9.125);
    expect(first.spirit).toBe(400.5);
    expect(installTiandao(first, raw(p)).patch).toBeNull();
    const lit = pendingTiandao(first)!;
    expect(lit).toMatchObject({ mood: 'rain', ordinal: 1 });
    const second = carry(reply(first));
    expect(second.spiritStones).toBe(69.125);
    expect(second.spirit).toBe(403.5);
    expect(second.heartDemon).toBe(s.heartDemon);
    expect(second.herbs).toEqual(s.herbs);
    expect(pendingTiandao(second)).toMatchObject({ mood: 'mist', ordinal: 2 });
    expect(answerTiandao(second, lit.token, 'give').patch).toBeNull();
    const end = carry(reply(second, 'stow'));
    expect(tiandaoEntries(end).map(e => e.text)).toEqual(['小舟去，春未尽。', '北岸的故人']);
    expect(tiandaoShelf(end)[0]).toMatchObject({ status: 'finished', history: [
      { title: '分茶', label: '解下蓑衣', year: 1 }, { title: '北岸', text: '北岸的故人' },
    ] });
    expect(installTiandao(end, raw({ ...p, title: '水面寒' })).patch).toBeNull();
  });

  it('随信之物原子交付：一项过界，不给其余，不留一笔', () => {
    const s = load(play([{ kind: 'stones', count: 1 }, { kind: 'herb', id: 'green_spirit_grass', count: 3 },
      { kind: 'spirit', count: 1 }]));
    const old = pendingTiandao(s)!;
    for (const n of [Number.MAX_SAFE_INTEGER, -1, Infinity, NaN]) {
      for (const field of ['spiritStones', 'spirit']) {
        const bad = { ...s, [field]: n };
        expect(answerTiandao(bad, old.token, 'give').patch).toBeNull();
        expect(tiandaoShelf(bad)[0].history).toEqual([]);
        expect(bad.herbs).toEqual(fresh().herbs);
      }
    }
  });

  it('客卷八部同读，三十二部完卷仍可逐卷翻旧事；三部山中藏卷绝不挤掉客卷', () => {
    let s = fresh();
    for (let i = 0; i < 8; ++i) s = load(play([], 'first-' + i), s);
    expect(installTiandao(s, raw(play())).ok).toBe(false);
    for (const id of ['night-ferry', 'pine-furnace', 'second-lamp']) {
      const text = raw(play([], id));
      expect(installTiandao(s, text).ok).toBe(false);
      const result = installOriginal(s, text);
      expect(result.ok).toBe(true);
      s = { ...s, ...result.patch };
      expect(installOriginal(s, text).ok).toBe(false);
    }
    expect(installOriginal(s, raw(play())).ok).toBe(false);
    const outcome = [{ kind: 'record' as const, text: '潮移一寸。' }];
    for (let i = 0; i < 8; ++i) s = reply(s, 'leave', 'first-' + i);
    expect(installTiandao(carry(s), raw(play([], 'first-0'))).ok).toBe(false);
    for (let i = 0; i < 24; ++i) {
      const id = 'after-' + i;
      s = reply(reply(load(play(outcome, id), s), 'give', id), 'stow', id);
    }
    const old = carry(s);
    const shelf = tiandaoShelf(old);
    expect(shelf.filter(x => x.builtin)).toHaveLength(3);
    expect(shelf.filter(x => x.status === 'finished')).toHaveLength(32);
    expect(tiandaoEntries(old)).toHaveLength(48);
    expect(installTiandao(old, raw(play())).ok).toBe(false);
  });

  it('封皮、结局、史实任一处改损都不能把已结客卷读成可领新卷', () => {
    const s = carry(reply(load(play([{ kind: 'spirit', count: 1 }]))));
    const v = s.tiandao!.volumes[0];
    for (const changed of [
      { ...v, path: [] }, { ...v, builtin: true as const }, { ...v, seal: undefined },
      { ...v, pack: { ...v.pack, title: '另一条河' } },
      { ...v, path: [{ life: 1, year: 1, id: 'leave' }] },
    ]) {
      const altered = { ...s, tiandao: { volumes: [changed] } };
      expect(parseSave(JSON.stringify(altered), 1000)).toBeNull();
      expect(pendingTiandao(altered)).toBeNull();
      expect(installTiandao(altered, raw(play([], 'other'))).patch).toBeNull();
    }
  });
});

describe('约在烟水外 · 约战只认应约以后的胜证', () => {
  const arena = play([{ kind: 'challenge', target: 'arena', id: 'lu_qingsong' }]);
  const king = play([{ kind: 'challenge', target: 'tower', floor: 5 }]);
  const arenaStart = () => ({ ...fresh(), realmIndex: 4 });
  function win(s: GameState, pact = false) {
    const result = recordMasterVictory(s, 'lu_qingsong', pact ? ['one_sword'] : [], () => .5);
    expect(result).not.toBeNull();
    return { ...s, ...result };
  }

  it('出门未胜不续；真实论道结算可开，随后重签旧约不能借用旧胜，须立更高约', () => {
    const freshStart = arenaStart();
    const first = carry(reply(load(arena, freshStart)));
    expect(first.lifeDefeatedMasters).toEqual([]);
    expect(first.spiritStones).toBe(freshStart.spiritStones);
    expect(pendingTiandao(first)).toBeNull();
    expect(shouldLightTiandao({ ...first, defeatedMasters: ['lu_qingsong'] })).toBe(false);
    expect(tiandaoShelf(first)[0].reason).toContain('陆青松');
    const won = carry(win(first));
    expect(pendingTiandao(won)?.title).toBe('北岸');
    const next = carry(reply(load({ ...arena, id: 'next' }, reply(won, 'stow'))));
    expect(pendingTiandao(next)).toBeNull();
    expect(tiandaoShelf(next)[0].reason).toContain('一重约');
    expect(pendingTiandao(carry(win(next, true)))?.title).toBe('北岸');
  });

  it('接约前已赢时，陈旧答语不替玩家接下新约；只转世并不算胜', () => {
    const initial = load(arena, arenaStart());
    const prev = pendingTiandao(initial)!;
    const beaten = win(initial);
    expect(answerTiandao(beaten, prev.token, 'give').patch).toBeNull();
    const renewed = reply(beaten);
    const next = { ...resetMortalLife(renewed, fresh(), null, 0), realmIndex: 4, pendingDestinyChoices: [] };
    expect(pendingTiandao(carry(next))).toBeNull();
    expect(pendingTiandao(carry(win(next)))?.title).toBe('北岸');
  });

  it('塔峰、自动通关、旁层亲斩不是胜证；亲斩后继续登塔仍记得来路', () => {
    const s = carry(reply(load(king)));
    const inflated = { ...s, towerPeakWave: 100, bestTowerWave: 100, lifeManualTowerWave: 100,
      towerInk: { ...s.towerInk, conquered: [5] }, towerManualFirstClears: [10] };
    expect(pendingTiandao(inflated)).toBeNull();
    expect(pendingTiandao({ ...inflated, lives: { ...livesOf(s), kingFloor: 5 } })).toBeNull();
    const defeated = { ...s, towerManualFirstClears: [5, 10], lives: { ...livesOf(s), kingFloor: 10 } };
    expect(shouldLightTiandao(carry(defeated))).toBe(true);
    expect(tiandaoShelf(defeated)[0].status).toBe('ready');
  });

  it('再约旧塔只认本回的具名实胜；上一战恰为同层时如实说明来世再约', () => {
    const before = { ...fresh(), towerManualFirstClears: [5, 10], lives: { ...livesOf(fresh()), kingFloor: 10 } };
    const pact = carry(reply(load(king, before)));
    expect(pendingTiandao(pact)).toBeNull();
    const five = { ...pact, lives: { ...pact.lives!, kingFloor: 5 } };
    expect(pendingTiandao(carry(five))?.title).toBe('北岸');
    const initial = load(king, { ...before, lives: five.lives });
    expect(pendingTiandao(initial)!.choices[0].hint).toContain('来世');
    const same = reply(initial);
    expect(pendingTiandao(same)).toBeNull();
    const next = { ...resetMortalLife(same, fresh(), null, 0), pendingDestinyChoices: [] };
    expect(pendingTiandao(carry(next))).toBeNull();
    expect(pendingTiandao(carry({ ...next, lives: { ...livesOf(next), kingFloor: 5 } }))?.title).toBe('北岸');
  });
});

describe('一席之缘 · 只认玩家真实经历', () => {
  function ferry() {
    let s: GameState = { ...fresh(), realmIndex: 6, spiritStones: 1e7, lifeDoctrine: 'alchemy',
      herbs: { green_spirit_grass: 60, crimson_ginseng: 10 }, unlockedSystems: ['market'] };
    const now = 3600_000;
    const session = marketSession(s, now);
    for (const kind of ['open', 'inspect', 'pressure'] as const) {
      const next = resolveGhost(s, { kind, index: 3, session }, now);
      expect(next, kind).not.toBeNull();
      s = { ...s, ...next };
    }
    const trade = resolveGathering(s, { merchantId: 'herbalist', offerId: 'warmth', session }, now);
    expect(trade).not.toBeNull();
    return { ...s, ...trade };
  }

  it('鬼市真实威压、雅集实赠，自选邀约在失去条件后不得回签', () => {
    const s = ferry();
    const p = play();
    p.scenes[0].when = { ghostGrudge: true, ghostInspected: true, doctrine: 'alchemy' };
    p.scenes[0].choices[0].when = { gatheringFavor: { merchant: 'herbalist', min: 2 } };
    expect(pendingTiandao(load(p))).toBeNull();
    const entered = carry(load(p, s));
    const first = pendingTiandao(entered)!;
    expect(first.choices[0].blocked).toBeUndefined();
    const lost = { ...entered, bazaar: { ...entered.bazaar, gathering: undefined } };
    expect(pendingTiandao(lost)!.choices[0].blocked).toContain('陆青禾');
    expect(answerTiandao(lost, first.token, 'give').patch).toBeNull();
    expect(tiandaoShelf(reply(lost, 'leave'))[0].status).toBe('finished');
    expect(tiandaoShelf(reply(entered))[0].next).toBe('北岸');
    expect(pendingTiandao({ ...entered, lifeDoctrine: 'star' })).toBeNull();
    const named = play();
    const foe = s.bazaar.ghost!.grudges.at(-1)!.foe;
    named.scenes[0].when = { ghostGrudge: foe === '白鹭庵主' ? '横刀客' : '白鹭庵主' };
    expect(pendingTiandao(load(named, s))).toBeNull();
    const draft = exportTiandao(entered);
    expect(draft.world).toMatchObject({
      ghostGrudge: true, ghostGrudges: [foe], ghostInspected: true, gatheringFavor: { herbalist: 2 },
      doctrineId: 'alchemy',
    });
    expect(draft.market.encounters[0]).toMatchObject({ method: 'pressure' });
  });

  it('千年只看珍株年轮，不拿纪年或灵药库存代替；题名不以解锁丹方冒充，旧世托付也可寻', () => {
    const p = play();
    p.scenes[0].when = { hasSignatureRecipe: true, hasHeirloomHerb: true, heirloomYears: 1000 };
    const s = fresh();
    s.herbs.green_spirit_grass = 10000;
    s.caveGrid[0][0] = { row: 0, col: 0, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', progressSec: 120, plantedAt: 681234567,
        keptSec: GARDEN_YEAR_SEC * 1000 - .1 } };
    s.alchemy.mastered = { qi_gathering_pill: 'gentle' };
    expect(tiandaoShelf(load(p, s))[0].reason).toContain('题名');
    s.alchemy.signatures = { qi_gathering_pill: { name: '江风清', note: 'clear' } };
    expect(tiandaoShelf(load(p, s))[0].reason).toContain('千年');
    s.caveGrid[0][0].farm!.keptSec = GARDEN_YEAR_SEC * 1000;
    expect(pendingTiandao(load(p, s))?.title).toBe('分茶');
    const original = load(p, s);
    original.sect.name = '渡中私名';
    original.lives = { ...livesOf(original), plan: { cave: true } };
    const next = { ...resetMortalLife(original, fresh(), null, 0), pendingDestinyChoices: [] };
    expect(pendingTiandao(carry(next))?.title).toBe('分茶');
    expect(exportTiandao(next).world.heirloomYears).toBe(1000);
  });

  it('叙事底稿按事实重建，私题、旧札、买卖原文、时戳与种子不出阁', () => {
    const s = ferry();
    const ghost = s.bazaar.ghost!;
    const receipt = ghost.deals[3].receipt!;
    receipt.name = '秘题甲';
    receipt.dialogue = '秘题乙';
    receipt.poem = '秘题丙';
    ghost.grudges[0].text = '秘题丁';
    ghost.grudges[0].item = '秘题戊';
    s.bazaar.gathering!.exchanged.herbalist = '秘题己';
    s.alchemy.mastered = { qi_gathering_pill: 'gentle' };
    s.alchemy.signatures = { qi_gathering_pill: { note: 'warm', name: '秘题庚' } };
    s.caveCare = { autoGather: true, decor: ['pine', 'tea'], gentleSealUsed: false };
    s.caveGrid[0][0] = { row: 0, col: 0, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', progressSec: 1, plantedAt: 681234567, keptSec: GARDEN_YEAR_SEC * 1000 } };
    s.towerInk = { ...s.towerInk, form: 'star', stance: 'B' };
    const written = reply(load(play([{ kind: 'record', text: '秘题辛' }]), s));
    const before = serializeSave(written, 1000);
    const draft = exportTiandao(written);
    expect(draft).toMatchObject({
      version: 2, recipes: [{ alias: '方1', note: 'warm' }], formation: { form: '星轨', stance: '乙' },
      garden: { herbs: [{ name: '青灵草', years: 1000, tier: '千年' }], decor: ['松石泉景', '丹香茶案'] },
      stories: [{ arc: 'water', status: 'ready' }],
    });
    expect(JSON.stringify(draft)).not.toMatch(/秘题|681234567|spiritStones|plantedAt|lastSavedAt|exchanged|"seed":|dialogue|reincarnationCount|signature[s]?"|浅滩|来时有人添柴/);
    expect(serializeSave(written, 1000)).toBe(before);
  });
});

describe('合卷后重读', () => {
  it('只复用不可变读影；同一份对象被改字、改数量或改世次后立即失效，回信仍重验真卷', () => {
    const s = load(play([{ kind: 'stones', count: 6 }]));
    const letter = pendingTiandao(s)!;
    expect(letter.choices[0]).toMatchObject({ spoken: '留给下一位。', attached: '随信附灵石6枚。' });
    const volume = s.tiandao!.volumes[0];
    expect(tiandaoShelf(s)[0].title).toBe('汀上人家');
    const original = volume.pack.title;
    expect(Object.isFrozen(volume.pack)).toBe(false);
    volume.pack.title = '另起卷名';
    expect(pendingTiandao(s)).toBeNull();
    expect(answerTiandao(s, letter.token, 'give').patch).toBeNull();
    volume.pack.title = original;
    expect(pendingTiandao(s)?.token).toBe(letter.token);
    const chosen = reply(s);
    expect(pendingTiandao(chosen)!.title).toBe('北岸');
    expect(pendingTiandao({ ...chosen, reincarnationCount: 2 })).toBeNull();
    volume.pack.scenes[0].choices[0].effects = [{ kind: 'stones', count: 60 }];
    expect(tiandaoShelf(s)).toEqual([]);
    expect(answerTiandao(s, letter.token, 'give').patch).toBeNull();
  });

  it('卷架订阅只分未留、留养、百年和千年，不随每次生长重排', () => {
    const s = fresh();
    expect(herbGate(s)).toBe(-1);
    for (const [year, threshold] of [[0, 0], [99.999, 0], [100, 100], [999, 100], [1000, 1000], [8000, 1000]]) {
      s.caveGrid[0][0] = { row: 0, col: 0, buildingId: 'herb_plot',
        farm: { herbId: 'green_spirit_grass', progressSec: 0, plantedAt: 1, keptSec: year * GARDEN_YEAR_SEC } };
      expect(herbGate(s)).toBe(threshold);
    }
  });

  it('本幕主修相悖、无旁路的约战与合流后重复伏笔都须在整卷预检时拒绝', () => {
    const p = play();
    const a = p.scenes[0];
    a.when = { doctrine: 'sword' };
    a.choices[0].when = { doctrine: 'alchemy' };
    expect(() => parseTiandao(raw(p))).toThrow('choices[0].when.doctrine');
    delete a.choices[0].when;
    a.choices[0].effects = [{ kind: 'challenge', target: 'arena', id: 'lu_qingsong' }];
    a.choices[1].when = { ghostGrudge: true };
    expect(() => parseTiandao(raw(p))).toThrow('choices');
    delete a.choices[1].when;
    a.choices[1].next = 'bank';
    a.choices[0].effects = [{ kind: 'seed', key: 'bell', text: '一口钟。' }];
    p.scenes[1].choices[0].effects = [{ kind: 'seed', key: 'bell', text: '又一口钟。' }];
    expect(() => parseTiandao(raw(p))).toThrow('effects[0].key');
    p.scenes[1].choices[0].effects = [];
    p.scenes[1].when = { seed: 'bell' };
    expect(() => parseTiandao(raw(p))).toThrow('when.seed');
  });
});

describe('见闻而非透视', () => {
  it('辨过的摊位知摊主与表名，没买下前不泄真身、报价、成色与种子', () => {
    const s = fresh();
    s.unlockedSystems = ['market'];
    const now = 3600_000;
    const session = marketSession(s, now);
    const open = { ...s, ...resolveGhost(s, { kind: 'open', session }, now) };
    expect(exportTiandao(open).market.encounters).toEqual([]);
    const seen = { ...open, ...resolveGhost(open, { kind: 'inspect', index: 0, session }, now) };
    const inspected = JSON.parse(JSON.stringify(exportTiandao(seen).market.encounters));
    expect(inspected).toEqual([{ inspected: true, seller: expect.any(String), mask: expect.any(String) }]);
  });

  it('即使把越权后果连同手改校验印写入内存，也不给旧卷作答、预览覆盖或导出正文', () => {
    const s = load();
    const letter = pendingTiandao(s)!;
    const original = s.tiandao!.volumes[0];
    original.pack.scenes[0].choices[0].effects = [{ kind: 'stones', count: 999 }];
    original.seal = foldedPaper(original);
    expect(pendingTiandao(s)).toBeNull();
    expect(answerTiandao(s, letter.token, 'give').patch).toBeNull();
    expect(installTiandao(s, raw(play([], 'extra'))).patch).toBeNull();
    expect(exportTiandao(s).stories).toEqual([]);
    expect(s.tiandao!.volumes).toHaveLength(1);
  });

  it('合流允许绕行，但接下约战的人必须亲胜；分幕同一答语名不致串路', () => {
    const p = play([{ kind: 'challenge', target: 'tower', floor: 5 }]);
    p.scenes[0].choices[1].next = 'bank';
    p.scenes[1].choices[0].id = 'give';
    const origin = load(p);
    const pact = reply(origin);
    const free = reply(origin, 'leave');
    expect(pendingTiandao(pact)).toBeNull();
    expect(pendingTiandao(free)?.title).toBe('北岸');
    const used = pendingTiandao(free)!;
    expect(answerTiandao(pact, used.token, 'give').patch).toBeNull();
    const won = { ...pact, towerManualFirstClears: [5] };
    expect(answerTiandao(won, used.token, 'give').patch).toBeNull();
    expect(tiandaoShelf(reply(won))[0].status).toBe('finished');
  });
});
