import { ARENA_MASTERS, ARENA_UNLOCK_REALM } from '../../data/arena';
import { ATTRIBUTE_LABELS } from '../../data/attributes';
import { CLONE_JOBS, JOURNEY_MAP } from '../../data/clones';
import { REALMS } from '../../data/realms';
import { SCHOOL_LIST, SCHOOLS, schoolMinRealm, type SchoolId } from '../../data/schools';
import { VEIN_MAP } from '../../data/sect';
import { arenaMasterUnlocked, arenaStandings, requiresCrownPact } from '../../engine/arenaRules';
import { computeSixAttributes } from '../../engine/attributeEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { cloneCapacity } from '../../engine/cloneEngine';
import { sectExpeditionUnlocked, sectFoundingUnlocked } from '../../engine/progressionUnlocks';
import { schoolAdmission, schoolDuelStatus, schoolTrialProgress } from '../../engine/schoolEngine';
import { availableVein, sectFoundingCost, sectInvasionOpponent } from '../../engine/sectEngine';
import type { GameState } from '../../types/game';
import { formatDuration } from '../../utils/format';
import type { WorldRoute } from '../layout/sceneRouting';
import { jobRemaining, journeyDestination, journeyLocation } from './journeyLeg';

type Point = { x: number; y: number };
export type WorldFilter = 'all' | 'sect' | 'school' | 'clones';
export interface WorldLandmark extends Point {
  id: string;
  kind: 'home' | 'vein' | 'school' | 'arena' | 'clone';
  province: string;
  name: string;
  status: string;
  tone: 'jade' | 'gold' | 'red' | 'muted' | 'ink';
  locked: boolean;
  action: string;
  detail: string;
  rumor: string;
  priority: number;
  route: WorldRoute;
  halls?: boolean;
}
export interface WorldTrail {
  id: string;
  from: Point;
  to: Point;
  progress: number;
  active: boolean;
  destination: string;
}

const HOME = { x: 600, y: 320 };
const PROVINCE_LABELS = [
  ['雍州', 194, 222], ['冀州', 485, 154], ['兖州', 910, 180],
  ['梁州', 202, 399], ['豫州', 511, 369], ['青州', 965, 292],
  ['荆州', 390, 490], ['扬州', 731, 513], ['徐州', 1112, 475],
] as const;
export const PROVINCES = PROVINCE_LABELS.map(([name, x, y]) => ({ name, x, y }));

// A system's first visit follows the same unlock list as the mountain. In
// particular the arena's combat floor alone does not yet open its entrance.
function openingRealm(system: WorldRoute['system']) {
  return REALMS.find(({ unlocksSystems }) => unlocksSystems.includes(system))!.index;
}
function mist(realm: number, verse: string, priority = 0) {
  const stage = REALMS[realm].name;
  return {
    locked: true, tone: 'muted' as const, status: stage, action: '望山',
    detail: `${verse} · ${stage}可往`, rumor: `${verse}，待到${stage}再来`, priority,
  };
}

function home(state: GameState): WorldLandmark {
  const { sect } = state;
  const initiated = sectFoundingUnlocked(state);
  const foundation = initiated && state.spiritStones >= sectFoundingCost(state);
  const shortage = `开山尚缺 ${Math.ceil(sectFoundingCost(state) - state.spiritStones)} 灵石`;
  return {
    ...HOME, id: 'home', kind: 'home', name: '仙山宗庭', province: '豫州', route: { system: 'sect' },
    tone: 'gold', locked: false, halls: !!sect.name && state.unlockedSystems.includes('sect'),
    status: sect.name ? `弟子 ${sect.disciples.length}` : foundation ? '可开山' : '待立宗',
    detail: sect.name
      ? `${sect.name} · 弟子 ${sect.disciples.length} 人，守得 ${sect.controlledVeins.length} 处灵脉`
      : foundation ? '择一山名，迎天下弟子入门。' : initiated ? shortage : '先证宗道一阶，再开山立宗。',
    action: sect.name ? '回宗庭' : foundation ? '立宗定名' : '访山门',
    rumor: sect.name ? `${sect.name}香火绵延，弟子候掌门归山` : foundation ? '山中石碑待题名，可开山立宗' : initiated ? shortage : '山门初开，且看宗道如何修习',
    priority: sect.name ? 24 : foundation ? 64 : 32,
    ...(!state.unlockedSystems.includes('sect') && mist(openingRealm('sect'), '一峰云起，万壑松声', 2)),
  };
}

// The four fronts are windows onto the existing sixteen, not new battles.
// Never replace a distress call by its sector's usual name or destination.
export const FRONTS = [
  { province: '青州', x: 837, y: 284, flank: { x: 906, y: 393 },
    veins: ['jade_spring', 'eastern_tide', 'cloud_seat', 'broken_tide'] },
  { province: '雍州', x: 398, y: 393, flank: { x: 395, y: 263 },
    veins: ['ember_valley', 'western_gold', 'vermilion_steppe', 'sword_grave_rift'] },
  { province: '荆州', x: 508, y: 536, flank: { x: 646, y: 557 },
    veins: ['bamboo_glen', 'misty_ford', 'emerald_abyss', 'nether_crossroads'] },
  { province: '冀州', x: 562, y: 184, flank: { x: 588, y: 70 },
    veins: ['dragon_crown', 'thunder_ridge', 'nine_horizons', 'taixuan_apex'] },
];

function fronts(state: GameState): WorldLandmark[] {
  const { sect, rescueEvent } = state;
  const invasion = sectInvasionOpponent(state) && state.sectInvasion?.veinId;
  const deployed = sect.expedition;
  const help = rescueEvent?.source === 'sect' && rescueEvent.veinId;
  const held = (id: string) => sect.controlledVeins.includes(id);
  return FRONTS.flatMap(({ x, y, flank, province, veins }) => {
    const calls = veins.filter(id => id === help || id === invasion || id === deployed?.veinId);
    const target = veins.find(id => availableVein(state, id)) ?? veins.find(held) ?? veins[0];
    return (calls.length ? calls : [target]).map((id, i): WorldLandmark => {
      const { name, description, prerequisite } = VEIN_MAP[id];
      const base: WorldLandmark = {
        ...(i ? flank : { x, y }), id: `vein:${id}`, kind: 'vein', province, name, locked: false,
        route: { system: 'sect', sheet: `sect:vein:${id}` },
        tone: 'ink', status: '强敌盘踞', detail: description, action: '观战局',
        rumor: `${name}尚在敌手，需先打通来路`, priority: 12,
      };
      if (!state.unlockedSystems.includes('sect')) {
        return { ...base, ...mist(openingRealm('sect'), description.split(/[，。]/)[0]) };
      }
      if (!sect.name) return { ...base, route: { system: 'sect' }, status: '待开山', action: '访山门',
        detail: '先开山立宗，方可遣弟子下山争脉。' };
      if (id === invasion) return { ...base, tone: 'red', priority: 94, status: '外敌来犯',
        route: { system: 'sect', sheet: 'sect:defense' }, action: '亲临守山',
        detail: '外宗掌旗使兵临山下，速召弟子御敌。', rumor: `${name}烽烟起，外宗掌旗使来犯` };
      if (id === deployed?.veinId) {
        const who = sect.disciples.find(d => d.id === deployed.discipleId)?.name ?? '弟子';
        const route: WorldRoute = { system: 'sect', sheet: 'sect:expedition' };
        if (deployed.contested) return { ...base, route, tone: 'red', priority: id === help ? 100 : 95,
          status: id === help ? '弟子求援' : '战事告急', action: id === help ? '驰援弟子' : '查看战报',
          detail: `${who}陷入苦战，${id === help ? '请掌门救场' : '可查战报、亲临解围'}。`,
          rumor: `${name}告急，${who}正待驰援` };
        const eta = formatDuration(Math.ceil(deployed.remainingSec));
        return { ...base, route, status: '出征中', tone: 'gold', priority: 70, action: '察看军情',
          detail: `${who}领命出征，${eta}后传来战报。`, rumor: `${who}正赶往${name}，${eta}后有信` };
      }
      const secured = `此境已守 ${veins.filter(held).length}/${veins.length} 脉`;
      if (held(id)) return { ...base, status: '已镇守', tone: 'jade', priority: 28,
        detail: `${secured} · ${description}`, rumor: `${name}安稳，弟子守脉如常` };
      if (availableVein(state, id)) {
        const commander = sect.disciples.some(d => d.id !== deployed?.discipleId);
        const ready = commander && state.realmIndex >= 6 && state.sectTournament?.status !== 'active';
        const advice = !sect.disciples.length ? '先招弟子挂帅' : !commander ? '候弟子归山' :
          !ready ? '先结束大比' : state.sectRts.firstClearedVeins.includes(id) ? '旧敌复起' : '可亲临夺脉';
        return { ...base, status: ready ? '可出战' : '强敌盘踞', tone: ready ? 'gold' : 'ink',
          priority: ready ? 52 : 26, detail: `${secured} · ${advice}`, rumor: `${name}前路已通，${advice}` };
      }
      const missing = prerequisite.filter(req => !held(req)).map(req => VEIN_MAP[req].name).join('、');
      const path = !sectExpeditionUnlocked(state) && VEIN_MAP[id].tier > 1 ? '须先证宗道二阶' : `须先占${missing}`;
      return { ...base, detail: `${secured} · ${path}` };
    });
  });
}

const SCHOOL_LOCATIONS: Record<SchoolId, [number, number, string, string]> = {
  jingang: [119, 132, '雍州', '雪崖金钟，百里一声'],
  taixu: [416, 95, '冀州', '雷走北溟，惊醒蛰龙'],
  xingqiong: [988, 112, '兖州', '一楼灯火，半在星河'],
  qingyun: [245, 300, '梁州', '千峰如剑，剑气入云'],
  xuantian: [737, 154, '兖州', '松间移步，斗转星回'],
  wanbao: [1056, 384, '徐州', '海市灯明，宝气如虹'],
  baicao: [804, 551, '扬州', '杏花微雨，谷底药香'],
  jiuyou: [151, 503, '荆州', '九曲灯沉，石扉未启'],
};
const GATE_NAMES = { ...ATTRIBUTE_LABELS, formations: '阵法', buildings: '建筑' };

function schools(state: GameState) {
  const { activeSchoolId } = state;
  const open = state.unlockedSystems.includes('school');
  const cave = open ? evaluateGameCave(state) : undefined;
  const attributes = cave && !activeSchoolId ? computeSixAttributes(state, cave) : undefined;
  return SCHOOL_LIST.map(([id, school]): WorldLandmark => {
    const [x, y, province, verse] = SCHOOL_LOCATIONS[id];
    const { name } = school;
    const sealed = state.earnedSchoolSeals.includes(id);
    const base: WorldLandmark = {
      id: `school:${id}`, kind: 'school', route: { system: 'school', schoolId: id },
      x, y, province, name, locked: false, action: '访名门',
      status: sealed ? '道印已拓' : '可访', tone: sealed ? 'jade' : 'ink', priority: 15,
      detail: sealed ? `${verse} · 已拓道印` : verse, rumor: `${name}门前，${verse}`,
    };
    const floor = schoolMinRealm(school);
    if (!open || state.realmIndex < floor) {
      return { ...base, ...mist(open ? floor : Math.max(openingRealm('school'), floor), verse) };
    }
    if (activeSchoolId === id) {
      const { gate, unlocked, missingRealm, missingTrialLabel } = schoolDuelStatus(state);
      const seal = sealed ? '已拓道印' : `试炼 ${state.claimedSchoolTrials.length}/${school.trials.length}`;
      if (gate && unlocked) return { ...base, status: sealed ? '有印 · 可战' : '可叩关', tone: 'gold', priority: 75,
        detail: `${gate.name}守关 · ${seal}`, action: '前往叩关', rumor: `${name}山门已开，${gate.name}候战` };
      const trial = schoolTrialProgress(state, cave).find(t => t.claimable);
      if (trial) return { ...base, status: '试炼可领', action: '回师门', tone: 'gold', priority: 73,
        detail: `${trial.label} · ${seal}`, rumor: `${name}试炼已成，回山领取赏赐` };
      const reason = missingRealm !== null ? `须至${REALMS[missingRealm].name}` : `先过试炼：${missingTrialLabel}`;
      return { ...base, action: '回师门', status: gate ? (sealed ? '道印已拓' : '本门') : sealed ? '通关 · 有印' : '已通关',
        tone: 'jade', priority: 57, detail: gate ? `${gate.name}守关 · ${reason} · ${seal}` : `已过掌门一关 · ${seal}`,
        rumor: gate ? `${gate.name}守关，${reason}` : `${name}诸关尽过，山门为君常开` };
    }
    if (activeSchoolId) return { ...base, detail: `今世已拜入${SCHOOLS[activeSchoolId].name} · ${base.detail}` };
    const { eligible, gates } = schoolAdmission(state, id, cave, attributes);
    if (eligible) return { ...base, status: sealed ? '有印 · 可拜' : '可拜入', tone: 'gold', priority: sealed ? 47 : 58,
      detail: `${verse} · ${sealed ? '已拓道印，可再入门' : '可拜入山门'}`,
      rumor: `${name}递来拜帖，可前往拜师` };
    const gate = gates.find(g => g.current < g.required);
    return { ...base, status: sealed ? '道印已拓' : '待修行',
      detail: gate ? `${verse} · 尚须${GATE_NAMES[gate.id]} ${gate.required}` : verse };
  });
}

function arena(state: GameState): WorldLandmark {
  const base: WorldLandmark = { id: 'arena', kind: 'arena', name: '论道台', x: 680, y: 438, province: '豫州',
    status: '切磋', action: '登台论道', tone: 'jade', locked: false, priority: 36, route: { system: 'arena' },
    detail: '山风拂台，尚待高人。', rumor: '论道台上，来日再会' };
  if (!state.unlockedSystems.includes('arena') || state.realmIndex < ARENA_UNLOCK_REALM) {
    return { ...base, ...mist(openingRealm('arena'), '一帖随风，江湖候君', 1) };
  }
  const field = ARENA_MASTERS.filter(master => arenaMasterUnlocked(state, master.id));
  const unbeaten = field.find(({ id }) => !state.lifeDefeatedMasters.includes(id));
  const crown = field.find(({ id }) => requiresCrownPact(id) && !state.daoEvidence.crownedMasters?.includes(id));
  const rival = unbeaten ?? crown ?? field[0];
  const history = `本世第 ${arenaStandings(state).playerRank} 名 · 历世胜过 ${state.defeatedMasters.length} 人`;
  const offer = unbeaten ? '邀战' : crown ? '邀约争冠' : '邀你再会';
  return { ...base, route: { system: 'arena', opponentId: rival.id },
    status: rival.name, tone: unbeaten || crown ? 'gold' : 'jade', priority: unbeaten || crown ? 43 : 31,
    detail: `${rival.name}${offer} · ${history}`, rumor: `${rival.title}${rival.name}在论道台${offer}` };
}

const SEATS = [{ x: 1060, y: 244 }, { x: 306, y: 539 }, { x: 259, y: 179 }];
const SEAT_NAMES = ['一', '二', '三'];

function messengers(state: GameState) {
  const { slots, notices, urgentNotice } = state.clones;
  const capacity = state.unlockedSystems.includes('clones') ? cloneCapacity(state) : 0;
  const trails: WorldTrail[] = [];
  const points = SEATS.map((to, i): WorldLandmark => {
    const slot = slots[i];
    const name = `分身${SEAT_NAMES[i]}`;
    const id = `clone:${i}`;
    const base: WorldLandmark = {
      ...to, id, kind: 'clone', name, route: { system: 'clones', sheet: `clones:job:${i}` },
      province: '豫州', locked: false, tone: 'ink', status: '待派', action: '安排差事',
      priority: 40, detail: '静候差遣，可护炉、扫塔或游历。', rumor: `${name}闲坐山中，可遣往远方`,
    };
    if (i >= capacity) return { ...base, ...mist(i === 2 ? 6 : openingRealm('clones'),
      i === 2 ? '道忆亦能唤醒此身' : '分一缕元神，赴千里山河', i === 0 ? 1 : 0) };
    if (slot.job === 'idle') return base;
    if (slot.job === 'furnace') return { ...base, status: '护炉', tone: 'jade', priority: 30,
      detail: '坐镇丹房，代掌火候。', rumor: `${name}正守丹炉，火候平稳` };
    const remain = jobRemaining(state, slot);
    if (remain === null) return { ...base, status: '待拓印', priority: 50,
      detail: '先往锁妖塔拓印战绩，再行扫荡。', rumor: `${name}候在塔下，尚待拓印` };
    const travel = slot.job === 'travel';
    const location = journeyLocation(slot, i);
    const eta = formatDuration(remain);
    if (travel) trails.push({ id, from: HOME, to, progress: Math.min(1, slot.progressSec / CLONE_JOBS.travel.seconds), active: true, destination: journeyDestination(i) });
    return { ...base, province: travel ? location : '豫州', status: travel ? `赴${journeyDestination(i)}` : '扫塔',
      tone: 'jade', priority: travel ? 60 : 41, action: '看差事',
      detail: `${travel ? '行至' : '驻守'}${location} · ${eta}后回报`, rumor: `${name}在${location}，${eta}后回报` };
  });
  // Letters belong to the travelling party, not to an inferred sender.
  const rescue = state.rescueEvent?.source === 'clones';
  const count = notices.length + Number(!!urgentNotice) - Number(rescue && notices.some(item =>
    state.rescueEvent?.source === 'clones' && state.rescueEvent.serial === item.serial));
  const first = urgentNotice ?? notices[0];
  if (capacity && (rescue || first)) {
    const title = rescue ? '断潮古渡' : JOURNEY_MAP[first.eventId].name;
    points.push({ x: 953, y: 506, id: 'clone:letters', kind: 'clone', province: '徐州',
      name: rescue ? '古渡求援' : '游历信札', status: rescue ? '遇险' : urgentNotice ? '黑市急信' : `未拆 ${count}`,
      action: rescue ? '前往救场' : '拆信', detail: rescue ? '劫修封渡，游历分身正待驰援。' : `${title} · 尚有 ${count} 封未拆`,
      rumor: rescue ? '断潮古渡遇险，游历分身正待驰援' : `${title}来信，有 ${count} 封信札未拆`,
      priority: rescue ? 99 : urgentNotice ? 89 : 79, locked: false, tone: rescue ? 'red' : 'gold',
      route: { system: 'clones', sheet: 'clones:letters' } });
  }
  return { points, trails };
}

export function filteredLandmarks(landmarks: WorldLandmark[], filter: WorldFilter) {
  if (filter === 'all') return landmarks;
  return landmarks.filter(({ route }) => route.system === filter || (filter === 'school' && route.system === 'arena'));
}

export function focusLandmark(landmarks: WorldLandmark[], filter: WorldFilter = 'all'): WorldLandmark {
  const choices = filteredLandmarks(landmarks, filter);
  return choices.reduce((best, point) => point.priority > best.priority ? point : best, choices[0] ?? landmarks[0]);
}

// Use only simulation time from the snapshot. No wall-clock interpolation:
// pausing, resuming and a changed speed are already reflected by the engine.
export function projectWorld(state: GameState) {
  const { points, trails } = messengers(state);
  const landmarks = [home(state), ...fronts(state), ...schools(state), arena(state), ...points];
  return { landmarks, trails, news: focusLandmark(landmarks) };
}
