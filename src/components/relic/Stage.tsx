import { useEffect, useMemo, useRef, useState } from 'react';
import { Gift, Lock, RotateCcw, ScrollText, Sparkles, Swords } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import type { RelicSlot } from '../../data/gearSets';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { battlePower } from '../../engine/arenaRules';
import { readCofferEvolutionView } from '../../engine/cofferEvolutionEngine';
import { COMBAT_FORMS, relicCombatForm, resolveCombatForm } from '../../engine/combat/combatForm';
import { equipmentDisclosure } from '../../engine/equipmentDisclosure';
import { mechanismSummary, relicMechanism } from '../../engine/gearMechanisms';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { weaponDamageRatio } from '../../engine/natalCraft/growth/battle';
import {
  enhanceBonusFor,
  enhanceCapFor,
  enhanceStepDelta,
  isEnhanceMilestone,
  nextEnhanceMilestone,
  trainingPrice24,
} from '../../engine/natalCraft/growth/training';
import { applyLifetime } from '../../engine/natalCraft/lifetime/actions';
import { body23 } from '../../engine/natalCraft/lifetime/core';
import { previewRelicEnhanceDelta, previewRelicEquipDelta, previewRelicStarUpDelta } from '../../engine/powerDeltaPreview';
import { trainWeapon } from '../../engine/progressionEconomy/investment';
import { getEffectiveCapsWithDao } from '../../engine/realmCapEngine';
import { readResonanceView } from '../../engine/resonanceEngine';
import { isSectRelicGifted } from '../../engine/sectLegacyEngine';
import * as api from '../../store/natalCraft';
import { useWorldStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';
import { emitJuiceFly, emitPowerBanner } from '../gameUi/GameJuice';
import { ItemMark } from '../ItemMark';
import { journey } from '../journeySession';
import { witness } from '../layout/lessonBridge';
import { useSceneUi } from '../layout/SceneUi';
import { useVisitedAssets } from '../layout/useVisitedAssets';
import { patchOpening, useOpening } from '../opening';
import { stoneBudget, useWallet } from '../shell/wallet';
import { Action, JadeControl, JadeLedger, ObjectSlot, OneLine, SilkScroll, type ObjectGrade } from '../system';
import { InvestmentReading } from './InvestmentReading';
import { grades, nextRelic } from './NextRelic';
import { Portrait } from './Portrait';
import { explain, mark as originalMark, nameOf, source, stateOf, type Piece } from './reading';
import { bodyTrait } from './Smith';
import '../../styles/scenes/armory.css';

const SLOT_LABELS: Record<RelicSlot | 'natal', string> = {
  weapon: '主兵',
  artifact: '法器',
  armor: '法衣',
  natal: '本命',
  ornament: '佩饰',
};

const EVOLUTION = {
  flying_sword: ['御剑', '飞剑往返', '分影双弧', '万剑剑阵', '飞剑折返时多飞出 2 道剑气，同目标只吃 1 次伤害'],
  heavy_melee: ['重刀', '横扫重劈', '护身反震', '山河镇压', '重劈命中后 1 秒内减伤 35%，并反震一次'],
} as const;

const gradeOf = (piece: Piece): ObjectGrade => {
  const r = RELIC_MAP[piece.species]?.rarity;
  if (r === 'mythic' || r === 'epic' || r === 'rare') return r;
  return 'common';
};

const rarityKey = (piece: Piece) => RELIC_MAP[piece.species].rarity;
const bamboo = 'relic_wooden_sword';

function starGlyphs(stars: number): string {
  const s = Math.max(1, Math.min(5, stars));
  return '★'.repeat(s) + '☆'.repeat(5 - s);
}

export default function Stage({
  inspect,
  library,
  openTechniques,
}: {
  inspect?: (id: string) => void;
  library?: (slot: RelicSlot, empty?: boolean) => void;
  openTechniques?: () => void;
}) {
  const { memory, navigateTo, guide, openSheet } = useSceneUi();
  useVisitedAssets();
  const state = useWorldStore();
  const wallet = useWallet();
  const book = api.listOriginals23();
  const disclosure = equipmentDisclosure(state);
  const incoming = useOpening().inspectId;

  const [choice, pick] = useState<string | undefined>(
    () => memory.current.get('exact-original') as string | undefined,
  );
  useEffect(() => {
    if (!incoming) memory.current.delete('exact-original');
  }, [memory, incoming]);

  useEffect(() => {
    if (!incoming || !RELIC_MAP[incoming]) return;
    const exact = memory.current.get('exact-original');
    const options = book.items.filter((x) => x.species === incoming && x.owner === 'self' && x.phase !== 'absent');
    pick(
      options.find((x) => x.id === exact)?.id ??
        options.find((x) => Object.values(book.slots).includes(x.id))?.id ??
        options[0]?.id,
    );
    patchOpening({ inspectId: undefined });
  }, [incoming, book.items, book.slots, memory]);

  const [note, say] = useState('');
  const [flash, shine] = useState('');
  const [pulse, bumpPulse] = useState(0);
  const [inheritEnhance, setInheritEnhance] = useState(true);
  const [rack, setRack] = useState(false);
  const [wide, setWide] = useState(
    () => (typeof window === 'undefined' ? true : window.matchMedia?.('(min-width: 1024px)').matches ?? false),
  );
  const originRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const screen = window.matchMedia?.('(min-width: 1024px)');
    const layout = () => setWide(!!screen?.matches);
    screen?.addEventListener?.('change', layout);
    return () => screen?.removeEventListener?.('change', layout);
  }, []);
  const [infoOpen, setInfoOpen] = useState(false);
  const [resonanceOpen, setResonanceOpen] = useState(false);
  const [essenceShortPrompt, setEssenceShortPrompt] = useState<{ need: number; have: number } | null>(null);
  const enhanceStreak = useRef({ count: 0, at: 0 });

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => shine(''), 1600);
    return () => clearTimeout(timer);
  }, [flash, pulse]);

  const coffer = useMemo(() => readCofferEvolutionView(state), [state]);
  const resonance = useMemo(() => readResonanceView(state), [state]);
  const trialCandidates = useMemo(() => {
    if (!resonance.unlocked || !state.relicLifetime) return [];
    const seated = new Set(Object.values(state.relicLifetime.slots));
    return state.relicLifetime.items
      .filter(
        (item) =>
          body23(item) &&
          item.form === item.species &&
          RELIC_MAP[item.species]?.slot === 'weapon' &&
          !seated.has(item.id) &&
          state.ownedRelics.includes(item.species) &&
          !isSectRelicGifted(state, item.species),
      )
      .slice(0, 3);
  }, [resonance.unlocked, state]);

  const donorName = useMemo(() => {
    if (!resonance.donorId || !state.relicLifetime) return null;
    const item = state.relicLifetime.items.find((o) => o.id === resonance.donorId);
    return item ? (RELIC_MAP[item.species]?.name ?? item.species) : null;
  }, [resonance.donorId, state.relicLifetime]);

  const current = book.items.find((x) => x.id === book.slots.weapon);
  const o =
    (guide?.anchor === 'gear-enhance' || guide?.anchor === 'read-weapon-quote' ? current : undefined) ??
    book.items.find((x) => x.id === (choice ?? book.contract)) ??
    current ??
    book.items.find((x) => x.nativeSlot === 'weapon' && stateOf(x) === '真品') ??
    book.items[0];

  if (!o) {
    return (
      <div className="wd-scroll-layout" data-ui="v16" data-scene="armory">
        <div className="wd-armory-backdrop" aria-hidden="true">
          <picture>
            <source media="(max-width: 1023px)" srcSet="/art/scene-gear-p.webp" />
            <img src="/art/scene-gear.webp" alt="" className="wd-armory-backdrop-art" draggable={false} />
          </picture>
          <div className="wd-armory-backdrop-veil" />
        </div>
        <div className="wd-scroll-center" style={{ placeItems: 'center', padding: 'var(--wd-space-24)' }}>
          <div className="wd-armory-rail-card" style={{ maxInlineSize: 320, textAlign: 'center' }}>
            <strong className="wd-t4">兵架尚空</strong>
            <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>
              闯锁妖塔或在兵录中寻得法宝后，会陈列于此架上。
            </p>
            <Action tone="battle" size="compact" verb="去看兵录" onIntent={() => library?.('weapon', true)} />
          </div>
        </div>
      </div>
    );
  }

  const { id, species } = o;
  const worn = Object.values(book.slots).includes(id);
  const bound = book.contract === id;
  const owned = stateOf(o) === '真品';
  const mark = (piece: Piece) =>
    originalMark(piece) === '旧藏' &&
    piece.species === bamboo &&
    state.realmIndex < 2 &&
    !state.reincarnationCount &&
    !state.ascensionCount &&
    !piece.bonded &&
    !piece.scars.length
      ? '初佩'
      : originalMark(piece);
  const identity = (x: Piece) => `${nameOf(x)} · ${mark(x)}`;

  const level = o.enhance ?? 0;
  const cap = enhanceCapFor(o, state);
  const atCap = level >= cap;
  const grandWeapon = state.grandTowerScale === 600 && o.nativeSlot === 'weapon';
  const starOpen =
    !grandWeapon || (disclosure.showStarBreakthrough && o.stars < getEffectiveCapsWithDao(state).weaponStarCap);
  const canStarUp = atCap && o.stars < 5 && starOpen;
  const nextEnhanceCost = trainingPrice24('enhance', level + 1).stones;
  const starCost = o.stars < 5 ? trainingPrice24('star', o.stars + 1) : { stones: 0, essence: 0 };
  const budget = stoneBudget(state);

  const weapon = worn && owned && o.nativeSlot === 'weapon';
  const target = Math.min(level + 5, cap);
  let batch = 0;
  let batchCost = 0;
  for (let next = level + 1; next <= target; next++) {
    const cost = trainingPrice24('enhance', next).stones;
    if (batchCost + cost > state.spiritStones) break;
    batchCost += cost;
    batch++;
  }

  const damage = weapon && !atCap ? computeDerivedStats(state).swordDamage : 0;
  const statLabel = weapon ? (grandWeapon ? '飞剑面板' : '飞剑伤害') : o.nativeSlot === 'armor' ? '守势' : '攻势';
  const qualityWeight = 0.14;
  const currentBoostPct = (enhanceBonusFor(level) + (o.quality ?? 0) * qualityWeight) * 100;
  const nextStepPct = !atCap && owned ? enhanceStepDelta(level + 1) * 100 : 0;
  const nextMilestone = !atCap && owned ? nextEnhanceMilestone(level, cap) : null;

  // Same-slot comparison when previewing an unworn candidate
  const equippedInSlot = book.items.find((x) => x.id === book.slots[o.nativeSlot]);
  const equippedEnhance = equippedInSlot?.enhance ?? 0;
  const equippedBoostPct = equippedInSlot
    ? (enhanceBonusFor(equippedEnhance) + (equippedInSlot.quality ?? 0) * qualityWeight) * 100
    : 0;
  const canTransfer = !worn && owned && !!equippedInSlot && equippedEnhance > level;
  const change = !worn && owned
    ? applyLifetime(state, { kind: 'equip', id, inheritEnhance: canTransfer && inheritEnhance })
    : null;
  const previewState = change?.ok ? { ...state, ...change.patch } : null;
  const previewUnwornLevel = previewState?.relicLifetime?.items.find(x => x.id === id)?.enhance ?? level;
  const transferTo = previewUnwornLevel;
  const transferRefund = previewState ? previewState.spiritStones - state.spiritStones : 0;
  const previewUnwornBoostPct = (enhanceBonusFor(previewUnwornLevel) + (o.quality ?? 0) * qualityWeight) * 100;

  const isCompareMode = !worn && owned;

  const unwornCompare =
    previewState && o.nativeSlot === 'weapon'
      ? (() => {
          const beforeStats = computeDerivedStats(state);
          const afterStats = computeDerivedStats(previewState);
          return {
            beforeDamage: Math.round(beforeStats.swordDamage),
            afterDamage: Math.round(afterStats.swordDamage),
            beforeSpeed: beforeStats.swordAttackSpeed,
            afterSpeed: afterStats.swordAttackSpeed,
          };
        })()
      : null;

  // Build explicit Gain (实得) and Loss (失去) lists so losses are NEVER hidden behind total combat power
  const compareGains: string[] = [];
  const compareLosses: string[] = [];
  if (isCompareMode && previewState) {
    if (unwornCompare) {
      const dmgDiff = unwornCompare.afterDamage - unwornCompare.beforeDamage;
      if (dmgDiff > 0) compareGains.push(`飞剑伤害 +${formatNumber(dmgDiff)}（→ ${formatNumber(unwornCompare.afterDamage)}）`);
      else if (dmgDiff < 0) compareLosses.push(`飞剑伤害 ${formatNumber(dmgDiff)}（→ ${formatNumber(unwornCompare.afterDamage)}）`);

      const spdDiff = unwornCompare.afterSpeed - unwornCompare.beforeSpeed;
      if (spdDiff > 0.005) compareGains.push(`攻速 +${spdDiff.toFixed(2)}（→ ${unwornCompare.afterSpeed.toFixed(2)}）`);
      else if (spdDiff < -0.005) compareLosses.push(`攻速 ${spdDiff.toFixed(2)}（→ ${unwornCompare.afterSpeed.toFixed(2)}）`);
    } else if (previewUnwornBoostPct > equippedBoostPct + 0.05) {
      compareGains.push(`${statLabel} +${(previewUnwornBoostPct - equippedBoostPct).toFixed(1)}%`);
    } else if (previewUnwornBoostPct < equippedBoostPct - 0.05) {
      compareLosses.push(`${statLabel} ${(previewUnwornBoostPct - equippedBoostPct).toFixed(1)}%`);
    }

    const oldForm = equippedInSlot ? relicCombatForm(equippedInSlot.species) : null;
    const newForm = relicCombatForm(o.species);
    if (newForm && newForm !== oldForm) {
      compareGains.push(`改用 ${COMBAT_FORMS[newForm].name}`);
      if (oldForm) compareLosses.push(`不再使用 ${COMBAT_FORMS[oldForm].name}`);
    }

    const newMech = relicMechanism(state, o.species);
    const oldMech = equippedInSlot ? relicMechanism(state, equippedInSlot.species) : '';
    if (newMech && newMech !== oldMech) compareGains.push(`特效：${newMech}`);
    if (oldMech && oldMech !== newMech) compareLosses.push(`失去：${oldMech}`);

    if (canTransfer && !inheritEnhance) {
      compareLosses.push(`未移渡原兵 +${equippedEnhance} 级强化`);
    }
    if (equippedInSlot && o.stars < equippedInSlot.stars) {
      compareLosses.push(`星阶 ${equippedInSlot.stars}★ → ${o.stars}★`);
    } else if (equippedInSlot && o.stars > equippedInSlot.stars) {
      compareGains.push(`星阶 ${equippedInSlot.stars}★ → ${o.stars}★`);
    }
  }

  function choose(x: Piece) {
    setEssenceShortPrompt(null);
    shine('');
    say('');
    setRack(false);
    setInfoOpen(false);
    pick(x.id);
    inkSynth.play({ kind: 'draw' });
  }

  function quickEquip() {
    setEssenceShortPrompt(null);
    const beforePower = battlePower(computeDerivedStats(useWorldStore.getState()));
    const live = api.listOriginals23();
    if (!previewState || live.slots[o.nativeSlot] !== equippedInSlot?.id ||
      live.items.find(item => item.id === id)?.enhance !== o.enhance ||
      live.items.find(item => item.id === equippedInSlot?.id)?.enhance !== equippedInSlot?.enhance) {
      say('兵架有变，请重新看过得失再换。');
      return;
    }
    const shouldTransfer = canTransfer && inheritEnhance;
    const action: api.OriginalAction23 = {
      type: 'life',
      action: { kind: 'equip', id, ...(shouldTransfer ? { inheritEnhance: true } : {}) },
    };
    const q = api.previewOriginalAction23(action);
    if (!q.ok) {
      say(explain(q.reason));
      return;
    }
    const r = api.commitOriginalAction23(q.ticket, { deliberate: true });
    if (!r.ok || r.duplicate) {
      say(r.ok ? '已佩戴此器。' : explain(r.reason));
      return;
    }
    journey.bind()({ type: 'decision', id: species, choice: 'equipped' });
    patchOpening({ gear: { id: species, comparison: 'equipped' } });
    const afterPower = battlePower(computeDerivedStats(useWorldStore.getState()));
    if (Math.abs(afterPower - beforePower) >= 1) {
      emitPowerBanner({ delta: afterPower - beforePower, label: '佩剑道行' });
    }
    if (shouldTransfer) {
      inkSynth.playForge();
      if (transferRefund > 0) emitJuiceFly({ kind: 'stones', count: 5 });
      shine(`锋芒移渡 · +${transferTo} ▲`);
      say(
        `已换上 ${nameOf(o)} 并无损移渡锋芒至 +${transferTo}` +
          (transferRefund > 0 ? `（溢退 ${formatNumber(transferRefund)} 灵石）` : ''),
      );
    } else {
      inkSynth.play({ kind: 'draw' });
      shine(`已佩 · ${nameOf(o)}`);
      say(`已换上 ${nameOf(o)}`);
    }
    bumpPulse((n) => n + 1);
  }

  function quickEnhance(steps = 1) {
    setEssenceShortPrompt(null);
    const beforePower = battlePower(computeDerivedStats(useWorldStore.getState()));
    const live = api.listOriginals23();
    if (!Object.values(live.slots).includes(id) || live.items.find(item => item.id === id)?.enhance !== o.enhance) {
      say('实装或强化等级有变，请重新确认。');
      return;
    }
    let lastLevel = level;
    let totalGainPct = 0;
    let hitMilestone = 0;
    let maxCritJump = 0;
    const targeted = steps > 1 && state.grandTowerScale === 600;
    for (let i = 0; i < (targeted ? 1 : steps); i++) {
      const action: api.OriginalAction23 = {
        type: 'growth',
        action: targeted ? trainWeapon(id, level + steps) : { kind: 'enhance', objectId: id },
      };
      const q = api.previewOriginalAction23(action);
      if (!q.ok) {
        if (i === 0) say(explain(q.reason));
        break;
      }
      const r = witness('grow', id, () => api.commitOriginalAction23(q.ticket, { deliberate: true }));
      if (!r.ok || r.duplicate) {
        if (i === 0) say(r.ok ? '已经办过了。' : explain(r.reason));
        break;
      }
      const nextLv = r.receipt?.after ?? api.listOriginals23().items.find((item) => item.id === id)?.enhance;
      if (nextLv == null || nextLv <= lastLevel) break;
      const jump = r.receipt?.critJump ?? Math.max(0, ...(r.receipt?.steps26 ?? []).map((row) => row.critJump ?? 0));
      if (jump > maxCritJump) maxCritJump = jump;
      for (let lv = lastLevel + 1; lv <= nextLv; lv++) {
        totalGainPct = (1 + totalGainPct / 100) * (1 + enhanceStepDelta(lv)) * 100 - 100;
        if (isEnhanceMilestone(lv)) hitMilestone = lv;
      }
      lastLevel = nextLv;
    }
    if (lastLevel > level) {
      const after = computeDerivedStats(useWorldStore.getState());
      if (damage) totalGainPct = (after.swordDamage / damage - 1) * 100;
      const afterPower = battlePower(after);
      if (afterPower - beforePower >= 1) {
        emitPowerBanner({
          delta: afterPower - beforePower,
          label:
            maxCritJump >= 2
              ? '神匠顿悟 · 连跳 +2 级'
              : maxCritJump === 1
                ? '剑鸣大成 · 免费 +1 级'
                : hitMilestone
                  ? `淬锋跃迁 ${hitMilestone} 级`
                  : '强化道行',
        });
      }
      const now = performance.now();
      const streak = now - enhanceStreak.current.at < 2400 ? enhanceStreak.current.count + 1 : 0;
      enhanceStreak.current = { count: streak, at: now };
      if (maxCritJump > 0) {
        inkSynth.playBreakthrough();
        shine(
          maxCritJump >= 2
            ? `神匠顿悟！免费连跳 +2 级 · ${statLabel} +${totalGainPct.toFixed(1)}% ▲`
            : `剑鸣大成！免费多跳 +1 级 · ${statLabel} +${totalGainPct.toFixed(1)}% ▲`,
        );
      } else if (hitMilestone) {
        inkSynth.playForge();
        shine(
          hitMilestone === 5 && weapon && !grandWeapon
            ? '剑锋初开 · 伤害翻倍'
            : `${hitMilestone} 级 淬锋跃迁 · ${statLabel} +${totalGainPct.toFixed(1)}% ▲`,
        );
      } else {
        inkSynth.playChime(streak % 6);
        shine(`${statLabel} +${totalGainPct.toFixed(1)}% ▲`);
      }
      bumpPulse((n) => n + 1);
      const reachedCap = lastLevel >= cap;
      say(
        reachedCap && o.stars < 5 && starOpen
          ? `强化满 ${lastLevel} 级 · 可升星突破至 ${o.stars + 1}★`
          : hitMilestone
            ? `达成 ${hitMilestone} 级淬锋 · ${statLabel} +${totalGainPct.toFixed(1)}%`
            : `强化至 ${lastLevel} / ${cap} 级 · ${statLabel} +${totalGainPct.toFixed(1)}%`,
      );
    }
  }

  function quickStarBreakthrough() {
    if (o.stars >= 5) return;
    if ((state.relicEssence ?? 0) < starCost.essence) {
      setEssenceShortPrompt({ need: starCost.essence, have: state.relicEssence ?? 0 });
      return;
    }
    setEssenceShortPrompt(null);
    const beforePower = battlePower(computeDerivedStats(useWorldStore.getState()));
    const action: api.OriginalAction23 = { type: 'growth', action: { kind: 'star', objectId: id } };
    const q = api.previewOriginalAction23(action);
    if (!q.ok) {
      say(explain(q.reason));
      return;
    }
    const r = api.commitOriginalAction23(q.ticket, { deliberate: true });
    if (!r.ok || r.duplicate) {
      say(r.ok ? '已升星。' : explain(r.reason));
      return;
    }
    const nextStars = r.receipt?.after ?? o.stars + 1;
    const nextCap = enhanceCapFor({ stars: nextStars }, state);
    const afterPower = battlePower(computeDerivedStats(useWorldStore.getState()));
    if (afterPower - beforePower >= 1) {
      emitPowerBanner({ delta: afterPower - beforePower, label: `升星突破 · ${nextStars}★` });
    }
    emitJuiceFly({ kind: 'stones', count: 6 });
    inkSynth.playChime(5);
    shine(`升星突破 · ${nextStars}★ ▲`);
    bumpPulse((n) => n + 1);
    say(`升星突破至 ${nextStars}★ · 强化上限开启至 ${nextCap} 级`);
  }

  const slots = (['weapon', 'artifact', 'armor', 'ornament', 'natal'] as const).filter(
    (slot) =>
      slot !== 'natal' ||
      book.allowedSlots.includes(slot) ||
      state.realmIndex >= 5 ||
      (state.daoTiers.gear_soul ?? 0) >= 3,
  );
  const form = COMBAT_FORMS[resolveCombatForm(state).id];
  const sealsCount = mechanismSummary(state).stamps.length;
  const pieces = book.items.filter((x) => x.nativeSlot === o.nativeSlot && x.owner === 'self' && x.phase !== 'absent');
  const shelfPieces = pieces.filter(item => item.id !== id).slice(0, 2);
  const inspectItem = inspect ?? ((key: string) => openSheet(`gear:relic:${key}`));
  const capStatusLabel =
    grandWeapon && !disclosure.showStarBreakthrough
      ? '过 2-15 启升星'
      : grandWeapon
        ? '本境已满'
        : cap >= 200
          ? '仙阶圆满'
          : cap >= 150
            ? '化神已满'
            : '凡阶圆满 · 化神后再开破限';

  const powerDelta = owned
    ? !worn
      ? previewRelicEquipDelta(state, o.nativeSlot, species)
      : canStarUp
        ? previewRelicStarUpDelta(state, id)
        : !atCap
          ? previewRelicEnhanceDelta(state, id, 1)
          : null
    : null;

  const enhanceRatio = weapon && !atCap ? weaponDamageRatio(state, id, level + 1) : null;
  const hasResonanceAvailable = resonance.unlocked && (Boolean(resonance.donorId) || trialCandidates.length > 0);
  const hasStarterGift = coffer.starterEssence > 0 || coffer.starterReforge > 0;
  const evoForm = relicCombatForm(species);
  const evoDef = evoForm === 'flying_sword' || evoForm === 'heavy_melee' ? EVOLUTION[evoForm] : null;
  const spendsIntoReserve =
    !atCap &&
    !canStarUp &&
    budget &&
    budget.price > 0 &&
    state.spiritStones >= nextEnhanceCost &&
    state.spiritStones - nextEnhanceCost < budget.price;

  // Single priority micro-status line (P04 OneLine)
  const renderOneLine = () => {
    if (note) return <OneLine kind="info" value={note} />;
    if (isCompareMode) {
      return (
        <OneLine
          kind="info"
          value={
            equippedInSlot
              ? `换下后 ${nameOf(equippedInSlot)} 留在行囊，不会分解`
              : `将装入${SLOT_LABELS[o.nativeSlot]}位`
          }
        />
      );
    }
    if (!owned) {
      return <OneLine kind="blocker" value="非本世真身，暂不可佩戴或淬锋" />;
    }
    if (canStarUp) {
      const stoneShort = Math.max(0, starCost.stones - state.spiritStones);
      const essenceShort = Math.max(0, starCost.essence - (state.relicEssence ?? 0));
      if (stoneShort > 0 || essenceShort > 0) {
        return (
          <OneLine
            kind="blocker"
            value={
              essenceShort > 0
                ? `升星还差 ${formatNumber(essenceShort)} 器魄`
                : `升星还差 ${formatNumber(stoneShort)} 灵石`
            }
            reason={`需 ${formatNumber(starCost.stones)} 石 · ${formatNumber(starCost.essence)} 魄`}
          />
        );
      }
      return (
        <OneLine
          kind="progress"
          value={`可升至 ${o.stars + 1}★`}
          reason={`上限开至 ${enhanceCapFor({ species: o.species, stars: o.stars + 1 }, state)} 级`}
        />
      );
    }
    if (atCap) {
      return <OneLine kind="info" value={capStatusLabel} />;
    }
    if (state.spiritStones < nextEnhanceCost) {
      return (
        <OneLine
          kind="blocker"
          value={`强化 +1 还差 ${formatNumber(Math.ceil(nextEnhanceCost - state.spiritStones))} 灵石`}
          reason={`需 ${formatNumber(nextEnhanceCost)} 石`}
        />
      );
    }
    if (spendsIntoReserve && budget) {
      const missingAfter = budget.price - (state.spiritStones - nextEnhanceCost);
      return (
        <OneLine
          kind="risk"
          value={`用 ${formatNumber(nextEnhanceCost)} 石 · 还剩 ${formatNumber(state.spiritStones - nextEnhanceCost)}`}
          reason={`破境前需补 ${formatNumber(missingAfter)} 石`}
        />
      );
    }
    return (
      <OneLine
        kind="progress"
        value={
          enhanceRatio && damage > 0
            ? `${statLabel} ${formatNumber(Math.round(damage))} → ${formatNumber(Math.round(damage * enhanceRatio))} (+${Math.round((enhanceRatio - 1) * 1000) / 10}%)`
            : powerDelta?.deltaPower
              ? `战力 ${formatNumber(powerDelta.beforePower)} → ${formatNumber(powerDelta.afterPower)}`
              : `${statLabel} ${currentBoostPct.toFixed(1)}% → ${(currentBoostPct + nextStepPct).toFixed(1)}%`
        }
      />
    );
  };

  const nextGoalRelic = nextRelic(state, o.nativeSlot, species);

  const directory = (
    <>
        <div className="wd-armory-rail-card" role="group" aria-label="全身装备槽位">
          <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>
            全身槽位
          </span>
          {slots.map((slot) => {
            const item = book.items.find((x) => x.id === book.slots[slot]);
            const locked = !book.allowedSlots.includes(slot);
            const spare = book.items.find(
              (x) => x.nativeSlot === slot && stateOf(x) === '真品' && !Object.values(book.slots).includes(x.id),
            );
            const active = item ? item.id === id : slot === o.nativeSlot;
            const lockLabel = { armor: '金丹启', ornament: '元婴启', natal: '剑道四阶', weapon: '', artifact: '' }[slot] || '未开';
            return (
              <button
                key={slot}
                type="button"
                className="wd-armory-rail-btn"
                disabled={locked}
                aria-pressed={active}
                onClick={() => {
                  setRack(false);
                  if (item || spare) choose((item ?? spare)!);
                  else if (slot === 'natal') inspectItem(current?.species ?? species);
                  else library?.(slot, true);
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-8)' }}>
                  {locked ? <Lock size={14} aria-hidden="true" /> : item ? <ItemMark id={item.species} size={22} /> : <Swords size={14} aria-hidden="true" />}
                  <span>{SLOT_LABELS[slot]}</span>
                </span>
                <span className="wd-t1 wd-num" style={{ color: 'var(--wd-quiet)' }}>
                  {locked ? lockLabel : item ? `+${item.enhance ?? 0}` : spare ? '可佩' : '空位'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="wd-armory-rail-card">
          <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>
            同槽藏兵（{pieces.length}）
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }}>
            {pieces.map((x) => (
              <ObjectSlot
                key={x.id}
                id={x.id}
                name={`${identity(x)} +${x.enhance ?? 0} ${stateOf(x)}`}
                shortName={nameOf(x)}
                art={<ItemMark id={x.species} size={42} />}
                grade={gradeOf(x)}
                size={64}
                count={`+${x.enhance ?? 0}`}
                selected={x.id === id}
                state={Object.values(book.slots).includes(x.id) ? 'equipped' : 'owned'}
                onSelect={() => choose(x)}
              />
            ))}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }}>
            <Action tone="secondary" size="compact" verb="全部法宝图录" dataAttrs={{ 'data-gear': 'library' }} onIntent={() => { setRack(false); library?.(o.nativeSlot); }} />
            {openTechniques && (
              <Action tone="secondary" size="compact" verb="功法秘籍" dataAttrs={{ 'data-guide': 'gear-techniques' }} onIntent={() => { setRack(false); openTechniques(); }} />
            )}
          </div>
        </div>
    </>
  );
  const comparison = (
    <div className="wd-sword-diff-grid" aria-label="完整换兵得失">
      <div className="wd-sword-diff-box" data-dir="gain">
        <strong>↑ 实得</strong>
        {compareGains.map(line => <span key={line}>{line}</span>)}
        {previewState && !compareGains.length && <span>暂无增益</span>}
      </div>
      <div className="wd-sword-diff-box" data-dir="loss">
        <strong>↓ 失去</strong>
        {compareLosses.map(line => <span key={line}>{line}</span>)}
        {previewState && !compareLosses.length && <span>未见关键项损失</span>}
      </div>
    </div>
  );
  return (
    <div
      className="wd-scroll-layout wd-sword-stage"
      data-ui="v16"
      data-scene="armory"
      data-relic-id={id}
      data-slot={o.nativeSlot}
      data-phase={o.phase}
      data-coach-scope=""
      data-page="minimal"
      data-grade={rarityKey(o)}
    >
      {/* Morning Celadon Bamboo-Screen Backdrop */}
      <div className="wd-armory-backdrop" aria-hidden="true">
        <picture>
          <source media="(max-width: 1023px)" srcSet="/art/scene-gear-p.webp" />
          <img src="/art/scene-gear.webp" alt="" className="wd-armory-backdrop-art" draggable={false} />
        </picture>
        <div className="wd-armory-backdrop-veil" />
      </div>

      {wide && <aside className="wd-scroll-left" data-local-scroll="" aria-label="藏剑兵架目录">{directory}</aside>}
      {!wide && rack && (
        <SilkScroll title="全身兵架" sheetId="weapon-rack" onClose={() => setRack(false)} origin={originRef.current}>
          {directory}
        </SilkScroll>
      )}

      <div className="wd-scroll-center">
        <div className="wd-sword-core" data-local-scroll="" data-comparing={isCompareMode}>
          {/* Main Showcase: Either Normal Equipped Display OR Left-Current / Right-Candidate Comparison */}
          {isCompareMode ? (
            <section className="wd-sword-compare-stage" aria-label="同槽兵刃对比">
              <div className="wd-sword-compare-pair">
                <div className="wd-sword-compare-card" data-side="current">
                  {equippedInSlot && <Portrait o={equippedInSlot} bound={false} />}
                  <strong>现用 · {equippedInSlot ? nameOf(equippedInSlot) + ' +' + equippedEnhance : '空槽'}</strong>
                </div>
                <div className="wd-sword-compare-card" data-side="candidate">
                  <Portrait o={o} bound={bound} />
                  <strong>候选 · {nameOf(o)} +{previewUnwornLevel}</strong>
                </div>
              </div>
              {!previewState ? <OneLine kind="blocker" value={change && !change.ok ? explain(change.reason) : '暂无法比较'} />
                : !wide && <div className="wd-compare-first">
                  <span>↑ 实得　{compareGains[0] ?? '暂无增益'}</span>
                  <span>↓ 失去　{compareLosses[0] ?? '未见关键项损失'}</span>
                  {compareLosses.find(line => line.startsWith('失去：')) && <span>{compareLosses.find(line => line.startsWith('失去：'))}</span>}
                </div>}

              {canTransfer && (
                <JadeControl
                  kind="toggle"
                  label={inheritEnhance ? `原兵归零 · 新兵 +${transferTo}/${cap}` : `原兵保留 +${equippedEnhance} · 新兵 +${level}`}
                  hint={transferRefund > 0 ? `换上时退 ${formatNumber(transferRefund)} 灵石` : undefined}
                  onLabel="移渡"
                  offLabel="不移渡"
                  value={inheritEnhance}
                  onDraft={setInheritEnhance}
                />
              )}
            </section>
          ) : (
            <div className="wd-sword-display">
              <div className="wd-sword-pedestal">
                <span key={id} className="wd-sword-pedestal-tilt">
                  <Portrait o={o} bound={bound} />
                </span>
              </div>

              {flash && (
                <span key={pulse} role="status" className="wd-sword-flash">
                  {flash}
                </span>
              )}

              <button type="button" className="wd-sword-title-row"
                aria-label={`${identity(o)}，强化 ${level} 级，上限 ${cap}，查看详情`}
                onClick={() => inspectItem(species)}>
                <span className="wd-sword-name">{nameOf(o)}{bound ? ' · 本命' : ''}</span>
                <strong className="wd-num">强化 {level} / {cap} ›</strong>
              </button>
              <div className="wd-sword-shelf" aria-label="同槽候选与初备">
                {!wide && !rack && shelfPieces.map(x => (
                  <ObjectSlot key={x.id} id={x.id}
                    name={`比较 ${identity(x)} +${x.enhance ?? 0}`} shortName={nameOf(x)}
                    art={<ItemMark id={x.species} size={36} />} grade={gradeOf(x)} size={48}
                    count={`+${x.enhance ?? 0}`} state="owned" onSelect={() => choose(x)} />
                ))}
                {!wide && <Action tone="secondary" size="compact" verb="兵架" buttonRef={originRef} onIntent={() => setRack(true)} />}
                  {hasStarterGift && (
                    <Action
                      tone="rite"
                      size="compact"
                      icon={<Gift size={13} aria-hidden="true" />}
                      verb={
                        coffer.starterEssence > 0
                          ? `领初备 +${coffer.starterEssence}魄`
                          : `领初备 +${coffer.starterReforge}洗练石`
                      }
                      dataAttrs={{ 'data-v13': 'armory-coffer-starter' }}
                      onIntent={() => {
                        if (state.claimCofferStarter()) emitJuiceFly({ kind: 'stones', count: 6 });
                      }}
                    />
                  )}
              </div>
            </div>
          )}
          {(!isCompareMode || note) && <div className="wd-weapon-reading">{renderOneLine()}</div>}
        </div>

        {/* Bottom 80px Action Band (<= 3 targets; Equip and Enhance remain separate decisions) */}
        <div className="wd-armory-action-band" data-guide={worn ? 'gear-inspect' : undefined}>
          {!owned ? (
            <Action tone="secondary" fullWidth verb="非本世真身" state="disabled" />
          ) : isCompareMode ? (
            <>
              <Action
                tone="secondary"
                size="compact"
                verb="另选"
                onIntent={() => (equippedInSlot ? choose(equippedInSlot) : library?.(o.nativeSlot))}
              />
              <Action
                tone="battle"
                fullWidth
                verb={o.nativeSlot === 'weapon' ? '换上此兵' : '换上此物'}
                consequence={canTransfer && inheritEnhance ? `移渡至 +${transferTo}` : undefined}
                state={!previewState || !book.canWrite || !book.allowedSlots.includes(o.nativeSlot) ? 'disabled' : 'idle'}
                dataAttrs={{ 'data-try-equip': '', 'data-guide': 'gear-inspect' }}
                onIntent={quickEquip}
              />
              {!wide && <Action tone="secondary" size="compact" verb="完整对比" onIntent={() => setInfoOpen(true)} />}
            </>
          ) : (
            <>
              <Action
                tone="secondary"
                size="compact"
                icon={<ScrollText size={15} aria-hidden="true" />}
                verb="兵录"
                onIntent={() => setInfoOpen(true)}
              />

              {canStarUp ? (
                <Action
                  tone="rite"
                  fullWidth
                  verb={`升星突破 · ${o.stars}★ → ${o.stars + 1}★`}
                  price={`${formatNumber(starCost.stones)}石 · ${formatNumber(starCost.essence)}魄`}
                  state={!book.canWrite || state.spiritStones < starCost.stones ? 'disabled' : 'idle'}
                  dataAttrs={{ 'data-star-breakthrough': '', 'data-relic-grow': '' }}
                  onIntent={quickStarBreakthrough}
                />
              ) : atCap ? (
                <Action
                  tone="secondary"
                  fullWidth
                  verb={capStatusLabel}
                  state="disabled"
                  dataAttrs={{ 'data-relic-grow': '' }}
                />
              ) : (
                <Action
                  tone="battle"
                  fullWidth
                  verb="强化 +1"
                  price={
                    state.spiritStones < nextEnhanceCost
                      ? `差 ${formatNumber(Math.ceil(nextEnhanceCost - state.spiritStones))} 石`
                      : `${formatNumber(nextEnhanceCost)} 灵石`
                  }
                  state={!book.canWrite || state.spiritStones < nextEnhanceCost ? 'disabled' : 'idle'}
                  dataAttrs={{ 'data-quick-growth': '', 'data-relic-grow': '', 'data-guide': 'gear-enhance' }}
                  onIntent={() => quickEnhance(1)}
                />
              )}

              {grandWeapon && weapon && !atCap ? (
                <InvestmentReading />
              ) : batch > 1 && !canStarUp && !atCap ? (
                <Action
                  tone="secondary"
                  size="compact"
                  verb={`连强 +${batch}`}
                  price={`${formatNumber(batchCost)}石`}
                  state={!book.canWrite ? 'disabled' : 'idle'}
                  onIntent={() => quickEnhance(batch)}
                />
              ) : (
                <Action
                  tone="secondary"
                  size="compact"
                  verb="明细"
                  onIntent={() => openSheet('gear:ledger')}
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* Desktop Right Desk (320-384px): Live JadeLedger for Comparison / Weapon Reading / Resonance */}
      {wide && <aside className="wd-scroll-right" data-local-scroll="" aria-label="藏剑玉简">
        <JadeLedger
          mode="inline"
          subject={isCompareMode ? `同槽对比 · ${nameOf(o)}` : `${nameOf(o)} · 兵器玉简`}
          snapshot={`${grades[rarityKey(o)]} · ${starGlyphs(o.stars)} · +${level}/${cap}`}
          sections={[
            {
              id: 'summary',
              title: isCompareMode ? '换兵得失' : '器物来由与兵形',
              content: isCompareMode ? comparison : (
                <div style={{ display: 'grid', gap: 'var(--wd-space-4)' }} className="wd-t2">
                  <p>
                    {stateOf(o)} · {source(o)} · {bodyTrait(species, o.innate, o.aspect27)}
                  </p>
                  <p style={{ color: 'var(--wd-quiet)' }}>{RELIC_MAP[species].description}</p>
                  {evoDef && (
                    <p className="wd-t1" style={{ color: 'var(--wd-jade)' }}>
                      {evoDef[0]}三阶：{evoDef[1]} → {evoDef[2]} → {evoDef[3]}
                    </p>
                  )}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)', paddingTop: 'var(--wd-space-4)' }}>
                    {nextGoalRelic && (
                      <Action
                        tone="link"
                        size="compact"
                        verb={`下一阶 · ${nextGoalRelic.name}`}
                        onIntent={() => inspectItem(nextGoalRelic.id)}
                      />
                    )}
                    {grandWeapon && owned && (!atCap || canStarUp) && (
                      <Action
                        tone="secondary"
                        size="compact"
                        verb={wallet.target?.kind === 'weapon' && wallet.target.id === id ? '已追踪缺料' : '顶栏追踪'}
                        onIntent={() => wallet.select({ kind: 'weapon', id })}
                      />
                    )}
                    {disclosure.showSwordDeckInGates && (
                      <Action
                        tone="secondary"
                        size="compact"
                        verb="剑道"
                        dataAttrs={{ 'data-sword-entry': '' }}
                        onIntent={() => openSheet('gear:sword-arts')}
                      />
                    )}
                  </div>
                </div>
              ),
            },
            ...(hasResonanceAvailable
              ? [
                  {
                    id: 'resonance',
                    title: '共鸣试剑',
                    content: (
                      <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
                        {resonance.donorId && resonance.effective > resonance.level ? (
                          <>
                            <p className="wd-t2 wd-num">
                              借 <strong>{donorName ?? '闲置主兵'}</strong> 九成锋芒（{resonance.level} →{' '}
                              <strong>{resonance.effective}</strong> 级）
                            </p>
                            <Action
                              tone="secondary"
                              size="compact"
                              icon={<RotateCcw size={13} aria-hidden="true" />}
                              verb="换回原兵"
                              dataAttrs={{ 'data-v13': 'resonance-revert' }}
                              onIntent={() => state.equipWithResonance(resonance.donorId!)}
                            />
                          </>
                        ) : (
                          <>
                            <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>
                              不移原兵强化，借九成锋芒试手：
                            </p>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-4)' }}>
                              {trialCandidates.map((item) => (
                                <Action
                                  key={item.id}
                                  tone="secondary"
                                  size="compact"
                                  verb={`试 ${RELIC_MAP[item.species]?.name ?? item.species}`}
                                  dataAttrs={{ 'data-v13': `resonance-try-${item.species}` }}
                                  onIntent={() => state.equipWithResonance(item.id)}
                                />
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </aside>}

      {/* Weapon Detail Ledger (Mobile & Info Trigger) */}
      {infoOpen && (
        <JadeLedger
          mode="dialog"
          subject={isCompareMode ? '换兵得失 · ' + nameOf(o) : nameOf(o) + ' · 兵器玉简'}
          snapshot={`${starGlyphs(o.stars)} · 强化 ${level} / ${cap} 级`}
          onClose={() => setInfoOpen(false)}
          footer={<Action tone="secondary" size="compact" verb="收起" onIntent={() => setInfoOpen(false)} />}
        >
          {isCompareMode && comparison}
          <div className="wd-weapon-notes">
            {isCompareMode && equippedInSlot && <p>换下的{nameOf(equippedInSlot)}留在行囊。{canTransfer && inheritEnhance
              ? `强化移至新兵 +${transferTo}，原兵归零。` : '两兵保留各自强化。'}</p>}
            {nextMilestone && <p>距 {nextMilestone} 级淬锋差 {nextMilestone - level} 级</p>}
            <Action tone="secondary" size="compact" icon={<Swords size={14} aria-hidden="true" />}
              verb={`${form.name} · ${sealsCount} 印`} ariaLabel="实战流派与特效"
              dataAttrs={{ 'data-gear': 'seals' }}
              onIntent={() => { setInfoOpen(false); openSheet('gear:seals'); }} />
            {nextGoalRelic && <Action tone="link" size="compact" verb={`下一阶 · ${nextGoalRelic.name}`}
              onIntent={() => { setInfoOpen(false); inspectItem(nextGoalRelic.id); }} />}
            {hasResonanceAvailable && <Action tone="secondary" size="compact" icon={<Sparkles size={14} aria-hidden="true" />}
              verb={resonance.donorId ? '共鸣中' : '共鸣'} dataAttrs={{ 'data-v13': 'resonance-bar' }}
              onIntent={() => { setInfoOpen(false); setResonanceOpen(true); }} />}
          </div>
          <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }} className="wd-t2">
            <p>
              {stateOf(o)} · {source(o)} · {bodyTrait(species, o.innate, o.aspect27)}
            </p>
            <p>{RELIC_MAP[species].description}</p>
            <p style={{ color: 'var(--wd-quiet)' }}>
              {grandWeapon
                ? '星级和境界共同决定强化上限。剑道与神器可额外破限。'
                : '每星解锁 20 级强化。化神可破限至 150 级，大乘或飞升可至 200 级。'}
            </p>
            {evoDef && (
              <p style={{ color: 'var(--wd-jade)' }}>
                {evoDef[0]}三阶：{evoDef[1]} → {evoDef[2]} → {evoDef[3]}（{evoDef[4]}）
              </p>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }}>
              {grandWeapon && owned && (!atCap || canStarUp) && (
                <Action
                  tone="secondary"
                  size="compact"
                  verb={wallet.target?.kind === 'weapon' && wallet.target.id === id ? '已选此兵追踪' : '在顶栏追踪这件兵器'}
                  onIntent={() => wallet.select({ kind: 'weapon', id })}
                />
              )}
              <Action
                tone="secondary"
                size="compact"
                verb="战力明细"
                onIntent={() => {
                  setInfoOpen(false);
                  openSheet('gear:ledger');
                }}
              />
            </div>
          </div>
        </JadeLedger>
      )}

      {/* Resonance SilkScroll (from weapon-side button on mobile) */}
      {resonanceOpen && hasResonanceAvailable && (
        <SilkScroll
          title="共鸣试剑"
          eyebrow="不移原兵强化 · 借九成锋芒"
          purpose="choice"
          onClose={() => setResonanceOpen(false)}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={() => setResonanceOpen(false)} />}
        >
          {resonance.donorId && resonance.effective > resonance.level ? (
            <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
              <p className="wd-t2 wd-num">
                正在借用 <strong>{donorName ?? '闲置主兵'}</strong> 的九成锋芒（{resonance.level} 级 →{' '}
                <strong>{resonance.effective} 级</strong>）。
              </p>
              <Action
                tone="battle"
                size="compact"
                icon={<RotateCcw size={14} aria-hidden="true" />}
                verb="换回原兵"
                dataAttrs={{ 'data-v13': 'resonance-revert' }}
                onIntent={() => {
                  state.equipWithResonance(resonance.donorId!);
                  setResonanceOpen(false);
                }}
              />
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
              <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>
                择一把闲置主兵借锋试手，随时可换回原兵：
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }}>
                {trialCandidates.map((item) => (
                  <Action
                    key={item.id}
                    tone="secondary"
                    size="compact"
                    verb={`试 ${RELIC_MAP[item.species]?.name ?? item.species}`}
                    dataAttrs={{ 'data-v13': `resonance-try-${item.species}` }}
                    onIntent={() => {
                      state.equipWithResonance(item.id);
                      setResonanceOpen(false);
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </SilkScroll>
      )}

      {/* Essence Shortfall SilkScroll */}
      {essenceShortPrompt && (
        <SilkScroll
          title="器魄不足"
          eyebrow="升星所需"
          purpose="brief"
          onClose={() => setEssenceShortPrompt(null)}
          actions={
            <>
              <Action tone="secondary" size="compact" verb="稍后再说" onIntent={() => setEssenceShortPrompt(null)} />
              <Action
                tone="rite"
                size="compact"
                verb="去铸剑炉"
                onIntent={() => {
                  setEssenceShortPrompt(null);
                  navigateTo('forge');
                }}
              />
            </>
          }
        >
          <p className="wd-t2 wd-num">
            升星突破需器魄 {formatNumber(essenceShortPrompt.need)}（现有 {formatNumber(essenceShortPrompt.have)}，还差{' '}
            {formatNumber(essenceShortPrompt.need - essenceShortPrompt.have)}）。
          </p>
          <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>
            去铸剑炉炼化闲置兵刃，或斩杀锁妖塔妖王可得器魄。
          </p>
        </SilkScroll>
      )}
    </div>
  );
}
