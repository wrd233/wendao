import type { GameState } from '../../types/game';
import { PaintCadence } from '../../utils/powerProfile';
import type { sectWatch } from './sectWatch';
import { CURIO_MAP, type CurioId } from '../../data/curios';
import { PILL_MAP } from '../../data/pills';
import {
  RTS_DAO_AUTHORITIES,
  RTS_DOCTRINES,
  RTS_FORGE,
  RTS_HOLY_BUILDINGS,
  RTS_SECT_SEALS,
  RTS_SUPPLY_EFFECTS,
  daoAuthorities,
  rtsMap,
  type RtsDoctrineId,
  type RtsMapId,
  type RtsRivalSectId,
  type RtsRoot,
  type RtsSideBuild,
  type RtsZoneKind,
} from '../../data/sectRts';
import { describeRelicBaseEffect, rtsRelicSoul } from '../../data/sectRtsRelics';
import { RIVAL_BY_ID } from '../../data/sectRivals';
import type { RtsDrillId } from '../../data/sectRtsDrills';
import type { RtsBattle, SectRtsOutcome } from '../../engine/sectRtsEngine';

export const DAO_TIER_NUMERAL = ['', '一', '二', '三', '四', '五', '六', '七'] as const;

export const DAO_TIER_TITLES: readonly string[] = [
  '',
  '入门 · 分身寻脉',
  '精通 · 开山立庭',
  '大师 · 授业演阵',
  '宗师 · 九州大比',
  '大宗师 · 祖脉争锋',
  '无上大宗师 · 英灵成林',
  '尊者 · 万宗之祖',
];

export const RIVAL_SHORT_NAMES: Record<RtsRivalSectId, string> = {
  chixiao: '赤霄',
  houtu: '重山',
  qinglan: '青岚',
  guichao: '归潮',
  yaowang: '药王',
  youming: '幽冥',
  taixuan: '太玄',
};

export const RIVAL_STAGE_TITLES = ['外山门', '内护阵', '祖师殿'] as const;

export const AUTHORITY_META: readonly { key: keyof typeof RTS_DAO_AUTHORITIES; tier: number; label: string; desc: string }[] = [
  { key: 'allowReforge', tier: 2, label: '营垒重铸', desc: '营↔塔↔炉互转' },
  { key: 'allowIntel', tier: 2, label: '军情详录', desc: '显露敌宗流派与天象' },
  { key: 'allowRally', tier: 3, label: '多跳援兵', desc: '满 70% 自动接力补给' },
  { key: 'allowDoctrine', tier: 3, label: '流派赐宝', desc: '激活授业兵法与法宝器效' },
  { key: 'allowSectSeal', tier: 4, label: '宗印战备', desc: '解锁宗印 与战备军需' },
  { key: 'allowDeputy', tier: 5, label: '英灵副帅', desc: '祖庭英灵随征双帅光环' },
  { key: 'allowHolyBuild', tier: 6, label: '四阶圣筑', desc: '满级营/塔/炉升炼圣筑' },
  { key: 'allowSovereign', tier: 7, label: '尊者天域', desc: '瞬传·开局金钟·万宗号令' },
];

export const ZONE_META: Record<RtsZoneKind, { name: string; effect: string; color: string; shortTag: string }> = {
  fire_vein: { name: '赤火脉区', effect: '移速 +20% / 据点防 −10%', color: '#f48e79', shortTag: '赤火脉' },
  frost_mist: { name: '寒雾脉区', effect: '移速 −15% / 香火凝聚 +25%', color: '#7cc7e8', shortTag: '寒雾脉' },
  metal_vein: { name: '庚金脉区', effect: '炉攻与合围伤害 +10%', color: '#e8d49c', shortTag: '庚金脉' },
  fertile_soil: { name: '沃土脉区', effect: '兵营产兵 +12%', color: '#7cd69f', shortTag: '沃土脉' },
  thunder_ridge: { name: '劫雷脊区', effect: '每 28 秒 劫雷劈击区内最高兵点 −18%', color: '#c49bff', shortTag: '劫雷脊' },
};

export const DOCTRINE_DETAIL: Record<RtsDoctrineId, { summary: string; sealTip: string; counter: string }> = {
  blitz: {
    summary: '夺点掠 18 香火并周边加速；破升阶/重铸中敌点 +35% 伤害',
    sealTip: '赤霄战旗：指定区域己军 6 秒 移速 +40%、破城 +25%，并打断敌吟唱',
    counter: '克生生不息 · 忌铁壁炉阵',
  },
  fortress: {
    summary: '塔关防 +12%；转塔/炉省兵 20%、省时 35%；4 兵触发固守蓄意并回 15 香火',
    sealTip: '山河镇岳：选定己点及相邻一跳己点张开 4.5 秒 护盾并各回 6 兵',
    counter: '克焚城快攻 · 忌万剑合围',
  },
  flank: {
    summary: '合围窗延至 3.0 秒；合围破防额外令目标失防停火 2.5 秒',
    sealTip: '万剑天幕：最近 3 座己点无消耗各发 6 兵剑影同步合围目标敌点',
    counter: '克铁壁炉阵 · 忌玄冰神通',
  },
  arcane: {
    summary: '悲愿回能 +25%；神坛香火 +1/秒；双技命中敌点附 4.5 秒 蚀脉减产减速',
    sealTip: '玄溟禁域：冻结目标敌方大片区域 3.5 秒，并抽走 30 香火转归我方',
    counter: '克万剑合围 · 忌生生不息',
  },
  bloom: {
    summary: '兵营上限 +12%；援兵周期缩至 2.2 秒；一息护脉额外反补 20% 驻军',
    sealTip: '青木祖林：全图己营 5 秒 产兵翻倍，祖庭召回近 8 秒 阵亡兵力的 25%',
    counter: '克玄冰神通 · 忌焚城快攻',
  },
};

export const DEPUTY_AURA_TEXT: Record<RtsRoot, string> = {
  fire: '异系光环 · 全军移速 +8%',
  metal: '异系光环 · 合围倍率 +0.10',
  earth: '异系光环 · 升阶重铸省兵 12%',
  water: '异系光环 · 己方守御 +7%',
  wood: '异系光环 · 兵营产兵 +6%',
};

export const VEIN_ADVICE: Readonly<Record<string, string>> = {
  jade_spring: '江分东西三桥贯通，练好双路扫掠合围与守桥节奏即可稳胜。',
  ember_valley: '赤火脉区利于快攻抢炉，切忌开局裸升三阶营，宜先争峡心三剑炉或架塔防突。',
  bamboo_glen: '勿陪药王谷纯比产兵，抢下岛心高兵剑炉以质量压破竹海防线。',
  misty_ford: '寒雾区神坛聚香火极快，须抢控河岸神坛并分散渡江，防敌高频冰封。',
  dragon_crown: '南北绝壁双关锁喉，切忌单路硬撞；善用重铸转炉与破甲合围拆关。',
  eastern_tide: '留意三座潮汐断桥的 5 秒涨潮倒计时，趁退潮突袭神坛、涨潮前撤离。',
  western_gold: '庚金脉区剑炉与合围收益叠加，青岚善多路齐发，宜抢炉并用控场拆其合围节奏。',
  vermilion_steppe: '开阔火原无险可守，必须前压抢占中央灵泉喷涌，以攻代守破其快攻。',
  cloud_seat: '六座云台神坛令香火如潮，留意双技与宗印对轰节拍，借悲愿打反手连招。',
  thunder_ridge: '双祖庭外圈包夹中央重堡，开启援兵线汇兵双翼，并及时调兵避开 28 秒 劫雷。',
  nine_horizons: '四座虚空传送阵直插腹地，既要看守通往祖庭的阵眼，也可借传送奇袭敌炉。',
  emerald_abyss: '中央妖巢每 42 秒 劫掠总兵最高者，切忌盲目囤兵龟缩，应控节奏精准斩首夺泉。',
  broken_tide: '三方鼎立切忌两面树敌，先借潮汐稳守一翼、坐观虎斗，待两强相耗后收割中炉。',
  sword_grave_rift: '敌宗已筑六阶「诛仙剑阁」，须先以破甲停塔或多路合围拔除圣筑再推祖庭。',
  nether_crossroads: '三方混战叠加双向传送与妖巢反噬，以援兵线维系多线兵力，攒满宗印一锤定音。',
  taixuan_apex: '太玄尊者坐拥全权柄与开局护宗金钟，先绕避金钟抢灵泉，渡过万宗号令后再合围祖殿。',
};

export interface DrillPresentation {
  mapId: RtsDrillId;
  ordinal: string;
  title: string;
  tag: string;
  objective: string;
  stageGuide: string;
}

export const DRILL_PRESENTATION: Record<RtsDrillId, DrillPresentation> = {
  drill_flank: {
    mapId: 'drill_flank',
    ordinal: '试一',
    title: '双翼合围',
    tag: '扫掠破防',
    objective: '按住一营滑过另一营，双路同步合围击破敌方重关。',
    stageGuide: '第一试 · 按住一营滑过另一营，一笔拖向敌关触发「合围破防」',
  },
  drill_forge: {
    mapId: 'drill_forge',
    ordinal: '试二',
    title: '炉火铸锋',
    tag: '重铸质变',
    objective: `点选后排双营「转炉」铸成两座炼剑炉，再借 +${Math.round(RTS_FORGE.attack[2] * 100)}% 破城以少胜多。`,
    stageGuide: '第二试 · 轻点两座后排兵营选「转炉」铸双剑炉，随后合兵破关',
  },
  drill_recapture: {
    mapId: 'drill_recapture',
    ordinal: '试三',
    title: '一息护脉',
    tag: '保阶蓄意',
    objective: '硬守三阶前营触发「固守蓄意」，或在失守 1 秒内反夺触发「一息护脉」保住三阶。',
    stageGuide: '第三试 · 及时支援前营硬守蓄意，或在失守 1 秒内反夺触发「一息护脉」',
  },
  drill_lament: {
    mapId: 'drill_lament',
    ordinal: '试四',
    title: '悲愿逆转',
    tag: '绝境双技',
    objective: '借 0 战意 2.6× 悲愿速攒香火，连施「玄冰」与「沧澜」完成逆转夺关。',
    stageGuide: '第四试 · 借低战意悲愿速攒香火，连施「玄冰」与「沧澜」反夺关隘',
  },
  drill_rush_punish: {
    mapId: 'drill_rush_punish',
    ordinal: '试五',
    title: '焚营断粮',
    tag: '快攻破贪',
    objective: '趁药王谷开局升阶空虚，发兵并施「炎锋」直扑破营，触发快攻 +35% 破吟唱。',
    stageGuide: '第五试 · 趁敌木营升阶空虚，立刻双路突袭并施「炎锋」破营断粮',
  },
};

export interface MapMutatorTag {
  id: string;
  label: string;
  detail: string;
  tone: 'gold' | 'jade' | 'red' | 'frost' | 'violet';
}

export function describeMapMutators(mapId: RtsMapId): MapMutatorTag[] {
  const map = rtsMap(mapId);
  const tags: MapMutatorTag[] = [];
  const seenZones = new Set<RtsZoneKind>();
  for (const zone of map.mutators?.zones ?? []) {
    if (seenZones.has(zone.kind)) continue;
    seenZones.add(zone.kind);
    const meta = ZONE_META[zone.kind];
    const tone = zone.kind === 'fire_vein' ? 'red'
      : zone.kind === 'frost_mist' ? 'frost'
      : zone.kind === 'metal_vein' ? 'gold'
      : zone.kind === 'fertile_soil' ? 'jade' : 'violet';
    tags.push({ id: `zone-${zone.kind}`, label: meta.name, detail: meta.effect, tone });
  }
  if (map.mutators?.tideBridges?.length) {
    tags.push({ id: 'tide', label: '潮汐断桥', detail: '22 秒 通行 / 10 秒 涨潮封断（封前 5 秒 预警）', tone: 'frost' });
  }
  if (map.mutators?.spiritSurges?.length) {
    tags.push({ id: 'surge', label: '灵泉喷涌', detail: '每 36 秒 喷涌，归属或首夺得 +18 兵与 +25 香火', tone: 'gold' });
  }
  if (map.mutators?.demonNests?.length) {
    tags.push({ id: 'nest', label: '妖巢反噬', detail: '每 42 秒 劫掠总兵最高者最薄弱前营', tone: 'violet' });
  }
  if (map.portals?.length) {
    tags.push({ id: 'portal', label: '古阵传送', detail: '占领传送阵可无视剑塔直插敌后', tone: 'violet' });
  }
  const holyKinds = [...new Set(map.nodes.map((n) => n.holy).filter(Boolean))];
  if (holyKinds.length > 0) {
    const names = holyKinds.map((k) => RTS_HOLY_BUILDINGS[k!].name).join('、');
    tags.push({ id: 'holy', label: '四阶圣筑', detail: `战场预置 ${names}`, tone: 'gold' });
  }
  return tags;
}

export function describeRelicEffect(relic: RtsSideBuild['relicEffect']): string {
  if (!relic) return '未赐真身法宝';
  const base = describeRelicBaseEffect(relic);
  const soul = relic.relicId ? rtsRelicSoul(relic.relicId) : null;
  if (!soul) return base;
  const sigTag = relic.signatureActive
    ? ` ★专武共鸣${relic.awakened ? '（觉醒+25%）' : ''}：${soul.signatureDesc}`
    : soul.signatureDesc
      ? `（配${RTS_DOCTRINES[soul.doctrine!].name}触发专武）`
      : '';
  return `${base}；【${soul.name}】${soul.soulDesc}${sigTag}`;
}

export function describeSupplyEffect(supply: RtsSideBuild['supplyEffect']): string {
  if (!supply) return '未配战备军需';
  if (supply.kind === 'curio') {
    const name = CURIO_MAP[supply.id as CurioId]?.name ?? supply.id;
    switch (supply.id) {
      case 'vein_globe': return `${name} · 首占中立点省 ${Math.round(RTS_SUPPLY_EFFECTS.vein_globe.captureDiscount * 100)}% 兵`;
      case 'incense_tablet': return `${name} · 开局宗气 +${RTS_SUPPLY_EFFECTS.incense_tablet.sectQi}`;
      case 'sect_compass': return `${name} · 传送与援兵提速 ${Math.round(RTS_SUPPLY_EFFECTS.sect_compass.logisticsSpeed * 100)}%`;
      case 'ancestral_focus': return `${name} · 英灵副帅光环 +${Math.round(RTS_SUPPLY_EFFECTS.ancestral_focus.deputyStrength * 100)}%`;
      default: return name;
    }
  }
  const pill = PILL_MAP[supply.id];
  const base = pill?.basePillId ?? pill?.id;
  const isAtk = base === 'battle_fury' || base === 'battle_pierce' || base === 'battle_wind';
  const name = pill?.name ?? supply.id;
  return isAtk
    ? `${name} · 开局 20 秒 全军破城增威`
    : `${name} · 前 25 秒 首遇袭触发 3 秒 护盾`;
}

export function unlockedAuthoritiesSummary(fromTier: number, toTier: number): string {
  const gained = AUTHORITY_META.filter((a) => a.tier > fromTier && a.tier <= toTier).map((a) => a.label);
  return gained.length > 0 ? gained.join('、') : `宗${DAO_TIER_NUMERAL[toTier] ?? toTier}全权柄`;
}

export function rivalShortName(sectId?: RtsRivalSectId, fallbackName?: string): string {
  if (sectId && RIVAL_SHORT_NAMES[sectId]) return RIVAL_SHORT_NAMES[sectId];
  if (fallbackName) return fallbackName.slice(0, 2);
  return '敌宗';
}

export function daoTierBadge(tier: number): string {
  return `宗${DAO_TIER_NUMERAL[tier] ?? tier}`;
}

export interface BattleReview {
  lines: string[];
  drillSuggestion?: { id: RtsDrillId; label: string };
}

export function buildBattleReview(battle: RtsBattle, outcome: SectRtsOutcome): BattleReview {
  const { telemetry } = outcome;
  const playerTier = battle.sides.player.daoTier;
  const enemyTier = battle.sides.enemy.daoTier;
  const sealName = RTS_SECT_SEALS[battle.sides.player.doctrine].name;

  if (outcome.won) {
    if (battle.drill) {
      return { lines: [`演武《${battle.drill.name}》圆满通关，历时 ${outcome.clearSec.toFixed(1)} 秒，此法已可融会实战。`] };
    }
    if (telemetry.daoGap >= 1) {
      return {
        lines: [
          `以宗道${DAO_TIER_NUMERAL[playerTier] ?? playerTier}阶逆伐${DAO_TIER_NUMERAL[enemyTier] ?? enemyTier}阶强敌，全场合围 ${telemetry.flankCount} 次${telemetry.recaptureCount > 0 ? `、一息护脉 ${telemetry.recaptureCount} 次` : ''}，尽显宗主兵法造诣！`,
        ],
      };
    }
    if (telemetry.flankCount >= 2) {
      return { lines: [`全场打出 ${telemetry.flankCount} 次合围破防，多路合击如破竹之势。`] };
    }
    if (telemetry.sectSealCast >= 1) {
      return { lines: [`宗印「${sealName}」施展得当，一举奠定夺脉胜局。`] };
    }
    if (telemetry.maxForges >= 2) {
      return { lines: [`借 ${Math.round(telemetry.maxForges * 10) / 10} 座炼剑炉质量压制，稳步蚕食收复全脉。`] };
    }
    if (telemetry.recaptureCount >= 1) {
      return { lines: [`关键节点触发 ${telemetry.recaptureCount} 次一息护脉保住阶位，反手稳操胜券。`] };
    }
    return { lines: [`调度有度，历时 ${outcome.clearSec.toFixed(1)} 秒收复此脉，山门威名更盛。`] };
  }

  if (battle.drill) {
    return {
      lines: [DRILL_PRESENTATION[battle.drill.mapId].stageGuide],
    };
  }

  const lines: string[] = [];
  let drillSuggestion: BattleReview['drillSuggestion'];
  const push = (text: string, drill?: { id: RtsDrillId; label: string }) => {
    if (lines.length < 2) lines.push(text);
    if (!drillSuggestion && drill) drillSuggestion = drill;
  };

  if (telemetry.flankCount === 0) {
    const mult = battle.sides.player.root === 'metal' ? '1.45×' : '1.28×';
    push(
      `本局未触发合围破防——连划多营齐发可享最高 ${mult} 破城伤害。`,
      { id: 'drill_flank', label: '去练《双翼合围》' },
    );
  }
  if (telemetry.enemyMaxForges - telemetry.maxForges >= 2) {
    const enemyForges = Number(telemetry.enemyMaxForges.toFixed(1));
    push(
      `敌方借 ${enemyForges} 座炼剑炉形成质量碾压，下局宜优先抢炉或后排转炉。`,
      { id: 'drill_forge', label: '去练《炉火铸锋》' },
    );
  }
  if (telemetry.earlyCampUpgradesPunished > 0) {
    push(
      '开局升阶期被敌方快攻抓破防线，可先占剑塔或稳住前线兵力再升阶。',
      { id: 'drill_rush_punish', label: '去练《焚营断粮》' },
    );
  }
  if (telemetry.daoGap >= 1) {
    const auths = unlockedAuthoritiesSummary(playerTier, enemyTier);
    push(`敌宗高出 ${telemetry.daoGap} 阶宗道权柄（${auths}），可精修宗道解锁对应权柄，或换克制流派再战。`);
  }
  if (lines.length === 0) {
    if (telemetry.skillsCast === 0) {
      push(
        '本局未施展主帅神通——低战意时悲愿会高速积攒香火，宜果断连招翻盘。',
        { id: 'drill_lament', label: '去练《悲愿逆转》' },
      );
    } else {
      push(
        '此战无损。可借一息护脉保住高级营垒，或开启援兵线稳固前线再图反扑。',
        { id: 'drill_recapture', label: '去练《一息护脉》' },
      );
    }
  }

  return { lines, drillSuggestion };
}

export function rivalOpeningQuote(battle: RtsBattle): { sect: string; commander: string; color: string; quote: string } | null {
  const enemy = battle.sides.enemy;
  if (!enemy.sectId) return null;
  const profile = RIVAL_BY_ID[enemy.sectId];
  return {
    sect: profile.name,
    commander: profile.commander,
    color: profile.color,
    quote: profile.opening,
  };
}

export function sideUnlockedAuthorities(tier: number) {
  const auth = daoAuthorities(tier);
  return AUTHORITY_META.filter((item) => auth[item.key]);
}

export function doctrineName(id: RtsDoctrineId): string {
  return RTS_DOCTRINES[id].name;
}

type Progress = Pick<GameState, 'sect' | 'sectRts' | 'daoTiers'>;
export type SectOpening = 1 | 2 | 3;

// Current-life evidence only. A vein won, handed over as a wager and won
// back counts once. Neither past lives nor the sandbox open the real halls.
export function sectDisclosure({ sect, sectRts, daoTiers }: Progress) {
  const founded = !!sect.name;
  const won = new Set([...sect.controlledVeins, ...sectRts.firstClearedVeins]);
  const tier: SectOpening = !founded ? 1 :
    won.size >= 2 || (daoTiers.sect_court ?? 0) >= 3 ? 3 : won.size ? 2 : 1;
  return { founded, tier, firstVein: tier === 2 ? sect.controlledVeins[0] : undefined };
}

// Never hold up a rescue, a pending duel, or an existing quest to teach a lesson.
export function sectFocus(tier: SectOpening, watch: ReturnType<typeof sectWatch>, offerPractice: boolean) {
  if (watch.urgent || watch.sheet === 'sect:tournament' || watch.sheet === 'sect:expedition') return 'watch';
  if (tier === 1 && offerPractice) return 'rehearse';
  if (watch.sheet === 'sect:disciples') return 'recruit';
  return tier === 1 && watch.veinId ? 'march' : 'watch';
}

const reportKey = 'wendao:sect:first-vein:v1';
export function firstVeinLetter(s: Pick<GameState, 'idleClock' | 'lastSavedAt' | 'reincarnationCount' | 'ascensionCount' | 'lives'>) {
  // Before a legacy file's first positive tick, use the exact seed that
  // offlineEngine.produce will persist. Autosaves must never move this mark.
  const id = [s.idleClock?.seed ?? (s.lastSavedAt >>> 0), s.reincarnationCount, s.ascensionCount, s.lives?.start ?? 1].join('.');
  let read = false;
  try { read = localStorage.getItem(reportKey) === id; } catch { /* A private window may refuse all storage. */ }
  return {
    hasRead: () => read,
    dismiss() {
      if (read) return;
      read = true;
      try { localStorage.setItem(reportKey, id); } catch { /* A reminder is not a game save. */ }
    },
  };
}

// A device-level reading mark, independent of all characters and cloud saves.
const KEY = 'wendao:sect-lesson:v1';
let remembered = false;

export function hasSectRtsTutorialMark() {
  try { return remembered || localStorage.getItem(KEY) === '1'; }
  catch { return remembered; }
}

export function rememberSectRtsTutorial() {
  remembered = true;
  try { localStorage.setItem(KEY, '1'); }
  catch { /* A private window may only keep the mark while this tab lives. */ }
}

interface FrameHost {
  requestAnimationFrame(callback: FrameRequestCallback): number;
  cancelAnimationFrame(handle: number): void;
}

interface FrameWork {
  covered: () => boolean;
  wake: () => void;
  frame: (now: number, paint: boolean) => void;
}

// The board can be behind either a browser tab or the rehearsal dialog.
// Only draw cadence depends on the power preference; the engine always gets
// the original frame timestamp. A stale, already dispatched callback is inert.
export class SectRtsFrames {
  private readonly cadence = new PaintCadence();
  private request: number | null = null;
  private generation = 0;

  constructor(private host: FrameHost, private work: FrameWork) {}

  sync() {
    if (this.work.covered()) {
      this.stop();
      return;
    }
    if (this.request !== null) return;
    this.cadence.reset();
    this.work.wake();
    const generation = ++this.generation;
    const run = (now: number) => {
      if (this.generation !== generation) return;
      if (this.work.covered()) {
        this.stop();
        return;
      }
      this.work.frame(now, this.cadence.due(now));
      if (this.generation === generation) this.request = this.host.requestAnimationFrame(run);
    };
    this.request = this.host.requestAnimationFrame(run);
  }

  stop() {
    this.generation++;
    if (this.request !== null) this.host.cancelAnimationFrame(this.request);
    this.request = null;
  }
}
