#!/usr/bin/env node
import { closeSync, constants, fstatSync, openSync, readSync, readdirSync, realpathSync } from 'node:fs';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { BUILTIN_ARCS } from '../src/data/tiandaoArcs/index.ts';
import { ORIGINALS, PACK_BYTES, REWARD_LIMITS, auditTiandao, parseTiandao } from '../src/engine/chronicle/tiandaoSchema.ts';
import { sceneBeats } from '../src/engine/chronicle/tiandaoBeats.ts';
import { sceneDuration } from '../src/components/chronicle/InkAvgTiming.ts';
import { gatesFor, readChronicle } from './chronicle.mjs';

const usage = 'node tiandao/validate.mjs [卷.json …] [--draft 底稿.json] [--json]\n' +
  '无卷路径时查验三部内置原作；一个文件位可用 - 从标准输入读取。';
const draftLimit = 8 * 1024 * 1024;

function readText(file, limit) {
  const fd = file === '-' ? 0 : openSync(file, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    if (file !== '-' && !fstatSync(fd).isFile()) throw new Error('$：须提供普通文件。');
    const data = Buffer.allocUnsafe(limit + 1);
    let bytes = 0;
    while (bytes < data.length) {
      const n = readSync(fd, data, bytes, data.length - bytes, null);
      if (!n) break;
      bytes += n;
    }
    if (bytes > limit) throw new Error('$：超过 UTF-8 上限 ' + limit + ' 字节。');
    try {
      const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data.subarray(0, bytes));
      return { bytes, text };
    } catch {
      throw new Error('$：不是有效 UTF-8。');
    }
  } finally {
    if (file !== '-') closeSync(fd);
  }
}

const arcDir = fileURLToPath(new URL('../src/data/tiandaoArcs/', import.meta.url));
function originals() {
  const names = readdirSync(arcDir).filter(name => name.endsWith('.json'));
  if (names.length !== 3 || BUILTIN_ARCS.length !== names.length ||
      BUILTIN_ARCS.some(({ id }) => !names.includes(id + '.json') || !ORIGINALS.includes(id))) {
    throw new Error('$：三部内置原作须与阁中名录、保留卷号相符。');
  }
  return BUILTIN_ARCS.map(({ id }) => relative(process.cwd(), arcDir + id + '.json'));
}

function inspect(file, draft) {
  const { text, bytes } = readText(file, PACK_BYTES);
  // Original text, including whitespace, reaches the very same browser parser.
  // No JSON roundtrip here: duplicate keys and decimal spellings matter.
  const pack = parseTiandao(text);
  // macOS exposes the same checkout under /tmp and /private/tmp.
  const actualFile = file === '-' ? undefined : realpathSync(file);
  const original = BUILTIN_ARCS.find(c => actualFile === arcDir + c.id + '.json');
  if (original) {
    if (pack.version !== 2 || pack.id !== original.id) throw new Error('$.id：内置原作与卷签不符。');
    if (pack.title !== original.title) throw new Error('$.title：卷名与封面不符。');
    if (pack.scenes.length !== original.count) throw new Error('$.scenes：幕数与封面不符。');
    if (pack.scenes[0].mood !== original.cover) throw new Error('$.scenes[0].mood：开场与封面不符。');
  } else if (pack.version === 2 && ORIGINALS.includes(pack.id)) {
    throw new Error('$.id：内置原作专用卷号，请另起新号。');
  }
  if (draft?.stories.some(s => s.arc === pack.id)) throw new Error('$.id：底稿已有同号卷，不可重收或覆盖。');
  const scenes = pack.scenes.map((scene, i) => {
    const { id, title, mood, choices } = scene;
    const beats = sceneBeats(scene);
    const portraits = [...new Set(beats.flatMap(b => b.portrait ? [b.portrait] : []))];
    if (original && (!scene.beats || beats.length < 4 || beats.length > 8 || !portraits.length)) {
      throw new Error('$.scenes[' + i + '].beats：山中三卷每幕须手排四至八拍，至少一人入画。');
    }
    return {
      id, title, mood, beats: beats.length, authored: !!scene.beats, portraits, autoMs: sceneDuration(beats),
      choices: choices.map(({ id, label, next, effects }) => ({ id, label, next, effects })),
    };
  });
  return {
    file, id: pack.id, title: pack.title, version: pack.version, bytes,
    beats: scenes.reduce((sum, scene) => sum + scene.beats, 0),
    ...auditTiandao(pack), limits: REWARD_LIMITS, scenes, gates: gatesFor(pack, draft),
  };
}

function effectLabel(e) {
  switch (e.kind) {
    case 'herb': case 'pill': return e.id + ' ×' + e.count;
    case 'stones': return '灵石 ' + e.count;
    case 'spirit': return '神识 ' + e.count;
    case 'record': return '入传';
    case 'titleNote': return '题注';
    case 'bond': return '结为' + e.relation;
    case 'seed': return '伏笔 ' + e.key;
    case 'challenge': return '约战';
  }
}

function describe(r) {
  const lines = [
    '✓ 《' + r.title + '》 ' + r.id + ' · v' + r.version + ' · ' + r.bytes + ' 字节 · ' + JSON.stringify(r.file),
    '逐幕分支图 · ' + r.scenes.length + ' 幕 / ' + r.beats + ' 拍 / ' + r.paths + ' 条图上完整路径',
  ];
  for (const [i, scene] of r.scenes.entries()) {
    lines.push((i + 1) + '. ' + scene.title + ' [' + scene.id + ']' + (scene.mood ? ' · ' + scene.mood : ''));
    lines.push('   ' + (scene.authored ? '手排' : '自动拆句') + ' ' + scene.beats + ' 拍 · 自动至抉择约 ' +
      (scene.autoMs / 1000).toFixed(1) + ' 秒' + (scene.portraits.length ? ' · ' + scene.portraits.join('、') : ''));
    for (const c of scene.choices) {
      const effects = c.effects.map(effectLabel).join('，');
      lines.push('   ' + c.label + ' [' + c.id + '] → ' + (c.next ?? '篇终') + (effects ? '（' + effects + '）' : ''));
    }
  }
  lines.push('触发门槛 · 同处须同时满足' + (r.gates.length ? '' : '：无'));
  for (const g of r.gates) lines.push('   ' + g.at + ' · ' + g.field + '：' + g.label + (g.status ? ' [' + g.status + ']' : ''));
  lines.push('全路径最大奖励 · 各项独立取峰值，不保证同路可得；全卷含互斥支线');
  for (const [key, name] of Object.entries({ supplies: '草丹折株（丹一折三）', stones: '灵石', spirit: '神识' })) {
    lines.push('   ' + name + '：单路最高 ' + r.maximum[key] + '；全卷 ' + r.total[key] + ' / ' + r.limits[key]);
  }
  return lines.join('\n');
}

function message(error) {
  return String(error.message).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '');
}

function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    draft: { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
  } });
  if (values.help) { console.log(usage); return; }
  const reports = [], errors = [];
  const builtin = !positionals.length;
  let source = values.draft ?? 'src/data/tiandaoArcs/';
  try {
    if ([values.draft, ...positionals].filter(f => f === '-').length > 1) throw new Error('只能有一处使用标准输入。');
    const draft = values.draft === undefined ? undefined : readChronicle(readText(values.draft, draftLimit).text);
    source = 'src/data/tiandaoArcs/';
    for (const file of builtin ? originals() : positionals) {
      try { reports.push(inspect(file, draft)); }
      catch (error) { errors.push({ file, message: message(error) }); }
    }
  } catch (error) {
    errors.push({ file: source, message: message(error) });
  }
  if (values.json) console.log(JSON.stringify({ reports, errors }, null, 2));
  else {
    for (const r of reports) console.log(describe(r) + '\n');
    if (values.draft && reports.length) console.log('底稿仅供对照，不代判未来抉择、收礼资格或胜负。');
    for (const e of errors) console.error('拒收 ' + JSON.stringify(e.file) + ' · ' + e.message);
    if (reports.length) console.log('通过 ' + reports.length + ' 卷，拒收 ' + errors.length + ' 卷。');
  }
  if (errors.length) process.exitCode = 1;
}

try { main(); } catch (error) {
  console.error(message(error) + '\n' + usage);
  process.exitCode = 1;
}
