import { HERB_MAP } from '../../data/herbs';
import { INSCRIPTION_MAP } from '../../data/refining';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import type { GameState } from '../../types/game';
import { echoKey, lastYear, livesOf, studentReady, worldYear } from './livesClock';
import type { Echo, Persona, Pupil, SavedLeaf, Student } from './livesTypes';

const people = {
  qingxuan: {
    names: ['清玄', '江渡', '衡之', '照白', '素秋', '寒汀'],
    age: 19, temper: '寡言，凡事留一步', aspiration: '学剑，也想学医',
    opening: '雨停了。他把伞靠在门外，伞下护着一包药。剑倒是淋湿了。',
    letters: {
      free: '换了木牌。师父，这一点火，比山口的风还难守。',
      stay: '后半夜我守着。天一亮，山下有人来借担架。我跟着下去了。',
      wait: '送茶时，见您把剑横在膝上。走到丹房，才想起忘了把厚衣裳留下。',
    },
    forms: { free: '分灯', stay: '让路', wait: '护烛' },
  },
  asheng: {
    names: ['阿生', '长庚', '苏禾', '小满', '阿行', '鹿鸣'],
    age: 14, temper: '性拗，不信命薄', aspiration: '没有灵根，也要走遍群山',
    opening: '山脚那孩子又来了。昨日挑着两桶水，今日添了块石头，说是怕肩上太轻。',
    letters: {
      free: '第一双鞋底磨穿了。脚下的土，已经不是山里这个颜色。',
      stay: '远路先不走。我把门前的石阶走了一夜。最后一级，是松的。',
      wait: '您在山脚停了。我没敢回头，怕又跟着您上山。',
    },
    forms: { free: '踏溪', stay: '试阶', wait: '送山' },
  },
  zhiyao: {
    names: ['芷药', '青禾', '白芨', '素问', '南星', '辛夷'],
    age: 17, temper: '心细，偏爱问个究竟', aspiration: '替穷人留一味便宜药',
    opening: '她腕上缠着湿布。问起怎么烫的，只说炉里还有一颗，舍不得。',
    letters: {
      free: '跟着郎中走了三村。有户人家，一帖药，煎过四回。',
      stay: '我还守着炉子。今日省下一味贵药，试了七回，第八回才成。',
      wait: '郎中圈了两味药，叫我减半。我把那两个圈，描在炉沿上。',
    },
    forms: { free: '四煎', stay: '惜薪', wait: '半钱' },
  },
};

export function arriving(s: GameState, persona: Persona): Pupil {
  const life = s.reincarnationCount + 1;
  // Give the next generation its own name. A former disciple is never a fresh slot.
  const past = livesOf(s).history.filter(h => h.students.some(p => p.persona === persona)).length;
  const names = people[persona].names;
  const clans = ['', ...'沈江陆谢韩柳叶林杜夏贺顾楚岳古苏唐尹宋李周陶齐秦许曾葛梅严石安舒萧范方'];
  const name = clans[Math.floor(past / names.length) % clans.length] + names[past % names.length];
  return { life, id: life + ':' + persona, persona, name, admitted: worldYear(s) };
}

function replyOf(p: Pupil) {
  if (!p.choice) return;
  const fate = people[p.persona].letters[p.choice];
  const art = p.technique && TECHNIQUE_MAP[p.technique];
  const line = p.recipe ? '《' + p.recipe.name + '》抄了两份，一份随身，一份搁在药柜最下层。'
    : p.gift && !p.gift.onDeparture ? p.gift.name + '收到了。包它的旧布，我也留下了。'
    : !art ? '' : p.persona === 'qingxuan' && p.choice === 'free'
      ? '这回练' + art.name + '，我是有意慢的。'
      : '您教的' + art.name + '，末了那一式，我试着缓了半拍。';
  return fate + line;
}

export function studentOf(s: GameState, p: Pupil, at: number, current: boolean): Student {
  const who = people[p.persona];
  return { ...p, temper: who.temper, opening: who.opening, aspiration: who.aspiration,
    age: who.age + at - p.admitted, ready: current && studentReady(s, p),
    reply: replyOf(p), form: p.choice && who.forms[p.choice] };
}

function relicLine(p: Pupil, dead: boolean, shrine = false) {
  const item = p.gift;
  if (!item) return '';
  const weapon = RELIC_MAP[item.id].slot === 'weapon';
  const where = shrine ? '画像下供着' : dead ? (weapon ? '梁下悬着' : '窗下摆着') : (weapon ? '老人解下' : '老人捧出');
  const mark = item.inscription ? '「' + INSCRIPTION_MAP[item.inscription.id].name + '」的朱色淡了。'
    : weapon ? '旧结还在。' : '仍用那块旧布包着。';
  return where + item.name + '。' + mark;
}

function voiceOf(p: Pupil, dead: boolean) {
  if (dead) {
    switch (p.persona) {
      case 'qingxuan': return '师父，北崖的雨还没停。门边有伞。您下山的时候，随手拿。';
      case 'asheng': return p.technique ? '师父，山路是走不完的。脚下这几步，我教给了一个孩子。'
        : '师父，桥修好了。往后上山的孩子，不必再脱鞋了。';
      case 'zhiyao': return '药柜最下一格留给您。钥匙还压在窗下，别叫他们换锁。';
    }
  }
  switch (p.persona) {
    case 'qingxuan': return p.choice === 'stay' ? '早年守山，我总怕漏过一个人。后来才懂，有时候得先把路让开。'
      : p.choice === 'wait' ? '从前有人替我守过一夜。如今下雨天，我总多带件衣裳。'
      : p.choice === 'free' ? '我师父准我试一个月。后来呀，炉边那盏灯，就归我挑了。'
      : '这一步，我琢磨了很久。你若不急着走，再看一遍。';
    case 'asheng': return p.choice === 'stay' ? '松的那级台阶，我补过三回。如今闭上眼，也知道脚往哪儿落。'
      : p.choice === 'wait' ? '那年送我下山的人，就在这儿停了。我把那一步，留给后来人。'
      : '山下那条路，我走到头了。走回来时，又看见一条。';
    case 'zhiyao': return p.choice === 'wait' ? '药减半，火也该减半。这后半句，是我自己添的。'
      : p.choice === 'free' ? '药贵。煎到第四遍还有用，才是好方子。'
      : '不添药。你把火往外撤半寸，闻一闻。';
  }
}

function practice(p: Pupil, dead: boolean) {
  const known = p.technique && TECHNIQUE_MAP[p.technique];
  if (known && p.persona === 'qingxuan' && known.archetype === 'sword') {
    const ending = p.choice === 'stay' ? '剑尖一让，身后恰好能过一副担架。'
      : p.choice === 'wait' ? '袖口掠过灯芯，火苗纹丝不动。'
      : p.choice === 'free' ? '剑尖一挑，一点灯花分落两盏。' : '剑锋回转，落在身后半步。';
    return (dead ? '你照着信上的图比划。' : '') + '起手是你教的' + known.name + '。' + ending;
  }
  if (known) return (dead ? '信背画了三笔。' : '') + '分明是你教的' + known.name +
    '，末了却' + (p.persona === 'asheng' ? '多踏出半步。' :
      p.persona === 'zhiyao' ? '轻得像拂去炉灰。' : '缓了一息。');
  if (p.recipe) return '旧方《' + p.recipe.name + '》旁，添了一行蝇头小字：离火，候一息。';
  if (dead && p.persona === 'asheng') return '纸背画了条河。两岸各放着一双小鞋。';
  if (p.persona === 'zhiyao') return dead ? '纸上只有两味药，都是寻常山草。' : '老人揭开炉盖，搁下半钱山草。';
  return dead ? '纸背摹着山路，一处险弯，另画了条细线。' : '老人蹲下身，在沙上给你画了一条近路。';
}

// One place in each scene: a forgotten room, or the view from the gate.
// Let the garden lead the eye toward the pupil, not interrupt the final move.
function setting(leaf: SavedLeaf, p: Pupil, dead: boolean, shrine: boolean) {
  const { cave, recipe, sect } = leaf.estate ?? {};
  const plant = cave?.herbs[0];
  if (dead) {
    const page = recipe && !p.recipe ? '信夹在《' + recipe.name + '》的抄页里。' : '一封信压在砚下。';
    if (shrine) return '正中那幅祖师像，画的是你。' + relicLine(p, true, true) +
      '镇山二字，是后来添的。画轴里藏着一封信。';
    return '屋里无人。' + relicLine(p, true) + page;
  }
  const gate = plant ? HERB_MAP[plant.id].name + '已漫过石阶。'
    : cave?.decor.includes('tea') ? '旧茶席旁，添了两张小凳。'
    : cave?.decor.includes('pine') ? '旧松探进窗来。'
    : cave?.decor.includes('sword') ? '当年的剑架，换过一只脚。'
    : sect ? '山门开了半扇。' : '';
  return gate + (relicLine(p, false) || (p.technique ? '白发老人抬手。' : ''));
}

function scene(s: GameState, leaf: SavedLeaf, p: Pupil, id: string): Echo {
  const { visits } = livesOf(s);
  const seen = visits[id];
  const dead = id !== p.id;
  const occurred = dead ? lastYear(leaf, p, livesOf(s)) : leaf.end + (p.technique ? 37 : 23);
  const at = dead ? occurred : seen?.met ?? worldYear(s);
  const student = studentOf(s, p, at, false);
  const temple = leaf.estate?.sect;
  const shrine = !!(dead && temple && p.gift && occurred - p.gift.year >= 100);
  const place = shrine ? temple + '祖师堂' : dead ? '北崖故居' : temple ? temple + '旧山门' : p.persona === 'asheng' ? '返照潭' : '旧山门';
  const opening = setting(leaf, p, dead, shrine) + practice(p, dead);
  const form = student.form ?? (p.technique ? '回身' : p.recipe || p.persona === 'zhiyao' ? '候火' : '山径');
  const insight = p.technique ? '从「' + form + '」再悟' + TECHNIQUE_MAP[p.technique].name + '，熟练添一百二十，至登峰为止。'
    : '记下「' + form + '」，多一分推演心得。';
  return { id, student, age: student.age, life: p.life, occurred, dead, place,
    opening, voice: voiceOf(p, dead), form, insight, ...seen };
}

export function scenes(s: GameState) {
  const book = livesOf(s);
  return book.history.slice().reverse().flatMap(leaf => leaf.students.flatMap(p => {
    const key = echoKey(book, leaf, p);
    const open = scene(s, leaf, p, key);
    if (key === p.id || !book.visits[p.id]?.met) return [open];
    // Keep both the meeting and the letter. They share one lesson.
    const before = scene(s, leaf, p, p.id);
    const claim = before.learned ? before : open;
    return [open, before].map(e => ({ ...e, learned: claim.learned, learnedLife: claim.learnedLife }));
  }));
}
