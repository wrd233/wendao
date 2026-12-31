import { useWallet } from '../shell/wallet';
import { Lock, ScrollText, Swords, BookOpen } from 'lucide-react';
import { mechanismSummary } from '../../engine/gearMechanisms';
import { COMBAT_FORMS, resolveCombatForm } from '../../engine/combat/combatForm';
import type { RelicSlot } from '../../data/gearSets';
import { grades, NextRelic, nextRelic } from './NextRelic';
import { useEffect, useRef, useState } from 'react';
import { ActionForgeButton, JadeCard, JadePopover, StoryDescCard, StoryRichText } from '../gameUi';
import { emitJuiceFly, emitPowerBanner } from '../gameUi/GameJuice';
import { InvestmentReading } from './InvestmentReading';
import { trainWeapon } from '../../engine/progressionEconomy/investment';
import { getEffectiveCapsWithDao } from '../../engine/realmCapEngine';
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
import { equipmentDisclosure } from '../../engine/equipmentDisclosure';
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

const grade = (piece: Piece) => RELIC_MAP[piece.species].rarity;
const bamboo = 'relic_wooden_sword';

function starGlyphs(stars: number): string {
  const s = Math.max(1, Math.min(5, stars));
  return '★'.repeat(s) + '☆'.repeat(5 - s);
}

export default function Stage({ inspect, library }: { inspect?: (id: string) => void; library?: (slot: RelicSlot, empty?: boolean) => void }) {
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
  }, [memory]);

  useEffect(() => {
    if (!incoming || !RELIC_MAP[incoming]) return;
    const exact = memory.current.get('exact-original');
    const options = book.items.filter((x) => x.species === incoming && x.owner === 'self' && x.phase !== 'absent');
    pick(
      options.find(x => x.id === exact)?.id ?? options.find((x) => Object.values(book.slots).includes(x.id))?.id ??
        options[0]?.id,
    );
    patchOpening({ inspectId: undefined });
  }, [incoming]);

  const [note, say] = useState('');
  const [flash, shine] = useState('');
  const [pulse, bumpPulse] = useState(0);
  const [inheritEnhance, setInheritEnhance] = useState(true);
  const [essenceShortPrompt, setEssenceShortPrompt] = useState<{ need: number; have: number } | null>(null);
  const enhanceStreak = useRef({ count: 0, at: 0 });

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => shine(''), 1600);
    return () => clearTimeout(timer);
  }, [flash, pulse]);

  const current = book.items.find((x) => x.id === book.slots.weapon);
  const o =
    (guide?.anchor === 'gear-enhance' || guide?.anchor === 'read-weapon-quote' ? current : undefined) ??
    book.items.find((x) => x.id === (choice ?? book.contract)) ??
    current ??
    book.items.find((x) => x.nativeSlot === 'weapon' && stateOf(x) === '真品') ??
    book.items[0];

  if (!o) return <p className="scene-empty">阁中尚无藏品。</p>;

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
  const identity = (x: Piece) => nameOf(x) + ' · ' + mark(x);

  const level = o.enhance ?? 0;
  const cap = enhanceCapFor(o, state);
  const atCap = level >= cap;
  const grandWeapon = state.grandTowerScale === 600 && o.nativeSlot === 'weapon';
  const starOpen = !grandWeapon || (disclosure.showStarBreakthrough && o.stars < getEffectiveCapsWithDao(state).weaponStarCap);
  const canStarUp = atCap && o.stars < 5 && starOpen;
  const nextEnhanceCost = trainingPrice24('enhance', level + 1).stones;
  const starCost = o.stars < 5 ? trainingPrice24('star', o.stars + 1) : { stones: 0, essence: 0 };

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
  function damagePreview(steps: number) {
    const ratio = weaponDamageRatio(state, id, level + steps);
    return (
      <div>
        {grandWeapon ? '飞剑面板' : '飞剑伤害'} <span>{formatNumber(Math.round(damage))}</span> →
        <b data-sign={Math.sign(ratio - 1)}>{formatNumber(Math.round(damage * ratio))}（+{Math.round((ratio - 1) * 1000) / 10}%）</b>
      </div>
    );
  }

  const statLabel = weapon ? (grandWeapon ? '飞剑面板' : '飞剑伤害') : o.nativeSlot === 'armor' ? '守势' : '攻势';
  const qualityWeight = 0.14;
  const currentBoostPct = (enhanceBonusFor(level) + (o.quality ?? 0) * qualityWeight) * 100;
  const nextStepPct = !atCap && owned ? enhanceStepDelta(level + 1) * 100 : 0;
  const nextMilestone = !atCap && owned ? nextEnhanceMilestone(level, cap) : null;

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
    return {
      beforeDamage: Math.round(beforeStats.swordDamage),
      afterDamage: Math.round(afterStats.swordDamage),
      beforeSpeed: beforeStats.swordAttackSpeed,
      afterSpeed: afterStats.swordAttackSpeed,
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
    const targeted = steps > 1 && state.grandTowerScale === 600;
    for (let i = 0; i < (targeted ? 1 : steps); i++) {
      const action: api.OriginalAction23 = { type: 'growth', action: targeted
        ? trainWeapon(id, level + steps) : { kind: 'enhance', objectId: id } };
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
      const nextLv = r.receipt?.after ?? api.listOriginals23().items.find(item => item.id === id)?.enhance;
      if (nextLv == null || nextLv <= lastLevel) break;
      const jump = r.receipt?.critJump ?? Math.max(0, ...(r.receipt?.steps26 ?? []).map(row => row.critJump ?? 0));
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
          label: maxCritJump >= 2 ? '神匠顿悟 · 连跳 +2 级' : maxCritJump === 1 ? '剑鸣大成 · 免费 +1 级' : hitMilestone ? `淬锋跃迁 ${hitMilestone} 级` : '强化道行',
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
        shine(hitMilestone === 5 && weapon && !grandWeapon ? '剑锋初开 · 伤害翻倍' : `${hitMilestone} 级 淬锋跃迁 · ${statLabel} +${totalGainPct.toFixed(1)}% ▲`);
      } else {
        if (!repeating) inkSynth.playChime(streak % 6);
        shine(`${statLabel} +${totalGainPct.toFixed(1)}% ▲`);
      }
      bumpPulse((n) => n + 1);
      const reachedCap = lastLevel >= cap;
      say(
        reachedCap && o.stars < 5 && starOpen
          ? `强化满 ${lastLevel} 级 · 可升星突破至 ${o.stars + 1}★`
          : hitMilestone
            ? `达成 ${hitMilestone} 级 淬锋 · ${statLabel} 突飞猛进 +${totalGainPct.toFixed(1)}%`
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

  const slots = (['weapon', 'artifact', 'armor', 'ornament', 'natal'] as const)
    .filter(slot => slot !== 'natal' || book.allowedSlots.includes(slot) || state.realmIndex >= 5 || (state.daoTiers.gear_soul ?? 0) >= 3);
  const form = COMBAT_FORMS[resolveCombatForm(state).id];
  const seals = mechanismSummary(state).stamps.length;
  const pieces = book.items.filter(x => x.nativeSlot === o.nativeSlot && x.owner === 'self' && x.phase !== 'absent');
  const inspectItem = inspect ?? ((key: string) => openSheet(`gear:relic:${key}`));
  const capStatusLabel =
    grandWeapon && !disclosure.showStarBreakthrough ? '通关 2-15 开启升星' :
    grandWeapon ? '本境淬锋已满 · 查看破境条件' :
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
    <div className="ui-bar gb-cta" data-guide={worn ? 'gear-inspect' : undefined}>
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
            disabled={!book.canWrite || !book.allowedSlots.includes(o.nativeSlot)}
            redDot={book.canWrite && book.allowedSlots.includes(o.nativeSlot)}
            onClick={quickEquip}
          >
            {!book.allowedSlots.includes(o.nativeSlot) ? '槽位未开' : o.nativeSlot === 'weapon' ? '换上此兵' : '换上此物'}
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
                  {grandWeapon && '至多 '}{formatNumber(batchCost)}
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

  const preview = !worn && unwornCompare
    ? <>飞剑伤害 {formatNumber(unwornCompare.beforeDamage)} → <b>{formatNumber(unwornCompare.afterDamage)}</b>　攻速 {unwornCompare.beforeSpeed.toFixed(2)} → {unwornCompare.afterSpeed.toFixed(2)}</>
    : !worn && equippedBoostPct === previewUnwornBoostPct ? RELIC_MAP[species].description
    : !worn ? <>{statLabel} {equippedBoostPct.toFixed(1)}% → <b>{previewUnwornBoostPct.toFixed(1)}%</b></>
    : canStarUp ? <>星威 ×{relicStarMultiplier(o.stars).toFixed(2)} → <b>×{relicStarMultiplier(o.stars + 1).toFixed(2)}</b>　上限 {enhanceCapFor({ species: o.species, stars: o.stars + 1 }, state)} 级</>
    : damage ? damagePreview(1)
    : powerDelta?.deltaPower ? <>战力 {formatNumber(powerDelta.beforePower)} → <b>{formatNumber(powerDelta.afterPower)}</b></>
    : <>{statLabel} {currentBoostPct.toFixed(1)}%{!atCap && <> → <b>{(currentBoostPct + nextStepPct).toFixed(1)}%</b></>}</>;
  return (
    <div className="gb-stage" data-relic-id={id} data-slot={o.nativeSlot} data-phase={o.phase} data-coach-scope="" data-page="minimal" data-grade={grade(o)}>
      <div className="gb-hero">
        <div className="gb-corners">
          <button data-gear="seals" aria-label="实战流派与特效" onClick={() => openSheet('gear:seals')}><Swords size={16}/>{form.name} · {seals}特效</button>
          {disclosure.showSwordDeckInGates && <button data-sword-entry="" onClick={() => openSheet('gear:sword-arts')}>剑道</button>}
          <button aria-label="战力明细" onClick={() => openSheet('gear:ledger')}><ScrollText size={17}/></button>
          <JadePopover title={nameOf(o) + ' · 兵器玉简'} trigger="ⓘ">
            <p className="gb-weapon-copy">{stateOf(o)} · {source(o)} · {bodyTrait(species, o.innate, o.aspect27)}</p>
            <p>{starGlyphs(o.stars)} · 强化 {level} / {cap} 级</p>
            <p>{RELIC_MAP[species].description}</p>
            <p>{grandWeapon ? '星级和境界共同决定强化上限。剑道与神器可额外破限。' : '每星解锁 20 级强化。化神可破限至 150 级，大乘或飞升可至 200 级。'}</p>
            {grandWeapon && owned && (!atCap || canStarUp) &&
              <button type="button" className="ink-action" onClick={() => wallet.select({ kind: 'weapon', id })}>
                {wallet.target?.kind === 'weapon' && wallet.target.id === id ? '已选此兵 · 缺料时在顶栏提示' : '在顶栏追踪这件兵器'}
              </button>}
            <EvolutionStrip species={species} realmIndex={state.realmIndex}/>
          </JadePopover>
        </div>
        <button className="gb-portrait" aria-label={identity(o) + ' 立绘 · 查看详情'} onClick={() => inspectItem(species)}>
          <Portrait o={o} bound={bound}/>
          <strong>+{level}</strong>
        </button>
        {flash && <span key={pulse} role="status" className="gb-flash">{flash}</span>}
        <h2><small>{grades[grade(o)]}</small>{nameOf(o)}{bound && ' · 本命'}<em>{'★'.repeat(o.stars)}</em></h2>
        <div className="gb-preview num-tabular">{preview}{grandWeapon && weapon && !atCap && <InvestmentReading/>}</div>
      </div>
      <div className="gb-slots" aria-label="全身装备槽位">
        {slots.map(slot => {
          const item = book.items.find(x => x.id === book.slots[slot]);
          const locked = !book.allowedSlots.includes(slot);
          const spare = book.items.find(x => x.nativeSlot === slot && stateOf(x) === '真品' && !Object.values(book.slots).includes(x.id));
          return <button key={slot} disabled={locked} aria-pressed={item ? item.id === id : slot === o.nativeSlot}
            data-grade={item && grade(item)} onClick={() => {
              if (item || spare) choose((item ?? spare)!);
              else if (slot === 'natal') inspectItem(current?.species ?? species);
              else library?.(slot, true);
            }}>
            {locked ? <Lock size={19}/> : item ? <><ItemMark id={item.species} size={34}/><b>+{item.enhance ?? 0}</b></> : <strong>+{spare && <i/>}</strong>}
            <span>{SLOT_LABELS[slot]}{locked && <small>{{armor:'金丹启',ornament:'元婴启',natal:'剑道四阶',weapon:'',artifact:''}[slot]}</small>}</span>
          </button>;
        })}
      </div>
      <section className="gb-bag" data-local-scroll aria-label="藏剑台">
        <div className="gb-progress">
          强化 {level} / {cap}<span><i style={{width: progressPct + '%'}}/></span>
          {nextMilestone ? '距淬锋 ' + (nextMilestone - level) + ' 级' : canStarUp ? '满级 · 可突破' : '已至上限'}
        </div>
        <div className="gb-stock">
          <b>{SLOT_LABELS[o.nativeSlot]} · {pieces.length}</b>
          <span data-hud-target="stones"><ItemMark id="spiritStones" size={17}/>{formatNumber(state.spiritStones)}</span>
          {disclosure.showEssenceCurrency && <span><ItemMark id="relicEssence" size={17}/>{formatNumber(state.relicEssence)}</span>}
          <button data-gear="library" onClick={() => library?.(o.nativeSlot)}><BookOpen size={15}/>全部法宝图录</button>
        </div>
        <div className="gb-row" data-local-scroll aria-label="兵刃行囊">
          {pieces.map(x => <button key={x.id} data-grade={grade(x)} data-original={x.id} data-weapon={x.species}
            aria-label={identity(x) + ' +' + (x.enhance ?? 0) + ' ' + stateOf(x)} aria-pressed={x.id === id} onClick={() => choose(x)}>
            <ItemMark id={x.species} size={48}/>
            <b>+{x.enhance ?? 0}</b>{Object.values(book.slots).includes(x.id) && <em>已佩</em>}
            <span>{nameOf(x)}</span>
          </button>)}
          <NextRelic item={nextRelic(state, o.nativeSlot, species)} inspect={inspectItem}/>
        </div>
        {note && <small role="status">{note}</small>}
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

      </section>

      {primaryBar}
    </div>
  );
}
