import { describe, expect, it } from 'vitest';
import reed from '../../../docs/development/V8-04/samples/reed-letter.json';
import forbidden from '../../../docs/development/V8-04/samples/forbidden.json';
import type { GameState } from '../../types/game';
import { resetMortalLife } from '../prestigeEngine';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { elapseLives, livesOf, YEAR_SEC } from './livesClock';
import type { Persona } from './livesTypes';
import {
  answerTiandao, exportTiandao, installTiandao, parseTiandao, pendingTiandao,
  tiandaoEntries, tiandaoFriends, tiandaoShelf,
} from './tiandaoProtocol';
import { PACK_BYTES, readTiandao, shouldLightTiandao } from './tiandaoRead';

const fresh = () => createInitialState(1000);
const raw = JSON.stringify(reed);
const sample = () => parseTiandao(raw);
const restore = (s: GameState) => {
  const reloaded = parseSave(serializeSave(s, 1000), 1000);
  expect(reloaded).not.toBeNull();
  return reloaded!;
};
function receive(s = fresh(), pack = sample()): GameState {
  const result = installTiandao(s, JSON.stringify(pack));
  expect(result).toMatchObject({ ok: true });
  return { ...s, ...result.patch };
}
function choose(s: GameState, id: string) {
  const letter = pendingTiandao(s);
  expect(letter).not.toBeNull();
  const result = answerTiandao(s, letter!.token, id);
  expect(result).toMatchObject({ ok: true });
  return { ...s, ...result.patch };
}
function taught(persona: Persona): GameState {
  const s = fresh();
  return { ...s, realmIndex: 6, lives: { ...livesOf(s), students: [{
    id: '1:' + persona, life: 1, persona, name: { qingxuan: '清玄', asheng: '阿生', zhiyao: '芷药' }[persona],
    admitted: 1, technique: 'tech_qingyun_sword', taught: 1,
  }] } };
}

describe('天机 · 来信不是改写天下的权柄', () => {
  it('实读随附客卷；两幕中途可合卷，交付一次；重复、过时、错投皆不改原件', () => {
    const before = fresh();
    expect(readTiandao(undefined)).toBeUndefined();
    expect(shouldLightTiandao(before)).toBe(false);
    const s = receive(before);
    expect(before.tiandao).toBeUndefined();
    expect(s.herbs).toBe(before.herbs);
    expect(shouldLightTiandao(s)).toBe(true);
    expect(tiandaoShelf(s)[0]).toMatchObject({ status: 'ready', title: '鹭渡来书' });
    const lamp = pendingTiandao(s)!;
    expect(lamp).toMatchObject({ title: '浅滩一盏灯', from: '客札·渡娘' });
    expect(answerTiandao(s, lamp.token, 'tea').patch).toBeNull();
    const middle = restore(choose(s, 'keep'));
    const next = pendingTiandao(middle)!;
    expect(next.title).toBe('竹篙上的水痕');
    expect(next.choices[0].hint).toBe('改日上山来，我煮茶。　随信附青灵草两株。');
    expect(next.choices[1].hint).not.toContain('随信附');
    expect(tiandaoEntries(middle)).toHaveLength(1);
    expect(answerTiandao(middle, lamp.token, 'keep').patch).toBeNull();
    const end = restore(choose(middle, 'tea'));
    expect(end.herbs.green_spirit_grass).toBe((before.herbs.green_spirit_grass ?? 0) + 2);
    expect(middle.herbs.green_spirit_grass).toBe(before.herbs.green_spirit_grass);
    expect(tiandaoFriends(end)).toEqual([{ name: '客札·渡娘', relation: '茶友', life: 1, year: 1 }]);
    expect(tiandaoEntries(end).filter(r => r.title === '客卷·竹篙上的水痕')).toEqual([{
      life: 1, year: 1, title: '客卷·竹篙上的水痕', text: '渡娘后来上山，带了半瓮江心的水。\n与渡娘结为茶友。',
    }]);
    expect(tiandaoShelf(end)[0].status).toBe('finished');
    expect(pendingTiandao(end)).toBeNull();
    expect(shouldLightTiandao(end)).toBe(false);
    const prior = serializeSave(end, 1000);
    expect(answerTiandao(end, next.token, 'tea').patch).toBeNull();
    expect(installTiandao(end, raw).patch).toBeNull();
    expect(serializeSave(end, 1000)).toBe(prior);
    const other = restore(choose(s, 'dark'));
    expect(pendingTiandao(other)).toBeNull();
    expect(tiandaoFriends(other)).toHaveLength(0);
    expect(other.herbs).toEqual(before.herbs);
    expect(tiandaoEntries(other)).toHaveLength(1);
  });

  it('同一只信匣收三种本地亲传来信，答复走本人选择，不占客卷名额', () => {
    for (const persona of ['qingxuan', 'asheng', 'zhiyao'] as const) {
      const s = taught(persona);
      const letter = pendingTiandao(s, '1:' + persona)!;
      expect(letter.studentId).toBe('1:' + persona);
      expect(letter.choices.map(c => c.id)).toEqual(['free', 'stay', 'wait']);
      const next = restore(choose(s, 'wait'));
      expect(next.lives?.students[0].choice).toBe('wait');
      expect(next.tiandao).toBeUndefined();
      expect(pendingTiandao(next, letter.studentId)).toBeNull();
      expect(answerTiandao(next, letter.token, 'free').patch).toBeNull();
    }
  });

  it('值夜随实际所授改笔：弟子入山已久，不等于已练此诀三十年', () => {
    const s = taught('qingxuan');
    const pupil = s.lives!.students[0];
    const first = pendingTiandao(s)!;
    expect(first.body).toContain('练青云御剑诀，末一式慢了半拍。');
    expect(first.body).toContain('两块木牌');
    expect(first.body).not.toContain('三十年');
    const years = { ...s, lives: elapseLives(s, 30 * YEAR_SEC) };
    expect(pendingTiandao(restore(years))!.body).toContain('跟您练了三十年青云御剑诀');
    pupil.taught = 2;
    expect(pendingTiandao(years)!.body).not.toContain('三十年');
    pupil.recipe = { name: '听雨消寒', id: 'qi_gathering_pill', note: 'clear', year: 30 };
    expect(pendingTiandao(restore(years))!.body).toContain('《听雨消寒》我背熟了');
    delete pupil.recipe;
    pupil.gift = { id: 'relic_cloud_sword', name: '折云霜锋', year: 30, stars: 1, spirit: 0,
      refinement: 0, forge: 0, uid: '1:qingxuan:relic_cloud_sword' };
    expect(pendingTiandao(restore(years))!.body).toContain('裹折云霜锋的旧布');
  });

  it('同名客札不能冒认亲传，不能借用本地分支名代替师父答复', () => {
    const pack = sample();
    pack.id = 'counsel-qingxuan';
    const scene = pack.scenes[0];
    scene.from = '清玄';
    scene.id = 'crossing';
    scene.choices[0].id = 'free';
    const s = receive(taught('qingxuan'), pack);
    const visitor = pendingTiandao(s)!;
    const actual = pendingTiandao(s, '1:qingxuan')!;
    expect(visitor.from).toBe('客札·清玄');
    expect(actual.from).toBe('清玄');
    expect(visitor.token).not.toBe(actual.token);
    const next = choose(s, 'free');
    expect(next.lives).toBe(s.lives);
    expect(answerTiandao(next, actual.token, 'stay').patch?.lives?.students[0].choice).toBe('stay');
  });

  it('当世实绩、徒弟、前幕伏笔及来世年月共同调度；兵解后原先的信不代选', () => {
    const pack = sample();
    pack.scenes[0].when = { life: 1, realm: 6, tower: 30, student: 'qingxuan', victory: 'lu_qingsong' };
    pack.scenes[1].when = { seed: 'lamp', afterLives: 1, afterYears: 63 };
    const s = receive({ ...taught('qingxuan'), towerPeakWave: 30 }, pack);
    expect(shouldLightTiandao(s)).toBe(false);
    const ready: GameState = { ...s, lifeDefeatedMasters: ['lu_qingsong'] };
    expect(shouldLightTiandao(ready)).toBe(true);
    for (const missing of [{ towerPeakWave: 29 }, { realmIndex: 5 }, { lives: undefined }]) {
      expect(shouldLightTiandao({ ...ready, ...missing })).toBe(false);
    }
    const old = pendingTiandao(ready)!;
    const one = choose(ready, 'keep');
    expect(tiandaoShelf(one)[0].status).toBe('waiting');
    const two = restore(resetMortalLife(one, fresh(), null, 0));
    expect(two.tiandao).toEqual(one.tiandao);
    expect(shouldLightTiandao(two)).toBe(false);
    const chosen: GameState = { ...two, pendingDestinyChoices: [] };
    expect(shouldLightTiandao(chosen)).toBe(false);
    const later = restore({ ...chosen, lives: elapseLives(chosen, 2 * YEAR_SEC) });
    expect(pendingTiandao(later)?.title).toBe('竹篙上的水痕');
    expect(answerTiandao(later, old.token, 'keep').patch).toBeNull();
    const after = restore(choose(later, 'tea'));
    expect(after.tiandao?.volumes[0].path).toEqual([{ id: 'keep', life: 1, year: 1 }, { id: 'tea', life: 2, year: 64 }]);
  });

  it('坏卷、越权项、坏引用、越限、重名、循环及漏过伏笔的合流一律全卷拒收', () => {
    const s = choose(receive(), 'keep');
    const before = serializeSave(s, 1000);
    const candidate = raw.replace('reed-ferry', 'other');
    const bad = [
      '{', 'null', '{}', '[]', JSON.stringify(forbidden), ' '.repeat(PACK_BYTES) + candidate,
      candidate.replace('"version":1', '"version":1,"vers\\u0069on":1'),
      candidate.replace('"count":2', '"count":1.0000000000000001'),
      candidate.replace('"version":1', '"version":1,"__proto__":{}'),
      candidate.replace('{"id":"tea"', '{"id":"tea","patch":{}'),
      candidate.replace('渡娘', '<b>许愿</b>'), candidate.replace('渡娘', '渡\u202e娘'),
      candidate.replace('渡娘', 'https://'), candidate.replace('留灯', '留'.repeat(13)),
      candidate.replace('other', 'local-reserved'), candidate.replace('other', 'constructor'),
      candidate.replace('"life":1', '"life":0'), candidate.replace('"life":1', '"always":true'),
      candidate.replace('"life":1', '"afterYears":1'), candidate.replace('green_spirit_grass', 'chaos_tea'),
      candidate.replace('"kind":"herb"', '"kind":"daoFruits"'), candidate.replace('"count":2', '"count":-1'),
      candidate.replace('"count":2', '"count":"2"'), candidate.replace('"count":2', '"count":1e300'),
      candidate.replace('茶友', '掌门'), candidate.replace('"next":"pole"', '"next":"none"'),
      candidate.replace('"next":"pole"', '"next":"reed-lamp"'), candidate.replace(',"next":"pole"', ''),
      candidate.replace('"id":"dark"', '"id":"dark","next":"pole"'), candidate.replace('"id":"dark"', '"id":"keep"'),
      candidate.replace('"id":"pole"', '"id":"reed-lamp"'), candidate.replace('收灯', '留灯'),
      candidate.replace('"seed":"lamp"', '"seed":"missing"'),
    ];
    for (const text of bad) {
      expect(installTiandao(s, text), text.slice(0, 180)).toMatchObject({ ok: false, patch: null });
      expect(serializeSave(s, 1000)).toBe(before);
    }
  });

  it('丹药受境界与试炼约束；末项被拒，先前的药草也不发', () => {
    const pack = sample();
    const effects = pack.scenes[1].choices[0].effects;
    effects.push({ kind: 'pill', id: 'qi_gathering_pill', count: 1 });
    const s = choose(receive(fresh(), pack), 'keep');
    const token = pendingTiandao(s)!.token;
    expect(pendingTiandao(s)!.choices[0].hint).toContain('青灵草两株、聚气丹一枚。此身尚不能收丹。');
    expect(answerTiandao(s, token, 'tea').patch).toBeNull();
    const ready = { ...s, realmIndex: 4 };
    const trial = { ...ready, trials: { ...s.trials, activeId: 'no_pills' } };
    expect(answerTiandao(trial, token, 'tea').patch).toBeNull();
    expect(answerTiandao({ ...ready, pills: { qi_gathering_pill: Number.MAX_SAFE_INTEGER } }, token, 'tea').patch).toBeNull();
    expect(s.herbs).toEqual(fresh().herbs);
    const next = restore(choose(ready, 'tea'));
    expect(next.pills.qi_gathering_pill).toBe(1);
    expect(next.herbs.green_spirit_grass).toBe((fresh().herbs.green_spirit_grass ?? 0) + 2);
    pack.scenes[1].choices[1].effects = [{ kind: 'herb', id: 'corrosive_vine', count: 2 }];
    expect(installTiandao(fresh(), JSON.stringify(pack)).patch).toBeNull();
  });

  it('只可收丹的客札在禁丹时不亮灯、不遮旧信；同名同年的两篇确有其事仍各自保留', () => {
    const pack = sample();
    pack.id = 'gift';
    pack.scenes = [pack.scenes[1]];
    const only = pack.scenes[0];
    delete only.when;
    only.choices = [only.choices[0]];
    only.choices[0].effects = [{ kind: 'pill', id: 'qi_gathering_pill', count: 1 },
      { kind: 'record', text: '竹篙上的刻痕，少了一道。' }];
    expect(shouldLightTiandao(receive(fresh(), pack))).toBe(false);
    const s = receive(choose(receive(), 'keep'), pack);
    expect(tiandaoShelf(s).map(v => v.status)).toEqual(['waiting', 'ready']);
    expect(pendingTiandao(s)?.token).toContain('reed-ferry');
    const fit = { ...s, realmIndex: 4 };
    const trial = { ...fit, trials: { ...fit.trials, activeId: 'no_pills' } };
    expect(pendingTiandao(trial)?.token).toContain('reed-ferry');
    expect(pendingTiandao(fit)?.token).toContain('guest:gift:');
    const next = restore(choose(choose(fit, 'tea'), 'tea'));
    const same = tiandaoEntries(next).filter(e => e.title === '客卷·竹篙上的水痕');
    expect(same).toHaveLength(2);
    expect(new Set(same.map(e => e.text)).size).toBe(2);
  });

  it('数量、深度与容量都有限；手改后续幕、沉没分支、未来年月与重复卷号不能混入旧档', () => {
    const s = choose(receive(), 'dark');
    const v = s.tiandao!.volumes[0];
    const extra = { id: 'tea', life: 1, year: 1 };
    const altered = [null, {}, { volumes: [v, v] }, { volumes: [{ ...v, path: [...v.path, extra] }] },
      { volumes: [{ ...v, path: [{ ...extra, id: 'keep', life: 2 }] }] },
      { volumes: [{ ...v, path: [{ ...extra, id: 'keep', year: 2 }] }] },
      { volumes: [{ ...v, pack: forbidden }] }, { volumes: [{ ...v, path: [extra] }] },
      { volumes: [{ ...v, cursor: 'pole' }] }];
    for (const tiandao of altered) expect(parseSave(JSON.stringify({ ...s, tiandao }), 1000)).toBeNull();
    let full = fresh();
    for (let n = 0; n < 8; n++) full = receive(full, { ...sample(), id: 'letter-' + n });
    expect(installTiandao(restore(full), raw).patch).toBeNull();
    const oversized = sample();
    oversized.scenes = Array(13).fill(oversized.scenes[0]);
    expect(installTiandao(fresh(), JSON.stringify(oversized)).ok).toBe(false);
    expect(installTiandao(fresh(), '['.repeat(15) + raw + ']'.repeat(15)).ok).toBe(false);
  });

  it('八卷十二幕三岔装满，九十六次选择、过时重投与整档重读均不漏幕不增记', () => {
    const pack = sample();
    pack.scenes = Array.from({ length: 12 }, (_, i) => ({
      id: 's' + i, title: '漱石', from: '雨僧', body: '潮退后，一道浅痕。'.repeat(27),
      choices: ['a', 'b', 'c'].map((id, n) => ({
        id, label: '援手折'[n], hint: '阶凉，何不添衣？'.repeat(4),
        effects: [{ kind: 'record' as const, text: '踏过门槛。'.repeat(15) }],
        next: i === 11 ? undefined : 's' + (i + 1),
      })),
    }));
    let s = fresh();
    for (let i = 0; i < 8; ++i) s = receive(s, { ...pack, id: 'ferry-' + i });
    for (let n = 0; n < 96; ++n) {
      const old = pendingTiandao(s)!;
      s = restore(choose(s, 'b'));
      expect(answerTiandao(s, old.token, 'b').patch).toBeNull();
    }
    expect(pendingTiandao(s)).toBeNull();
    expect(tiandaoEntries(s)).toHaveLength(96);
    expect(tiandaoFriends(s)).toHaveLength(0);
    expect(tiandaoShelf(s).filter(v => v.status === 'finished')).toHaveLength(8);
    expect(exportTiandao(s).triggered).toHaveLength(96);
  });

  it('底稿能续写而不能还原存档，私题、姓名、正文与时间戳均不出匣', () => {
    const s = choose(choose(receive(taught('qingxuan')), 'keep'), 'tea');
    s.sect.name = '门庭私名';
    s.lives!.students[0].name = '门下私名';
    s.alchemy.mastered = { qi_gathering_pill: 'gentle' };
    s.alchemy.signatures = { qi_gathering_pill: { name: '无关私名', note: 'clear' } };
    const before = serializeSave(s, 1000);
    const draft = exportTiandao(s);
    expect(draft.world).toMatchObject({ life: 1, year: 1, realmIndex: 6 });
    expect(draft.students[0].persona).toBe('qingxuan');
    expect(draft.recipes[0]).toMatchObject({ alias: '方1', note: 'clear' });
    expect(draft.triggered).toEqual(['reed-ferry:reed-lamp', 'reed-ferry:pole']);
    expect(draft.pending).toContain('local:1:qingxuan:crossing');
    expect(draft.friends[0].relation).toBe('茶友');
    expect(JSON.stringify(draft)).not.toMatch(/私名|渡娘|芦苇|lastSavedAt|timestamp|schemaVersion|logs|uid|spiritStones|saveKey|contacts/);
    expect(installTiandao(s, JSON.stringify(draft)).patch).toBeNull();
    expect(serializeSave(s, 1000)).toBe(before);
  });
});
