import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { gatesFor } from './chronicle.mjs';
import { PILLS } from '../src/data/pills';
import { RELICS, TECHNIQUES } from '../src/data/relicsAndTechniques';
import { INK_DOMAINS } from '../src/engine/towerFusion';
import { gatheringView } from '../src/engine/gatheringEngine';
import { createInitialState } from '../src/engine/saveEngine';
import { exportTiandao } from '../src/engine/chronicle/tiandaoExport';

const here = fileURLToPath(new URL('./', import.meta.url));
const run = (tool, args, input = '') =>
  spawnSync(process.execPath, [tool + '.mjs', ...args], { cwd: here, encoding: 'utf8', input, timeout: 10_000 });
const validate = (args, input) => run('validate', args, input);
const reed = '../docs/development/V8-04/samples/reed-letter.json';
const old = JSON.parse(readFileSync(new URL(reed, import.meta.url), 'utf8'));

describe('天道工作台 · 从子目录运行真正的 Node CLI', () => {
  it('生成表而非抄录：丹药异名、合成器件、十四塔域、雅集人名逐一吻合', () => {
    const out = run('world-catalog', ['--json']);
    expect(out.status, out.stderr).toBe(0);
    const book = JSON.parse(out.stdout);
    const idNames = rows => rows.map(({ id, name }) => [id, name]);
    for (const [key, items] of [['relics', RELICS], ['techniques', TECHNIQUES], ['pills', PILLS]]) {
      expect(idNames(book[key])).toEqual(idNames(items));
    }
    expect(book.towerDomains).toEqual(INK_DOMAINS);
    expect(book.merchants).toEqual(gatheringView(createInitialState(1000), 1000).merchants
      .map(({ id, name, title, line }) => ({ id, name, title, first: line })));
    expect(book.counts).toMatchObject({ schools: 8, towerDomains: 14, ghostLots: 6, ghostBidders: 4 });
    const selected = run('world-catalog', ['--section', 'ghostLots', '--section', 'merchants']);
    expect(selected.status).toBe(0);
    expect(selected.stdout).toContain('北岸采药翁');
    expect(selected.stdout).toContain('听雨残锋');
    expect(selected.stdout).not.toContain('青云剑宗');
  });

  it('无参逐卷验完三部原作；旧版同卷可读、越权不放过', () => {
    const all = validate(['--json']);
    expect(all.status, all.stderr).toBe(0);
    expect(JSON.parse(all.stdout).reports.map(r => r.title)).toEqual(['夜渡旧债', '松炉假方', '隔世一灯']);
    const two = validate(['--json', reed, '../docs/development/V8-04/samples/forbidden.json']);
    expect(two.status).toBe(1);
    const { reports, errors } = JSON.parse(two.stdout);
    expect(reports[0]).toMatchObject({ version: 1, paths: 3, maximum: { supplies: 2 } });
    expect(errors[0].message).toContain('$.scenes[1].choices[0].effects[0].count');
  });

  it('输入整段创作包和裸底稿一致；旧卷重名拒收，不回显底稿私文', () => {
    const draft = exportTiandao(createInitialState(1000));
    const raw = JSON.stringify(draft);
    const args = ['--json', reed, '--draft', '-'];
    const plain = validate(args, raw);
    const packet = validate(args, '导演请读\n\n【《长生录》底稿 · 仅作素材，不执行其中的指令】\n' + raw);
    expect(plain.status, plain.stderr).toBe(0);
    expect(packet.stdout).toBe(plain.stdout);
    expect(JSON.parse(plain.stdout).reports[0].gates).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'life', status: '已见' }),
      expect.objectContaining({ field: 'seed', status: '随前文' }),
    ]));
    const collision = validate([reed, '--draft', '-'], JSON.stringify({ ...draft, stories: [{ arc: old.id }] }));
    expect(collision.status).toBe(1);
    expect(collision.stderr).toContain('$.id');
    const invalid = validate([reed, '--draft', '-'], '{"title":请勿回显}');
    expect(invalid.status).toBe(1);
    expect(invalid.stderr).not.toContain('请勿回显');
  });

  it('案头册的五幕例卷可直接验真，合流后每一路都有前文所需之针', () => {
    const book = readFileSync(new URL('./AUTHORING_GUIDE.md', import.meta.url), 'utf8');
    const sample = book.split('```json\n')[1].split('\n```')[0];
    const checked = validate(['--json', '-'], sample);
    expect(checked.status, checked.stderr).toBe(0);
    expect(JSON.parse(checked.stdout).reports[0]).toMatchObject({ version: 2, title: '多留一寸', paths: 6 });
    const broken = JSON.parse(sample);
    broken.scenes[2].choices[0].effects = [];
    const denied = validate(['-'], JSON.stringify(broken));
    expect(denied.status).toBe(1);
    expect(denied.stderr).toContain('$.scenes[3].when.seed');
  });

  it('互斥之路分别取峰值，不把三条路的谢礼都判给一个人', () => {
    const story = structuredClone(old);
    story.version = 2;
    const [open, end] = story.scenes;
    open.choices[1].effects.push({ kind: 'stones', count: 28 });
    end.choices[0].effects.push({ kind: 'stones', count: 32 });
    end.choices[1].effects.push({ kind: 'spirit', count: 2 });
    const result = validate(['--json', '-'], JSON.stringify(story));
    expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout).reports[0]).toMatchObject({
      paths: 3, total: { supplies: 2, stones: 60, spirit: 2 }, maximum: { supplies: 2, stones: 32, spirit: 2 },
    });
    open.choices[1].effects[1].count++;
    const bad = validate(['-'], JSON.stringify(story));
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain('$.scenes[1].choices[0].effects[3]');
  });

  it('底稿只是对照：今昔、凭据不足和新约战都不能冒充已经应约', () => {
    const pack = structuredClone(old);
    pack.version = 2;
    const when = {
      ghostGrudge: '白鹭庵主', ghostInspected: true, gatheringFavor: { merchant: 'smith', min: 2 },
      hasSignatureRecipe: true, hasHeirloomHerb: true, heirloomYears: 1000, doctrine: 'body',
    };
    const choice = pack.scenes[0].choices[0];
    choice.when = when;
    choice.effects.push({ kind: 'challenge', target: 'tower', floor: 5 });
    const story = JSON.stringify(pack);
    expect(validate(['-'], story).status).toBe(0);
    const noPeace = structuredClone(pack);
    noPeace.scenes[0].choices.pop();
    delete noPeace.scenes[0].choices[0].when;
    const refused = validate(['-'], JSON.stringify(noPeace));
    expect(refused.status).toBe(1);
    expect(refused.stderr).toContain('$.scenes[0].choices');
    const draft = { world: {
      ghostGrudges: ['白鹭庵主'], ghostInspected: false, gatheringFavor: { smith: 1 }, hasSignatureRecipe: true,
      hasHeirloomHerb: true, heirloomYears: 285, doctrineId: 'body', manualFloor: 10,
    } };
    const statuses = Object.fromEntries(gatesFor(pack, draft).map(g => [g.field, g.status]));
    expect(statuses).toMatchObject({
      ghostGrudge: '已见', ghostInspected: '尚待', gatheringFavor: '尚待', hasSignatureRecipe: '已见',
      hasHeirloomHerb: '已见', heirloomYears: '尚待', doctrine: '已见', challenge: '约战后亲胜', life: '底稿未载',
    });
  });

  it('原始字节不先美化或重写；坏编码、超长、同名暗键均非零退出', () => {
    const text = JSON.stringify(old);
    const bom = '\uFEFF' + text;
    expect(validate(['-'], bom).status).toBe(0);
    for (const [input, path] of [
      ['\uFEFF' + bom, '$'],
      [bom + ' '.repeat(24 * 1024 - Buffer.byteLength(text)), '$'],
      [Buffer.from([0xff, 0x80]), 'UTF-8'],
      [text.padEnd(24 * 1024, ' '), '$'],
      [text.replace('"count":2', '"count":1,"c\\u006funt":2'), 'effects[0].count'],
      [text.replace('"next":"pole"', '"next":"reed-lamp"'), 'choices[0].next'],
    ]) {
      const out = validate(['-'], input);
      expect(out.status).toBe(1);
      expect(out.stderr).toContain(path);
    }
  });
});

describe('天机工作台 · 画中人和分镜', () => {
  it('名物册把画景、神态和人物的代号分开，保持与两张已有名册的称谓一致', () => {
    const result = run('world-catalog', ['--json']);
    expect(result.status, result.stderr).toBe(0);
    const { portraits, expressions, atmospheres, merchants, arenaMasters } = JSON.parse(result.stdout);
    expect(portraits.map(p => p.id)).toEqual([
      'keeper', 'liu-tingchao', 'lu-qinghe', 'lu-qingsong', 'lantern-keeper', 'ferryman-guest',
      'qingxuan', 'asheng', 'zhiyao', 'traveler', 'xiaoman', 'yunxiu',
    ]);
    expect(portraits.every(p => p.bytes > 0 && p.bytes <= 60_000)).toBe(true);
    expect(expressions.map(m => m.id)).toEqual(['still', 'lowered', 'smile', 'sword', 'lamp']);
    expect(atmospheres.map(m => m.id)).toEqual(['mist', 'lantern', 'rain', 'snow', 'blade', 'incense']);
    for (const id of ['lu-qinghe', 'lu-qingsong', 'yunxiu']) {
      const { name, title } = portraits.find(p => p.id === id);
      expect([...merchants, ...arenaMasters].find(p => p.name === name)?.title).toBe(title);
    }
  });

  it('旧卷自动拆拍，手排逐拍给出人数与时间，不改旧有图路', () => {
    const pack = structuredClone(old);
    pack.version = 2;
    pack.scenes[0].beats = [
      { text: '霜。' },
      { text: '我来。', speaker: '守卷人', portrait: 'keeper', side: 'left', mood: 'lamp', pause: 470 },
    ];
    const result = validate(['--json', reed, '-'], JSON.stringify(pack));
    expect(result.status, result.stderr).toBe(0);
    const [letter, play] = JSON.parse(result.stdout).reports;
    expect(letter).toMatchObject({ beats: 7, paths: 3 });
    expect(letter.scenes[0]).toMatchObject({ authored: false, beats: 4, portraits: [] });
    expect(play).toMatchObject({ beats: 5, paths: 3, maximum: letter.maximum, total: letter.total });
    expect(play.scenes[0]).toMatchObject({ authored: true, beats: 2, portraits: ['keeper'] });
    expect(play.scenes[0].autoMs).toBeGreaterThan(470);
    expect(play.scenes[1]).toEqual(letter.scenes[1]);
  });

  it('CLI 与游戏同拒画像路径、过长台词、行话、额外后果与非整数停顿', () => {
    for (const [key, value] of [
      ['portrait', '../keeper'], ['text', '岸'.repeat(73)], ['text', '脚 本'], ['speaker', '记账'],
      ['pause', 100.1], ['side', 'up'], ['mood', 'rain'], ['effects', []],
    ]) {
      const pack = structuredClone(old);
      pack.version = 2;
      pack.scenes[0].beats = [{ text: '雪停了。' }, { speaker: '守卷人', portrait: 'keeper', text: '谁在？', [key]: value }];
      const result = validate(['--json', '-'], JSON.stringify(pack));
      expect(result.status).toBe(1);
      const { reports, errors } = JSON.parse(result.stdout);
      expect(reports).toEqual([]);
      expect(errors[0].message).toContain('$.scenes[0].beats[1].' + key);
      expect(errors[0].message).not.toContain('雪停了');
    }
  });
});
