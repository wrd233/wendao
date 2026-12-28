import { AnimatedNumber } from '../gameUi/AnimatedNumber';
import { useEffect, useRef, useState } from 'react';
import { ActionForgeButton, GameSlotGrid, JadeCard, JadePopover, PowerBadge, StatDeltaRow, StoryDescCard, StoryRichText } from '../gameUi';
import { emitJuiceFly, emitPowerBanner } from '../gameUi/GameJuice';
import { weaponDamageRatio } from '../../engine/natalCraft/growth/battle';
import { battlePower } from '../../engine/arenaRules';
import { computeDerivedStats } from '../../engine/modifierEngine';
import {
  previewRelicEnhanceDelta,
  previewRelicEquipDelta,
  previewRelicStarUpDelta,
} from '../../engine/powerDeltaPreview';
import { relicCombatForm } from '../../engine/combat/combatForm';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { projectLifetime, readLifetime } from '../../engine/natalCraft/lifetime/core';
import { RANK_NAMES } from '../visuals/ItemTile';
import { useVisitedAssets } from '../layout/useVisitedAssets';
import { inkSynth } from '../../audio/inkSynth';
import {
  enhanceBonusFor,
  enhanceCapFor,
  enhanceCumulativeCost,
  enhanceStepDelta,
  isEnhanceMilestone,
  nextEnhanceMilestone,
  trainingPrice24,
} from '../../engine/natalCraft/growth/training';
import { relicStarMultiplier } from '../../engine/attributeEngine';
import { originalGrade } from '../../engine/natalCraft/growth';
import { CURRENCY_LOOPS, equipmentDisclosure } from '../../engine/equipmentDisclosure';
import { Portrait } from './Portrait';
import { witness } from '../layout/lessonBridge';
import { useWorldStore } from '../../store/worldStore';
import * as api from '../../store/natalCraft';
import { ItemMark } from '../ItemMark';
import { useOpening, patchOpening } from '../opening';
import { bodyTrait } from './Smith';
import { nameOf, mark as originalMark, stateOf, source, explain, type Piece } from './reading';
import { journey } from '../journeySession';
import { useSceneUi } from '../layout/SceneUi';
import { formatNumber } from '../../utils/format';
import './stage.css';

const SLOT_LABELS: Record<'weapon' | 'artifact' | 'armor' | 'ornament', string> = {
  weapon: '主兵',
  artifact: '法器',
  armor: '防具',
  ornament: '饰品',
};

const EVOLUTION = {
  flying_sword: ['御剑', '飞剑往返', '分影双弧', '万剑剑阵', '飞剑折返时多飞出 2 道剑气，同目标只吃 1 次伤害'],
  heavy_melee: ['重刀', '横扫重劈', '护身反震', '山河镇压', '重劈命中后 1 秒内减伤 35%，并反震一次'],
} as const;

function EvolutionStrip({ species, realmIndex }: { species: string; realmIndex: number }) {
  const form = relicCombatForm(species);
  if (form !== 'flying_sword' && form !== 'heavy_melee') return null;
  const [name, first, second, third, skill] = EVOLUTION[form];
  const tier2 = realmIndex >= 2;
  const tier3 = realmIndex >= 5;
  const activeStage = tier3 ? `三阶 · ${third}` : tier2 ? `二阶 · ${second}` : `一阶 · ${first}`;
  const stageBadge = tier3 ? '三阶已启' : tier2 ? '二阶已启' : '一阶初开';
  const summary = `当前已启 **${activeStage}**（${skill}）。随境界突破依次觉醒：**一阶·${first}**（++已启++） → [[筑基]] **二阶·${second}**（${tier2 ? '++已启++' : '未启'}） → [[化神]] **三阶·${third}**（${tier3 ? '++已启++' : '未启'}）。`;
  return (
    <StoryDescCard
      className="v8-evo-strip"
      surface="parchment"
      title={`${name} · 兵形三阶`}
      badge={stageBadge}
      aria-label="兵形三阶进化"
    >
      <p className="sb-desc-para">
        <StoryRichText text={summary} />
      </p>
      <ol className="sb-evo-track">
        <li aria-current={!tier2} className="is-lit">
          一阶 · {first}
        </li>
        <li aria-current={tier2 && !tier3} className={tier2 ? 'is-lit' : ''}>
          二阶 · {second}
        </li>
        <li aria-current={tier3} className={tier3 ? 'is-lit' : ''}>
          三阶 · {third}
        </li>
      </ol>
    </StoryDescCard>
  );
}

const grade = (x: Piece) => (['rare', 'epic', 'mythic', 'immortal'] as const)[originalGrade(x)];
const seal = (o: Piece) =>
  ['◈', '◇', '✧', '◉', '❖'][Array.from(o.id).reduce((h, v) => h + v.charCodeAt(0), 0) % 5];
const bamboo = 'relic_wooden_sword';

function starGlyphs(stars: number): string {
  const s = Math.max(1, Math.min(5, stars));
  return '★'.repeat(s) + '☆'.repeat(5 - s);
}

export default function Stage(_props: { inspect?: (id: string) => void; climb?: () => void }) {
  const { memory, navigateTo, guide } = useSceneUi();
  useVisitedAssets();
  const state = useWorldStore();
  const book = api.listOriginals23();
  const disclosure = equipmentDisclosure(state);
  const incoming = useOpening().inspectId;

  const [choice, pick] = useState<string | undefined>(
    () => memory.current.get('exact-original') as string | undefined,
  );
  useEffect(() => {
    memory.current.delete('exact-original');
  }, [memory]);

  useEffect(() => {
    if (!incoming) return;
    const options = book.items.filter((x) => x.species === incoming);
    pick(
      options.find((x) => Object.values(book.slots).includes(x.id))?.id ??
        (options.length === 1 ? options[0].id : undefined),
    );
    patchOpening({ inspectId: undefined });
  }, [incoming]);

  const [note, say] = useState('');
  const [flash, shine] = useState('');
  const [pulse, bumpPulse] = useState(0);
  const [inheritEnhance, setInheritEnhance] = useState(true);
  const [essenceShortPrompt, setEssenceShortPrompt] = useState<{ need: number; have: number } | null>(null);
  const pane = useRef<HTMLElement>(null);
  const enhanceStreak = useRef({ count: 0, at: 0 });

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => shine(''), 1600);
    return () => clearTimeout(timer);
  }, [flash, pulse]);

  const current = book.items.find((x) => x.id === book.slots.weapon);
  const o =
    (guide?.anchor === 'gear-enhance' ? current : undefined) ??
    book.items.find((x) => x.id === (choice ?? book.contract)) ??
    current ??
    book.items.find((x) => x.nativeSlot === 'weapon' && stateOf(x) === '真品') ??
    book.items[0];

  if (!o) return <p className="scene-empty">阁中尚无藏品。</p>;

  const { id, species } = o;
  const worn = Object.values(book.slots).includes(id);
  const bound = book.contract === id;
  const owned = stateOf(o) === '真品';
  const distinct = book.items.filter((x) => x.species === species && stateOf(x) === '真品').length <= 1;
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
  const identity = (x: Piece) => nameOf(x) + ' · ' + mark(x);

  const level = o.enhance ?? 0;
  const cap = enhanceCapFor(o, state);
  const atCap = level >= cap;
  const canStarUp = atCap && o.stars < 5;
  const nextEnhanceCost = trainingPrice24('enhance', level + 1).stones;
  const starCost = o.stars < 5 ? trainingPrice24('star', o.stars + 1) : { stones: 0, essence: 0 };

  const weapon = worn && owned && o.nativeSlot === 'weapon';
  const target = Math.min(level + 5, nextEnhanceMilestone(level, cap) ?? cap);
  let batch = 0;
  let batchCost = 0;
  for (let next = level + 1; next <= target; next++) {
    const cost = trainingPrice24('enhance', next).stones;
    if (batchCost + cost > state.spiritStones) break;
    batchCost += cost;
    batch++;
  }
  const damage = weapon && !atCap ? computeDerivedStats(state).swordDamage : 0;
  function damagePreview(steps: number) {
    const ratio = weaponDamageRatio(state, id, level + steps);
    return (
      <div>
        强化 +{steps} <span>{formatNumber(Math.round(damage))}</span> →
        <b data-sign={Math.sign(ratio - 1)}>{formatNumber(Math.round(damage * ratio))}（+{Math.round((ratio - 1) * 1000) / 10}%）</b>
      </div>
    );
  }

  const statLabel = weapon ? '飞剑伤害' : o.nativeSlot === 'armor' ? '守势' : '攻势';
  const qualityWeight = 0.14;
  const currentBoostPct = (enhanceBonusFor(level) + (o.quality ?? 0) * qualityWeight) * 100;
  const nextStepPct = !atCap && owned ? enhanceStepDelta(level + 1) * 100 : 0;
  const nextMilestone = !atCap && owned ? nextEnhanceMilestone(level, cap) : null;
  const nextIsMilestone = nextMilestone !== null && level + 1 === nextMilestone;

  // Compare delta when previewing an unworn item against currently equipped in same slot
  const equippedInSlot = book.items.find((x) => x.id === book.slots[o.nativeSlot]);
  const equippedEnhance = equippedInSlot?.enhance ?? 0;
  const equippedBoostPct = equippedInSlot
    ? (enhanceBonusFor(equippedEnhance) + (equippedInSlot.quality ?? 0) * qualityWeight) * 100
    : 0;
  const canTransfer = !worn && owned && !!equippedInSlot && equippedEnhance > level;
  const transferTo = canTransfer ? Math.min(cap, equippedEnhance) : level;
  const transferRefund = canTransfer
    ? Math.max(0, enhanceCumulativeCost(equippedEnhance) + enhanceCumulativeCost(level) - enhanceCumulativeCost(transferTo))
    : 0;
  const previewUnwornLevel = canTransfer && inheritEnhance ? transferTo : level;
  const previewUnwornBoostPct = (enhanceBonusFor(previewUnwornLevel) + (o.quality ?? 0) * qualityWeight) * 100;

  // 对比未穿戴候选兵刃时，计算真实的实战飞剑伤害与品阶变化，避免同为 +0 时出现无意义的 “0.0% = 0.0%”。
  const unwornCompare = !worn && owned && o.nativeSlot === 'weapon' ? (() => {
    const beforeStats = computeDerivedStats(state);
    const bag = readLifetime(state);
    const nextBag = {
      ...bag,
      slots: { ...bag.slots, weapon: o.id },
      items: bag.items.map((item) =>
        item.id === o.id && canTransfer && inheritEnhance ? { ...item, enhance: previewUnwornLevel } : item,
      ),
    };
    const simulated = {
      ...state,
      ...projectLifetime(state, nextBag),
      equippedBySlot: { ...state.equippedBySlot, weapon: o.species },
      equippedRelics: Array.from(new Set([...state.equippedRelics.filter((r) => r !== equippedInSlot?.species), o.species])),
    };
    const afterStats = computeDerivedStats(simulated);
    const curRank = equippedInSlot ? (RANK_NAMES[RELIC_MAP[equippedInSlot.species]?.rarity ?? 'common'] ?? '凡品') : '无';
    const nextRank = RANK_NAMES[RELIC_MAP[o.species]?.rarity ?? 'common'] ?? '凡品';
    const nextForm = relicCombatForm(o.species);
    return {
      beforeDamage: Math.round(beforeStats.swordDamage),
      afterDamage: Math.round(afterStats.swordDamage),
      beforeSpeed: beforeStats.swordAttackSpeed,
      afterSpeed: afterStats.swordAttackSpeed,
      curRank,
      nextRank,
      formLabel: nextForm === 'heavy_melee' ? '重刃破盾流派' : o.species === 'relic_silk_sword' ? '游龙高频御剑' : '主兵替换',
    };
  })() : null;

  function choose(x: Piece) {
    setEssenceShortPrompt(null);
    shine('');
    say('');
    pick(x.id);
    inkSynth.play({ kind: 'draw' });
  }

  function quickEquip() {
    setEssenceShortPrompt(null);
    const beforePower = battlePower(computeDerivedStats(useWorldStore.getState()));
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
          (transferRefund > 0 ? `（溢出退还 ${formatNumber(transferRefund)} 灵石）` : ''),
      );
    } else {
      inkSynth.play({ kind: 'draw' });
      shine(`已佩 · ${nameOf(o)}`);
      say(`已换上 ${nameOf(o)}`);
    }
    bumpPulse((n) => n + 1);
  }

  function quickEnhance(steps = 1, repeating = false) {
    setEssenceShortPrompt(null);
    const beforePower = battlePower(computeDerivedStats(useWorldStore.getState()));
    let lastLevel = level;
    let totalGainPct = 0;
    let hitMilestone = 0;
    let maxCritJump = 0;
    for (let i = 0; i < steps; i++) {
      const action: api.OriginalAction23 = { type: 'growth', action: { kind: 'enhance', objectId: id } };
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
      const nextLv = r.receipt?.after ?? lastLevel + 1;
      const jump = (r.receipt as { critJump?: number } | undefined)?.critJump ?? 0;
      if (jump > maxCritJump) maxCritJump = jump;
      totalGainPct += enhanceStepDelta(nextLv) * 100;
      if (isEnhanceMilestone(nextLv)) hitMilestone = nextLv;
      lastLevel = nextLv;
    }
    if (lastLevel > level) {
      const after = computeDerivedStats(useWorldStore.getState());
      if (damage) totalGainPct = (after.swordDamage / damage - 1) * 100;
      const afterPower = battlePower(after);
      if (afterPower - beforePower >= 1) {
        emitPowerBanner({
          delta: afterPower - beforePower,
          label: maxCritJump >= 2 ? '神匠顿悟 · 连跳 +2 级' : maxCritJump === 1 ? '剑鸣大成 · 免费 +1 级' : hitMilestone ? `淬锋跃迁 Lv.${hitMilestone}` : '强化道行',
        });
      }
      const now = performance.now();
      const streak = now - enhanceStreak.current.at < 2400 ? enhanceStreak.current.count + 1 : 0;
      enhanceStreak.current = { count: streak, at: now };
      if (maxCritJump > 0) {
        inkSynth.playBreakthrough();
        shine(maxCritJump >= 2 ? `神匠顿悟！免费连跳 +2 级 · ${statLabel} +${totalGainPct.toFixed(1)}% ▲` : `剑鸣大成！免费多跳 +1 级 · ${statLabel} +${totalGainPct.toFixed(1)}% ▲`);
      } else if (hitMilestone) {
        inkSynth.playForge();
        shine(hitMilestone === 5 && weapon ? '剑锋初开 · 伤害翻倍' : `Lv.${hitMilestone} 淬锋跃迁 · ${statLabel} +${totalGainPct.toFixed(1)}% ▲`);
      } else {
        if (!repeating) inkSynth.playChime(streak % 6);
        shine(`${statLabel} +${totalGainPct.toFixed(1)}% ▲`);
      }
      bumpPulse((n) => n + 1);
      const reachedCap = lastLevel >= cap;
      say(
        reachedCap && o.stars < 5
          ? `强化满 ${lastLevel} 级 · 可升星突破至 ${o.stars + 1}★`
          : hitMilestone
            ? `达成 Lv.${hitMilestone} 小淬锋里程碑！${statLabel} 突飞猛进 +${totalGainPct.toFixed(1)}%`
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

  const unlockedSlots = (['weapon', 'artifact', 'armor', 'ornament'] as const).filter((slot) =>
    book.allowedSlots.includes(slot),
  );

  const capStatusLabel =
    cap >= 200
      ? '仙阶圆满 · 锋芒已极'
      : cap >= 150
        ? '化神破限圆满 · 大乘/飞升后再开 200 级'
        : '凡阶圆满 · 化神后再开破限';

  const progressPct = Math.min(100, Math.round((level / Math.max(1, cap)) * 100));
  const powerDelta = owned
    ? !worn
      ? previewRelicEquipDelta(state, o.nativeSlot, species)
      : canStarUp
        ? previewRelicStarUpDelta(state, id)
        : !atCap
          ? previewRelicEnhanceDelta(state, id, 1)
          : null
    : null;

  const primaryBar = (
    <div className="ui-bar v8-gear-cta" data-guide={worn ? 'gear-inspect' : undefined}>
      {!owned ? (
        <ActionForgeButton tone="jade" disabled>
          非本世真身
        </ActionForgeButton>
      ) : !worn ? (
        <div className="v8-equip-stack">
          {canTransfer && (
            <label className="v8-transfer-toggle num-tabular">
              <input
                type="checkbox"
                checked={inheritEnhance}
                onChange={(e) => setInheritEnhance(e.target.checked)}
              />
              <span>
                无损移渡锋芒 +{equippedEnhance} → +{transferTo}
                {transferRefund > 0 ? `（溢退 ${formatNumber(transferRefund)} 石）` : ''}
              </span>
            </label>
          )}
          <ActionForgeButton
            tone="gem"
            className="main"
            data-try-equip
            data-guide="gear-inspect"
            disabled={!book.canWrite}
            redDot={book.canWrite}
            onClick={quickEquip}
          >
            {o.nativeSlot === 'weapon' ? '换上此兵' : '换上此物'}
          </ActionForgeButton>
        </div>
      ) : canStarUp ? (
        <ActionForgeButton
          tone="gold"
          className="main is-star-morph"
          data-star-breakthrough
          data-relic-grow
          disabled={!book.canWrite || state.spiritStones < starCost.stones}
          affordable={state.spiritStones >= starCost.stones && (state.relicEssence ?? 0) >= starCost.essence}
          redDot={book.canWrite && state.spiritStones >= starCost.stones && (state.relicEssence ?? 0) >= starCost.essence}
          cost={
            <span className="v8-star-cost">
              <ItemMark id="spiritStones" size={14} />
              {formatNumber(starCost.stones)}
              <ItemMark id="relicEssence" size={14} />
              {formatNumber(starCost.essence)}
            </span>
          }
          onClick={quickStarBreakthrough}
        >
          升星突破 · {o.stars}★ → {o.stars + 1}★
        </ActionForgeButton>
      ) : atCap ? (
        <ActionForgeButton tone="jade" className="main" data-relic-grow disabled>
          {capStatusLabel}
        </ActionForgeButton>
      ) : (
        <>
          <ActionForgeButton
            tone="gem"
            className="main"
            data-quick-growth
            data-relic-grow
            data-guide="gear-enhance"
            disabled={!book.canWrite || state.spiritStones < nextEnhanceCost}
            affordable={state.spiritStones >= nextEnhanceCost}
            redDot={book.canWrite && state.spiritStones >= nextEnhanceCost}
            cost={
              state.spiritStones < nextEnhanceCost ? (
                `缺 ${formatNumber(Math.ceil(nextEnhanceCost - state.spiritStones))}`
              ) : (
                <>
                  <ItemMark id="spiritStones" size={14} />
                  {formatNumber(nextEnhanceCost)}
                </>
              )
            }
            onRepeat={() => quickEnhance(1, true)}
            onClick={() => quickEnhance(1)}
          >
            强化 +1
          </ActionForgeButton>
          {batch > 1 && (
            <ActionForgeButton
              tone="jade"
              className="v8-batch5-btn"
              disabled={!book.canWrite}
              cost={
                <>
                  <ItemMark id="spiritStones" size={13} />
                  {formatNumber(batchCost)}
                </>
              }
              onClick={() => quickEnhance(batch)}
            >
              连强 +{batch}
            </ActionForgeButton>
          )}
        </>
      )}
    </div>
  );

  return (
    <div
      className="zz v8-minimal-stage"
      data-relic-id={id}
      data-slot={o.nativeSlot}
      data-phase={o.phase}
      data-coach-scope=""
      data-page="minimal"
      data-deal="false"
    >
      <div className="alcove" data-surface="lacquer" data-grade={grade(o)} data-flash={!!flash} data-pulse={pulse}>
        <div
          className="worn-strip"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, unlockedSlots.length)}, minmax(0, 1fr))` }}
          aria-label="已启装备槽位"
        >
          {unlockedSlots.map((slot) => {
            const x = book.items.find((item) => item.id === book.slots[slot]);
            return (
              <button
                key={slot}
                type="button"
                disabled={!x}
                aria-pressed={x?.id === id}
                onClick={() => x && choose(x)}
              >
                {SLOT_LABELS[slot]}
                <small>{x ? nameOf(x) : '未佩'}</small>
              </button>
            );
          })}
        </div>

        <div className="portrait-wrap" key={pulse ? 'p-' + pulse : 'p-0'}>
          <JadePopover title={`${nameOf(o)} · 兵器玉简`} trigger="ⓘ">
            <p>
              {stateOf(o)} · {source(o)} · {bodyTrait(species, o.innate, o.aspect27)}
            </p>
            <p>
              {starGlyphs(o.stars)} · 强化 {level} / {cap} 级
            </p>
            <p>
              每星解锁 20 级强化，满级后可升星突破。
              {state.realmIndex < 2 && weapon
                ? '前五级每级额外提高 5% 攻速，筑基初期减半，之后消退。'
                : '化神期开启 150 级破限，大乘或飞升开启 200 级仙阶破限。'}
            </p>
          </JadePopover>
          {flash && (
            <span key={pulse} className="ui-float" role="status">
              {flash}
            </span>
          )}
          <div className="blade" data-sign={seal(o)} aria-label={`${identity(o)} 立绘`}>
            <span className="moon" />
            <Portrait o={o} bound={bound} />
            {o.aspect27 && (
              <span className="aspect-inscription">{bodyTrait(species, 'ordinary', o.aspect27)}</span>
            )}
            <span className="stamp num-tabular">
              +{level}
            </span>
            {bound && <span className="votive">本命契</span>}
          </div>
        </div>

        {worn ? (
          canStarUp ? (
            <StatDeltaRow
              rows={[
                { label: '星级', before: o.stars, after: o.stars + 1, unit: '★' },
                {
                  label: '星威倍增',
                  before: relicStarMultiplier(o.stars),
                  after: relicStarMultiplier(o.stars + 1),
                  unit: '×',
                  format: (n) => n.toFixed(2),
                },
                { label: '强化上限', before: cap, after: enhanceCapFor({ stars: o.stars + 1 }, state), unit: '级' },
              ]}
            />
          ) : damage ? (
            <div className="ui-stats num-tabular" style={{ flexDirection: 'column', gap: 3 }}>
              <strong>飞剑伤害</strong>
              {damagePreview(1)}
              {batch > 1 && damagePreview(batch)}
            </div>
          ) : (
            <StatDeltaRow
              rows={[
                {
                  label: statLabel,
                  before: currentBoostPct,
                  after: currentBoostPct + nextStepPct,
                  unit: '%',
                  format: (n) => n.toFixed(1),
                },
                { label: '强化', before: level, after: level + Number(!atCap && owned) },
              ]}
            />
          )
        ) : unwornCompare ? (
          <StatDeltaRow
            rows={[
              {
                label: '飞剑伤害',
                before: unwornCompare.beforeDamage,
                after: unwornCompare.afterDamage,
                format: formatNumber,
              },
              ...(Math.abs(unwornCompare.afterSpeed - unwornCompare.beforeSpeed) >= 0.02
                ? [{
                    label: '攻速',
                    before: unwornCompare.beforeSpeed,
                    after: unwornCompare.afterSpeed,
                    unit: '/秒',
                    format: (n: number) => n.toFixed(2),
                  }]
                : [{
                    label: `${unwornCompare.curRank} → ${unwornCompare.nextRank} · ${unwornCompare.formLabel}`,
                    before: equippedEnhance,
                    after: previewUnwornLevel,
                    unit: '级',
                  }]),
            ]}
          />
        ) : (
          <StatDeltaRow
            rows={[
              {
                label: statLabel,
                before: equippedBoostPct,
                after: previewUnwornBoostPct,
                unit: '%',
                format: (n) => n.toFixed(1),
              },
              {
                label: '强化',
                before: equippedEnhance,
                after: previewUnwornLevel,
              },
            ]}
          />
        )}
      </div>

      <section ref={pane} data-local-scroll aria-label="藏剑台" tabIndex={0}>
        <div data-surface="paper" className="stage-head sb-gear-hero-card">
          <div className="sb-gear-title-row">
            <h2>{nameOf(o)}</h2>
            <PowerBadge power={battlePower(computeDerivedStats(state))} compact />
          </div>
          <div className="v8-star-progress num-tabular" aria-label={`星级与强化进度 ${o.stars} 星 ${level} 级 / 上限 ${cap} 级`}>
            <div className="v8-star-row">
              <span className="v8-stars" aria-hidden="true">
                {starGlyphs(o.stars)}
              </span>
              <strong>
                强化 {level} / {cap}
              </strong>
            </div>
            <div className="v8-progress-track" aria-hidden="true">
              <span className={`v8-progress-fill ${atCap ? 'is-cap' : ''}`} style={{ width: `${progressPct}%` }} />
            </div>
            {powerDelta && powerDelta.canAfford && Math.abs(powerDelta.deltaPower) > 0 && (
              <p className="v8-milestone-hint sb-power-delta-line">
                <StoryRichText text={powerDelta.summaryRichText} />
              </p>
            )}
            {worn && nextMilestone !== null && !atCap && !(powerDelta && powerDelta.canAfford && powerDelta.nextMilestone) && (
              <p className={`v8-milestone-hint ${nextIsMilestone ? 'is-imminent' : ''}`}>
                <StoryRichText
                  text={
                    nextIsMilestone
                      ? `下一次强化即达成 **Lv.${nextMilestone} 小淬锋跃迁**，带来 ++显著伤害爆发++！`
                      : `距离 **Lv.${nextMilestone} 小淬锋跃迁** 还差 [[${nextMilestone - level} 级]]，每强化一级皆即时提升实战伤害。`
                  }
                />
              </p>
            )}
            {atCap && o.stars === 5 && <small className="v8-cap-badge">{capStatusLabel}</small>}
          </div>
        </div>

        {state.realmIndex >= 2 && <EvolutionStrip species={species} realmIndex={state.realmIndex} />}

        <div className="stage-wallet num-tabular" aria-label="当前灵资">
          <JadePopover
            title="灵石 · 来源与用途"
            trigger={
              <span className="v8-wallet-pill" data-hud-target="stones">
                <ItemMark id="spiritStones" size={14} />
                灵石 <AnimatedNumber value={Math.floor(state.spiritStones)} />
              </span>
            }
          >
            <p>{CURRENCY_LOOPS.spiritStones?.oneLiner}</p>
          </JadePopover>
          {disclosure.showEssenceCurrency && (
            <JadePopover
              title="器魄 · 来源与用途"
              trigger={
                <span className="v8-wallet-pill">
                  <ItemMark id="relicEssence" size={14} />
                  器魄 {formatNumber(state.relicEssence ?? 0)}
                </span>
              }
            >
              <p>{CURRENCY_LOOPS.relicEssence?.oneLiner}</p>
            </JadePopover>
          )}
        </div>

        {note && (
          <p className="stage-note" role="status">
            {note}
          </p>
        )}

        {essenceShortPrompt && (
          <JadeCard title="器魄不足" onClose={() => setEssenceShortPrompt(null)}>
            <p>
              升星突破需器魄 {formatNumber(essenceShortPrompt.need)}（当前 {formatNumber(essenceShortPrompt.have)}）。
            </p>
            <p>去仙山「铸剑炉」炼化闲置兵刃，或斩杀锁妖塔妖王可得器魄。</p>
            <div className="ui-bar">
              <ActionForgeButton tone="jade" onClick={() => setEssenceShortPrompt(null)}>
                稍后再说
              </ActionForgeButton>
              <ActionForgeButton
                tone="gold"
                onClick={() => {
                  setEssenceShortPrompt(null);
                  navigateTo('forge');
                }}
              >
                前往铸剑炉
              </ActionForgeButton>
            </div>
          </JadeCard>
        )}

        {book.items.length > 0 && (
          <div className="armory-box" data-local-scroll>
            <GameSlotGrid
              label="兵刃行囊"
              columns={Math.max(1, book.items.length)}
              selected={id}
              onPick={(key) => choose(book.items.find((x) => x.id === key)!)}
              items={book.items.map((x) => ({
                id: x.id,
                name: nameOf(x),
                label:
                  identity(x) +
                  ' +' +
                  (x.enhance ?? 0) +
                  ' ' +
                  stateOf(x) +
                  (x.locked ? ' 锁' : '') +
                  (Object.values(book.slots).includes(x.id) ? ' 已佩' : ''),
                icon: <ItemMark id={x.species} name={nameOf(x)} size={36} />,
                rank: grade(x),
                badge: (x.locked ? '锁 ' : '') + '+' + (x.enhance ?? 0),
                short:
                  distinct || x.species !== species
                    ? undefined
                    : nameOf(x).slice(0, 3) + '·' + mark(x).replace(/第 (\d+) 印/, '$1'),
                dot: Object.values(book.slots).includes(x.id) ? 'worn' : undefined,
                attrs: { 'data-original': x.id, 'data-weapon': x.species },
              }))}
            />
          </div>
        )}
      </section>

      {primaryBar}
    </div>
  );
}
