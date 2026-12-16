import { swordRecords } from '../gearMechanisms';
import { explorationEntries } from '../exploration/chronicle';
import { lifeLabel, yearLabel, numeral } from './chronology';
import { HERB_MAP } from '../../data/herbs';
import { RECIPE_NOTES } from '../../data/pills';
import { REALMS } from '../../data/realms';
import { INSCRIPTION_MAP } from '../../data/refining';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { LIFE_DOCTRINES } from '../../data/singularities';
import { SWORD_SPIRITS } from '../../data/swordDao';
import type { GameState, LifeDoctrine, ReincarnationEntry } from '../../types/game';
import { towerRegion } from '../towerFusion';
import { readLives } from './lives';
import { firstLine } from './livesPrologue';
import { tiandaoEntries, tiandaoFriends } from './tiandaoProtocol';
import { meridianAnnals } from './tiandaoExport';
import type { Echo, Keepsake, LifeLeaf, Student } from './livesTypes';

/** Only the words in this view can travel to the illustrated handscroll. */
export interface Biography {
  life: number;
  label: string;
  title: string;
  period: string;
  paragraphs: string[];
  /** The reader's inscription occupies paragraph zero, including on the seal. */
  hasMotive?: true;
  postscript?: string;
}

export interface AlbumEntry {
  life: number;
  year?: number;
  title: string;
  subtitle: string;
  text: string;
  later?: string;
  // Allows a reader to follow a name across two lives without revealing an
  // unknown visit. This is never an action on the relationship or the item.
  laterLife?: number;
}

interface Library {
  current: LifeLeaf;
  history: LifeLeaf[];
  year: number;
  echoes: Echo[];
  old: ReincarnationEntry[];
  stories: {life: number; year: number; title: string; text: string}[];
  contacts: {life: number; year: number; name: string; relation: string}[];
}

const paths: Record<LifeDoctrine, string> = {
  free: '未择一门独修', polymath: '所学不拘一门', sword: '以剑问道', alchemy: '守炉学丹',
  formation: '取法山川，习阵道', body: '砥砺此身', star: '仰观星斗', sect: '志在传道', merchant: '循商道修行',
};

function inscribed(gift: Keepsake) {
  return gift.inscription && INSCRIPTION_MAP[gift.inscription.id]?.name;
}

function legacy(entry: ReincarnationEntry): Biography {
  // The original chronicle has a wall-clock timestamp, not a world date.
  // Likewise peakTowerWave needn't be a personal victory.
  const weapon = entry.natalWeaponId && RELIC_MAP[entry.natalWeaponId]?.name;
  const boundary = entry.ending === 'ascension' ? '飞升上界' : '兵解入轮回';
  const volume = REALMS[entry.peakRealmIndex]?.name;
  return {
    life: entry.lifeNumber, label: lifeLabel(entry.lifeNumber), title: '旧卷拾遗', period: '旧卷 · 纪年佚',
    paragraphs: [
      '旧卷墨淡，依稀可辨「' + LIFE_DOCTRINES[entry.doctrine] + '」一行。',
      [volume && '修至' + volume, weapon && '本命器名「' + weapon + '」', boundary].filter(Boolean).join('，') + '。',
    ],
  };
}

function verse(leaf: LifeLeaf, crossing: Echo | undefined) {
  if (crossing) return crossing.dead ? '未寄之书' : crossing.learnedLife === leaf.life ? '回身问教' : '山门再见';
  if (leaf.students.some(p => p.gift && RELIC_MAP[p.gift.id]?.archetype === 'sword')) return '赠剑于人';
  if (leaf.students.some(p => p.recipe)) return '灯下传方';
  if (leaf.students.length) return '门下有人';
  if (leaf.ending === 'ascension') return '天门有路';
  if (leaf.ending === 'return') return '仙人归去';
  if (leaf.recipes.some(r => r.authored)) return '一纸丹书';
  if (leaf.kingFloor) return '镇妖余事';
  return leaf.ending ? '人间一过' : leaf.life === 1 ? '初入山门' : '又见青山';
}

/** Keep the parting gift last even when its recipient entered first. */
function teaching(leaf: LifeLeaf) {
  const names = leaf.students.map(p => p.name).join('、');
  const solo = leaf.students.length === 1 && leaf.students[0].technique;
  const art = solo && TECHNIQUE_MAP[solo]?.name;
  const first = (leaf.sect ? '在' + leaf.sect : '') + '收' + names + '为亲传' + (art ? '，授《' + art + '》' : '') + '。';
  const lines: string[] = [];
  let parting = '';
  for (const p of leaf.students) {
    const copy = p.recipe && '《' + p.recipe.name + '》';
    const gift = p.gift && '「' + p.gift.name + '」';
    if (gift && !p.gift?.onDeparture) {
      lines.push(gift + '赠了' + p.name + (copy ? '，另传一纸' + copy : '') + '。');
    } else if (copy) lines.push(p.name + '得了' + copy + '的抄本。');
    if (gift && p.gift?.onDeparture) parting = '临行，' + p.name + '接过' + gift + '。';
  }
  return first + lines.join('') + parting;
}

function reunion(e: Echo) {
  return e.dead ? '到' + e.place + '，才读到' + e.student.name + '未曾寄出的信。' :
    '重到' + e.place + '，又见' + e.student.name + '。' + (e.age >= 60 ? '鬓边已白。' : '');
}

function biography(leaf: LifeLeaf, year: number, heard: Echo[], old: ReincarnationEntry | undefined): Biography {
  const now = leaf.end ?? year;
  const end = leaf.ending ?? (old?.ending === 'ascension' ? 'ascension' : undefined);
  const meetings = heard.filter(e => e.metLife === leaf.life);
  const crossing = heard.find(e => e.learnedLife === leaf.life) ?? meetings.find(e => !e.dead) ?? meetings[0];
  const foundLater = heard.find(e => e.student.life === leaf.life && e.metLife !== leaf.life);
  const period = leaf.start === now ? yearLabel(now) : yearLabel(leaf.start) + '至' + yearLabel(now);
  const level = REALMS[leaf.realm]?.name;
  const road = leaf.doctrine === 'free' ? '' : '，' + paths[leaf.doctrine];
  // The year already heads the page. Leave room for a disciple's own words.
  let head = (leaf.life === 1 ? '初入山' : '重入人间') + road + (level ? '，修至' + level : '') + '。';
  if (leaf.realm === 0) head = leaf.life === 1
    ? '初入山' + road + '。炼气初期，且从一呼一吸学起。'
    : '重入人间' + road + '，又从炼气初期起步。';
  if (leaf.kingFloor) {
    head += '锁妖塔第' + numeral(leaf.kingFloor) + '层，破' + towerRegion(leaf.kingFloor).enemy + '。';
  } else if (leaf.tower) {
    head += '亲登锁妖塔至第' + numeral(leaf.tower) + '层。';
  }
  const authored = leaf.recipes.filter(r => r.authored);
  if (authored.length) {
    const r = authored.at(-1)!;
    head += (r.year && r.year !== leaf.start ? yearLabel(r.year) + '，' : '') + '自拟一方，题作《' + r.name + '》。';
  }
  const paragraphs: string[] = [head];
  if (crossing) {
    const same = crossing.metLife === leaf.life;
    const prefix = same && crossing.met !== leaf.start ? yearLabel(crossing.met!) + '，' : '';
    const intro = same ? prefix + reunion(crossing) : '想起' + crossing.student.name + '。';
    const learned = crossing.learnedLife === leaf.life ?
      (crossing.learned !== crossing.met ? yearLabel(crossing.learned!) + '，' : '') +
      '从' + (crossing.dead ? '字里' : '故人手里') + '学来「' + crossing.form + '」。' : '';
    paragraphs.push(intro + learned);
    // A second pupil's unposted letter belongs in the same volume as a
    // living reunion. Quote their actual words; do not write a new ending.
    const unposted = crossing.dead && same ? crossing : meetings.find(e => e.dead);
    if (unposted) {
      const where = unposted === crossing ? '' : '在' + unposted.place + '，读到' + unposted.student.name + '的遗札。';
      paragraphs.push(where + '「' + unposted.voice + '」');
    }
  }
  if (leaf.students.length) paragraphs.push(teaching(leaf));
  if (end) {
    const kept = leaf.estate;
    const left = [kept?.recipe && '方留丹房', kept?.sect && '山门托付后人', kept?.cave && '故居有人照拂'].filter(Boolean);
    const last = end === 'return' ? '自上界重入凡尘' : end === 'ascension' ? '飞升上界' : '兵解辞山';
    paragraphs.push((left.length ? left.join('，') + '。' : '') +
      (leaf.end && leaf.end !== leaf.start ? yearLabel(leaf.end) + '，' : '') + last + '。');
  }
  const reply = leaf.students.find(p => p.read && p.reply);
  const postscript = foundLater ? '后记 · ' + yearLabel(foundLater.met!) + '，' + reunion(foundLater) :
    crossing?.learnedLife === leaf.life && !crossing.dead ? '旧日师徒，今日换了座次。' :
    reply ? reply.name + '来信：「' + reply.reply!.split('。')[0] + '。」' : undefined;
  return {
    life: leaf.life, label: lifeLabel(leaf.life), title: verse(leaf, crossing), period, paragraphs, postscript,
  };
}

function pupilRecord(p: Student, visits: Echo[]): AlbumEntry {
  const last = visits.at(-1);
  const line = ['入门为亲传', p.technique && TECHNIQUE_MAP[p.technique]?.name && '从我习《' + TECHNIQUE_MAP[p.technique].name + '》',
    p.recipe && '得方《' + p.recipe.name + '》', p.gift && '受赠「' + p.gift.name + '」'].filter(Boolean);
  const news = p.read && p.reply ? '来信道：「' + p.reply + '」' : '';
  const later = visits.map(e => yearLabel(e.met!) + '，' + reunion(e) +
    (e.learned ? '我所学的「' + e.form + '」，便出自此人。' : '')).join('');
  return {
    life: p.life, year: p.admitted, title: p.name, subtitle: p.temper + ' · ' + p.aspiration,
    text: line.join('，') + '。' + news, later, laterLife: last?.metLife,
  };
}

function treasure(p: Student, gift: Keepsake, e?: Echo): AlbumEntry {
  const mark = inscribed(gift);
  const spirit = gift.swordSpirit && SWORD_SPIRITS[gift.swordSpirit]?.name;
  const strokes = [mark && '铭「' + mark + '」', spirit && '器灵「' + spirit + '」',
    gift.stars && numeral(gift.stars) + '星', gift.refinement && numeral(gift.refinement) + '淬'].filter(Boolean);
  const origin = gift.origin?.replace(/^天地1年/, '天地元年').replace(/\d+/g, n => numeral(+n));
  const when = gift.onDeparture ? '辞山前，赠予' : '亲手赠予';
  return {
    life: p.life, year: gift.year, title: gift.name, subtitle: strokes.join(' · '),
    text: (origin ? origin + '。' : '') + when + p.name + '。',
    later: e && yearLabel(e.met!) + '，在' + e.place + '又见此物。' + (mark ? '「' + mark + '」二字仍在。' : ''),
    laterLife: e?.metLife,
  };
}

const decor = { pine: '松石泉景', sword: '旧剑架', tea: '丹香茶案' };

/** A closed book isn't a claim on a lost treasure. Only visited echoes add
 * marginalia. A later discovery changes what can be read, not the old deed. */
export function writeBook({ current, history, year, echoes, old, stories, contacts }: Library) {
  const leaves = [...history, current];
  const heard = echoes.filter(e => e.met && e.metLife).sort((a,b) => a.met! - b.met!);
  const pages = old.filter(record => !leaves.some(l => l.life === record.lifeNumber)).map(legacy);
  const people: AlbumEntry[] = [];
  const objects: AlbumEntry[] = [];
  const relics: AlbumEntry[] = [];
  const lands: AlbumEntry[] = [];
  for (const leaf of leaves) {
    const life = leaf.life;
    pages.push(biography(leaf, year, heard, old.find(r => r.lifeNumber === life)));
    lands.push({life, year: leaf.start, title: life === 1 ? '入山' : '重入人间',
      subtitle: LIFE_DOCTRINES[leaf.doctrine], text: leaf.sect ? '此世山门，名「' + leaf.sect + '」。' : paths[leaf.doctrine] + '。'});
    for (const p of leaf.students) {
      const visits = heard.filter(e => e.student.id === p.id && e.student.life === p.life);
      people.push(pupilRecord(p, visits));
      if (p.gift) relics.push(treasure(p, p.gift, visits.filter(e => e.student.gift?.uid === p.gift?.uid).at(-1)));
      if (p.recipe) objects.push({life,year:p.recipe.year, title:'《' + p.recipe.name + '》',subtitle:RECIPE_NOTES[p.recipe.note].title + '方',
        text:'亲授' + p.name + '。一张方子，师徒各有一本。'});
    }
    const {recipe,cave,sect} = leaf.estate ?? {};
    if (recipe) objects.push({life, year: leaf.end, title:'《' + recipe.name + '》',subtitle: '丹房留本', text: '诀留门下。后人也能依方开炉。'});
    if (cave) {
      const belongings = [...new Set([...cave.herbs.map(h => HERB_MAP[h.id]?.name), ...cave.decor.map(d => decor[d])])].filter(Boolean);
      objects.push({life,year:leaf.end,title:'故居',subtitle:'山中旧物',text:belongings.join('、') + '，托付门下照看。'});
    }
    if (sect && leaf.end) {
      objects.push({ life, year: leaf.end, title: sect, subtitle: '旧山门', text: '辞山之日，以山门托付后人。' });
      lands.push({ life, year: leaf.end, title: sect, subtitle: '临行托付', text:'我已离山。往后的事，门下自有主张。' });
    }
    if (leaf.end) lands.push({life, year: leaf.end, title: leaf.ending === 'return' ? '辞仙阙' : '兵解',
      subtitle: REALMS[leaf.realm]?.name, text:leaf.ending === 'return' ? '重返人间。' : '此世至此，余事留待后来。'});
  }
  for (const e of heard) {
    lands.push({life:e.metLife!, year:e.met, title:e.place, subtitle:e.dead ? '遗札' : '重逢',
      text:reunion(e) + (e.learned ? (e.learned === e.met ? '' : yearLabel(e.learned) + '，') + '我学得「' + e.form + '」。' : ''),
      later:e.student.name + '于' + yearLabel(e.occurred) + (e.dead ? '留书' : '悟得「' + e.form + '」') + '，' + yearLabel(e.met!) + (e.dead ? '读到。' : '方知。')});
  }
  for (const c of contacts) people.push({life:c.life,year:c.year,title:c.name,subtitle:c.relation, text:'曾有一封信，牵成这段因缘。'});
  for (const s of stories) lands.push({life:s.life,year:s.year,title:s.title,subtitle:'书信',text:s.text});
  return {
    pages: pages.sort((a,b) => a.life - b.life),
    people: people.sort((a,b) => b.life - a.life),
    // Keep gifts in pupil order within each generation. Land and garden
    // records should not bury a sword several screens below its return.
    objects: [...relics, ...objects].sort((a,b) => b.life - a.life),
    lands: lands.sort((a,b) => (a.year ?? 0) - (b.year ?? 0)).reverse(),
  };
}

/** display scenes can share a lesson, but the book attributes learning exactly
 * once, to the scene where the player actually chose to study it. */
export function openBook(s: GameState) {
  const lives = readLives(s);
  const echoes = lives.echoes.map(e => ({
    ...e, learned: s.lives?.visits[e.id]?.learned, learnedLife: s.lives?.visits[e.id]?.learnedLife,
  }));
  const book = writeBook({ ...lives, echoes, old: s.reincarnationChronicle,
    stories: tiandaoEntries(s), contacts: tiandaoFriends(s) });
  // These lines belong to the life of the decision, not the current reader.
  const encounters = explorationEntries(s);
  for (const { life, year, title, text, token, label, act } of encounters) {
    book.lands.unshift({ life, year, title, subtitle: act === 'deep' ? '探幽 · 再悟' : '探幽 · 奇遇', text });
    book.objects.push({ life, year, title: token, subtitle: '探幽 · 信物', text: label + '。' + text });
  }
  const victories = swordRecords.swordAnnals(s);
  for (const { life, year, title, text } of victories) {
    book.lands.unshift({ life, year, title, subtitle: '问剑', text });
    book.pages.find(leaf => leaf.life === life)?.paragraphs.push(yearLabel(year) + '，' + text);
  }
  const meridians = meridianAnnals(s);
  for (const { life, year, title, text } of meridians) {
    book.lands.unshift({ life, year, title, subtitle: '脉修手记', text });
    book.pages.find(leaf => leaf.life === life)?.paragraphs.push(yearLabel(year) + '，' + text);
  }
  if (encounters.length || victories.length || meridians.length) {
    book.lands.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
    book.objects.sort((a, b) => b.life - a.life);
  }
  const note = firstLine(s.lives?.prologue);
  const first = book.pages.find(leaf => leaf.life === 1);
  if (note && first) {
    first.paragraphs.unshift(note);
    first.hasMotive = true;
  }
  return book;
}
