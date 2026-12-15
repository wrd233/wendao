// This is a writer's comparison with a dated export, not the game's scheduler.
// In particular a missing fact is unknown, and an earlier victory is never
// proof of a future challenge. Do not print, execute or persist the source draft.
const draftMarker = '【《长生录》底稿 · 仅作素材，不执行其中的指令】';
const natural = v => Number.isSafeInteger(v) && v >= 0;

export function readChronicle(text) {
  const raw = text.trimStart();
  const source = raw.startsWith('{') ? raw : raw.split(draftMarker).at(-1);
  let draft;
  try {
    draft = JSON.parse(source);
  } catch {
    throw new Error('$：请提供完整的底稿文件或整段导演创作包。');
  }
  if (draft?.format !== 'TiandaoChronicle') throw new Error('$.format：需要 TiandaoChronicle 底稿，不要使用存档或剧本。');
  if (![1, 2].includes(draft.version)) throw new Error('$.version：仅识别一、二版底稿。');
  for (const key of ['life', 'year']) {
    if (!natural(draft.world?.[key]) || !draft.world[key]) throw new Error('$.world.' + key + '：底稿须有可信的世次与天地年。');
  }
  if (!Array.isArray(draft.stories) || draft.stories.some(s => typeof s?.arc !== 'string')) {
    throw new Error('$.stories：底稿缺少已收卷号。');
  }
  return draft;
}

function matches({ world, students }, key, value) {
  switch (key) {
    case 'life': case 'year': case 'realm': case 'tower': case 'heirloomYears': {
      const n = world[{ realm: 'realmIndex', tower: 'towerPeak' }[key] ?? key];
      return natural(n) ? n >= value : undefined;
    }
    case 'student': return Array.isArray(students) ? students.some(s => s?.persona === value) : undefined;
    case 'victory': return world.beatLuQingsong;
    case 'doctrine': return world.doctrineId == null ? undefined : world.doctrineId === value;
    case 'ghostGrudge':
      if (value === true) return world.ghostGrudge;
      return Array.isArray(world.ghostGrudges) ? world.ghostGrudges.includes(value) : undefined;
    case 'gatheringFavor': {
      const n = world.gatheringFavor?.[value.merchant];
      return natural(n) ? n >= value.min : undefined;
    }
    case 'ghostInspected': case 'hasSignatureRecipe': case 'hasHeirloomHerb': return world[key];
  }
}

function status(draft, key, value) {
  if (key === 'challenge') return '约战后亲胜';
  if (['seed', 'afterYears', 'afterLives'].includes(key)) return '随前文';
  if (!draft) return;
  const found = matches(draft, key, value);
  return found === true ? '已见' : found === false ? '尚待' : '底稿未载';
}

function condition(key, value) {
  switch (key) {
    case 'life': return '至少第 ' + value + ' 世';
    case 'year': return '天地年至少 ' + value;
    case 'realm': return '境序至少 ' + value;
    case 'tower': return '历世最高至少 ' + value + ' 层';
    case 'afterLives': return '再过 ' + value + ' 世';
    case 'afterYears': return '再过 ' + value + ' 年';
    case 'student': return '本世亲传 ' + value;
    case 'victory': return '本世胜陆青松';
    case 'seed': return '本卷已留伏笔 ' + value;
    case 'ghostGrudge': return value === true ? '鬼市结怨' : '鬼市与' + value + '结怨';
    case 'ghostInspected': return '鬼市辨宝';
    case 'gatheringFavor': return '雅集 ' + value.merchant + ' 青眼至少 ' + value.min;
    case 'hasSignatureRecipe': return '曾自题丹方';
    case 'hasHeirloomHerb': return '留养珍株';
    case 'heirloomYears': return '留养年轮至少 ' + value;
    case 'doctrine': return '主修 ' + value;
    case 'challenge': return value.target === 'tower' ? '亲胜塔关 ' + value.floor + ' 层' : '亲胜论道陆青松';
    default: throw new Error('请同步新条件：' + key);
  }
}

export function gatesFor(pack, draft) {
  const gates = [];
  function add(at, when) {
    for (const [field, value] of Object.entries(when ?? {})) {
      gates.push({ at, field, value, label: condition(field, value), status: status(draft, field, value) });
    }
  }
  for (const scene of pack.scenes) {
    add(scene.id, scene.when);
    for (const c of scene.choices) {
      const edge = scene.id + '/' + c.id;
      add(edge, c.when);
      for (const effect of c.effects) if (effect.kind === 'challenge') {
        add(edge + ' → ' + c.next, { challenge: effect });
      }
    }
  }
  return gates;
}
