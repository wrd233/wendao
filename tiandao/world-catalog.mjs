#!/usr/bin/env node
// Node 24. Consult the same generated rows as the game, without booting the game.
import { lstatSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { parseArgs } from 'node:util';
import { EXPRESSIONS, MOODS, PORTRAITS } from '../src/engine/chronicle/tiandaoSchema.ts';
import { EXPRESSION_NAMES, PORTRAIT_NAMES, PORTRAIT_TITLES, SCENE_NAMES } from '../src/engine/chronicle/tiandaoBeats.ts';

import { scrolls } from '../src/data/exploration/scrolls.ts';
import { inscription } from '../src/data/exploration/inscriptions.ts';

const src = new URL('../src/', import.meta.url);
const data = new URL('data/', src);

// Only the trusted data modules below need Vite's extensionless sibling imports.
// The CLI never imports a script or a path supplied by an author.
async function loadData() {
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (context.parentURL?.startsWith(data.href) && /^\.\/\w+$/.test(specifier)) {
        return next(specifier + '.ts', context);
      }
      return next(specifier, context);
    },
  });
  try {
    const modules = [
      'realms', 'heartDemon', 'relicsAndTechniques', 'gearSets', 'refining', 'herbs',
      'pills', 'alchemyDepth', 'schools', 'ghostMarket', 'towerBestiary', 'arena',
      'singularities', 'buildings', 'starCores', 'curios',
    ];
    return Object.assign({}, ...await Promise.all(modules.map(name => import(new URL(name + '.ts', data)))));
  } finally {
    hook.deregister();
  }
}

// Two rosters live inside engines, not src/data. Read only their literal tables:
// single-quoted text without escapes, bare keys and trailing commas. Fail closed
// if a table becomes computed; never evaluate engine source or scrape UI prose.
function roster(file, key) {
  const text = readFileSync(new URL('engine/' + file + '.ts', src), 'utf8');
  const match = text.match(new RegExp('^const ' + key + ' = ([\\s\\S]*?) as const;', 'm'));
  if (match) {
    const json = match[1].replace(/'([^'\\\r\n]*)'|(\w+)(?=\s*:)|,(?=\s*[}\]])/g,
      (_, literal, field) => literal !== undefined || field ? JSON.stringify(literal ?? field) : '');
    try { return JSON.parse(json); } catch { /* refuse an incomplete catalog */ }
  }
  throw new Error('无法读取 src/engine/' + file + '.ts#' + key + ' 的名录，请核对原表。');
}

const named = ({ id, name }) => ({ id, name });
const names = map => Object.entries(map).map(([id, { name }]) => ({ id, name }));
const section = (title, source, items) => ({ title, source: 'src/' + source, items });

// Resolve only known ids from the grammar, never a path from a player or script.
function portraitEntry(id) {
  const file = new URL('../public/art/portraits/' + id + '.webp', import.meta.url);
  const stat = lstatSync(file);
  if (!stat.isFile() || stat.size > 60_000) throw new Error(id + ' 立绘须为不超过 60,000 字节的本地文件。');
  const data = readFileSync(file);
  if (data.toString('ascii', 0, 4) !== 'RIFF' || data.toString('ascii', 8, 12) !== 'WEBP' ||
    data.readUInt32LE(4) !== data.length - 8) throw new Error(id + ' 的 WebP 文件头不完整。');
  return { id, name: PORTRAIT_NAMES[id], title: PORTRAIT_TITLES[id], bytes: data.length };
}

async function catalog() {
  const d = await loadData();
  const atlas = roster('towerFusion', 'atlas');
  const hosts = roster('gatheringEngine', 'HOSTS');
  const tower = atlas.map(([end, name, king, phase, creatures], i) => ({
    id: i + 1, name, start: i ? atlas[i - 1][0] + 1 : 1, end, king, phase, creatures,
  }));
  if (tower.at(-1)?.end !== 1000 || tower.some(t => !Number.isInteger(t.end) || t.start > t.end || !t.king)) {
    throw new Error('千层图谱不完整，请核对 src/engine/towerFusion.ts#atlas。');
  }
  return {
    portraits: section('画中人 · 每拍的 portrait', 'engine/chronicle/tiandaoSchema.ts#PORTRAITS',
      PORTRAITS.map(portraitEntry)),
    expressions: section('人物神态 · 每拍的 mood', 'engine/chronicle/tiandaoSchema.ts#EXPRESSIONS',
      EXPRESSIONS.map(id => ({ id, name: EXPRESSION_NAMES[id] }))),
    atmospheres: section('全幕画景 · 每幕的 mood', 'engine/chronicle/tiandaoSchema.ts#MOODS',
      MOODS.map(id => ({ id, name: SCENE_NAMES[id] }))),
    realms: section('境界', 'data/realms.ts#REALMS',
      d.REALMS.map(({ id, name, index, stageLabel }) => ({ id, name, index, stageLabel }))),
    immortalRanks: section('上界仙阶', 'data/heartDemon.ts#IMMORTAL_RANKS',
      d.IMMORTAL_RANKS.map(([name, stage, guardian], i) => ({ id: i + 1, name, stage, guardian }))),
    doctrines: section('主修', 'data/singularities.ts#LIFE_DOCTRINES',
      Object.entries(d.LIFE_DOCTRINES).map(([id, name]) => ({ id, name }))),
    schools: section('名门', 'data/schools.ts#SCHOOL_LIST',
      d.SCHOOL_LIST.map(([id, s]) => ({ id, name: s.name, minRealm: d.schoolMinRealm(s) }))),
    towerDomains: section('锁妖塔 · 千层实景', 'engine/towerFusion.ts#atlas', tower),
    explorationScrolls: section('探幽 · 画中地与题壁旧谣', 'data/exploration/scrolls.ts#scrolls',
      Object.entries(scrolls).map(([id, { name, floor, king, echoKing, verse, spots }]) => ({
        id, name, floor, king, echoKing, verse, sights: spots.map(s => s.name),
      }))),
    explorationTokens: section('奇遇因果录 · 信物随所选，仅作故事线索', 'data/exploration/inscriptions.ts#inscription',
      Object.keys(scrolls).flatMap(id => ['core', 'deep'].flatMap(act => [0, 1].map(choice => {
        const { title, token, label } = inscription(id, act, choice);
        return { id: [id, act, choice].join('-'), name: token, scroll: scrolls[id].name, act, title, label };
      })))),
    towerBiomes: section('塔域底景 · 非千层分界', 'data/towerBestiary.ts#TOWER_BIOMES', names(d.TOWER_BIOMES)),
    arenaMasters: section('论道名家', 'data/arena.ts#ARENA_MASTERS',
      d.ARENA_MASTERS.map(({ id, name, title }) => ({ id, name, title }))),
    ghostLots: section('夜渡鬼市 · 器形与辨得的名物', 'data/ghostMarket.ts#GHOST_LOTS',
      d.GHOST_LOTS.map(({ form, name, reading, auction }) => ({
        id: form, name, reading: Object.fromEntries(Object.entries(reading).map(([k, v]) => [k, v[2]])),
        auction: Object.fromEntries(Object.entries(auction).map(([k, v]) => [k, v[0]])),
      }))),
    ghostSellers: section('夜渡鬼市 · 摊主', 'data/ghostMarket.ts#GHOST_SELLERS',
      d.GHOST_SELLERS.map(({ name, hello }) => ({ name, hello }))),
    ghostBidders: section('夜渡鬼市 · 竞客', 'data/ghostMarket.ts#GHOST_BIDDERS',
      d.GHOST_BIDDERS.map(({ name, grudge }) => ({ name, grudge }))),
    merchants: section('雅集 · 客商', 'engine/gatheringEngine.ts#HOSTS',
      Object.entries(hosts).map(([id, { name, title, first }]) => ({ id, name, title, first }))),
    herbs: section('灵草', 'data/herbs.ts#HERBS', d.HERBS.map(named)),
    pills: section('丹药 · 含品第与题方衍生名', 'data/pills.ts#PILLS',
      d.PILLS.map(({ id, name, basePillId }) => ({ id, name, basePillId }))),
    spiritFires: section('异火', 'data/alchemyDepth.ts#SPIRIT_FIRES', names(d.SPIRIT_FIRES)),
    relics: section('法宝', 'data/relicsAndTechniques.ts#RELICS',
      d.RELICS.map(({ id, name, gearSet }) => ({ id, name, gearSet }))),
    gearSets: section('套装', 'data/gearSets.ts#GEAR_SETS', d.GEAR_SETS.map(named)),
    techniques: section('功法', 'data/relicsAndTechniques.ts#TECHNIQUES', d.TECHNIQUES.map(named)),
    inscriptions: section('淬铭', 'data/refining.ts#INSCRIPTIONS', d.INSCRIPTIONS.map(named)),
    caveBuildings: section('洞府', 'data/buildings.ts#CAVE_BUILDINGS', d.CAVE_BUILDINGS.map(named)),
    curios: section('奇珍', 'data/curios.ts#CURIOS', d.CURIOS.map(named)),
    starCores: section('星核', 'data/starCores.ts#STAR_CORES', d.STAR_CORES.map(named)),
  };
}

function describe(key, item, items) {
  switch (key) {
    case 'realms': return '境序 ' + item.index + ' · ' + item.stageLabel;
    case 'immortalRanks': return item.stage + ' · ' + item.guardian;
    case 'schools': return '最低境序 ' + item.minRealm;
    case 'portraits': return item.title + ' · ' + item.bytes + ' 字节';
    case 'arenaMasters': return item.title;
    case 'towerDomains': return item.start + '–' + item.end + ' 层 · 域王 ' + item.king + ' · ' + item.creatures.join('、');
    case 'explorationScrolls': return item.floor + ' 层 · ' + item.king + (item.id === 'star' ? '，或化神' : '') +
      '；' + item.sights.join('、') + '；题壁 · ' + item.echoKing + '「' + item.verse + '」';
    case 'explorationTokens': return item.scroll + (item.act === 'deep' ? ' · 再悟' : ' · 奇遇') +
      ' · ' + item.label + '（' + item.title + '）';
    case 'ghostLots': return '真、伪、残、奇：' + ['true', 'fake', 'flawed', 'legend'].map(k => item.reading[k]).join('、') +
      '；暗拍：' + [item.auction.true, item.auction.legend].join('、');
    case 'ghostSellers': return item.hello;
    case 'ghostBidders': return item.grudge;
    case 'merchants': return item.title + ' · ' + item.first;
    case 'pills': return items.filter(r => r.basePillId === item.id).map(r => r.name).join('、');
    default: return '';
  }
}

function render(groups, json) {
  const result = { format: 'TiandaoWorldCatalog', version: 1, counts: {}, sources: {} };
  const lines = ['# 问鼎长生录 · 天道名物册', '', '据当前仓库生成。此册只供核名，不代表玩家已遇见或能获赠。丹药衍生名随本方列出，逐项代号见 --json。'];
  for (const [key, { title, source, items }] of groups) {
    if (!items.length || items.some(row => !row.name) || new Set(items.map(row => row.id ?? row.name)).size !== items.length) {
      throw new Error(source + ' 名录为空、缺名或重号。');
    }
    result.counts[key] = items.length;
    result.sources[key] = source;
    result[key] = items;
    if (json) continue;
    lines.push('', '## ' + title + '（' + items.length + '）', '', source + ' · --section ' + key, '');
    for (const item of items) {
      if (item.basePillId) continue;
      const explanation = describe(key, item, items);
      lines.push('- ' + item.name + (item.id == null ? '' : ' [' + item.id + ']') + (explanation ? '：' + explanation : ''));
    }
  }
  return json ? JSON.stringify(result, null, 2) : lines.join('\n');
}

async function main() {
  const { values } = parseArgs({ options: {
    format: { type: 'string' }, json: { type: 'boolean' }, markdown: { type: 'boolean' },
    section: { type: 'string', multiple: true }, help: { type: 'boolean', short: 'h' },
  } });
  if (values.help) {
    console.log('node tiandao/world-catalog.mjs [--json | --markdown | --format json|md] [--section 名录键 …]');
    return;
  }
  const formats = [values.format, values.json && 'json', values.markdown && 'md'].filter(Boolean);
  if (formats.length > 1 || !['json', 'markdown', 'md'].includes(formats[0] ?? 'md')) {
    throw new Error('请选择一种输出：--json 或 --markdown。');
  }
  const groups = await catalog();
  const keys = new Set(values.section ?? Object.keys(groups));
  for (const key of keys) if (!Object.hasOwn(groups, key)) throw new Error('可选名录：' + Object.keys(groups).join(', '));
  console.log(render(Array.from(keys, k => [k, groups[k]]), formats[0] === 'json'));
}

main().catch(error => {
  console.error('名物册未生成：' + error.message);
  process.exitCode = 1;
});
