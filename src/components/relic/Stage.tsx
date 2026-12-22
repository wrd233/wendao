import { useEffect, useRef, useState } from 'react';
import { ActionForgeButton, GameSlotGrid, JadeCard, JadePopover, StatDeltaRow } from '../gameUi';
import { relicCombatForm } from '../../engine/combat/combatForm';
import { useVisitedAssets } from '../layout/useVisitedAssets';
import { inkSynth } from '../../audio/inkSynth';
import {
  enhanceBonusFor,
  enhanceCapFor,
  enhanceStepDelta,
  trainingPrice24,
} from '../../engine/natalCraft/growth/training';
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
  flying_sword: ['御剑', '照水往返', '双锋折影', '万剑织阵', '回剑分出两道侧弧，同敌只受一击'],
  heavy_melee: ['斩岳', '重锋扫劈', '镇山护反', '山河镇域', '重劈命中后护身一秒，减伤 35%，反震一次'],
} as const;

function EvolutionStrip({ species, realmIndex }: { species: string; realmIndex: number }) {
  const form = relicCombatForm(species);
  if (form !== 'flying_sword' && form !== 'heavy_melee') return null;
  const [name, first, second, third, skill] = EVOLUTION[form];
  const tier2 = realmIndex >= 2;
  const tier3 = realmIndex >= 5;
  return (
    <div className="edge-card v8-evo-strip" aria-label="兵形三阶进化">
      <div className="v8-evo-head">
        <small>{name} · 兵形三阶</small>
        <span>{skill}</span>
      </div>
      <ol>
        <li aria-current={!tier2} className="is-lit">
          一阶 · {first}
        </li>
        <li aria-current={tier2 && !tier3} className={tier2 ? 'is-lit' : ''}>
          二阶 · {second}
          <small>{tier2 ? '已启' : '筑基启'}</small>
        </li>
        <li aria-current={tier3} className={tier3 ? 'is-lit' : ''}>
          三阶 · {third}
          <small>{tier3 ? '已启' : '化神启'}</small>
        </li>
      </ol>
    </div>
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
  const { memory, navigateTo } = useSceneUi();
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
  const [essenceShortPrompt, setEssenceShortPrompt] = useState<{ need: number; have: number } | null>(null);
  const pane = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => shine(''), 1600);
    return () => clearTimeout(timer);
  }, [flash, pulse]);

  const current = book.items.find((x) => x.id === book.slots.weapon);
  const o =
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

  // Compute +5 batch cost when affordable
  const canBatch5 = worn && owned && level + 5 <= cap;
  const batch5Cost = canBatch5
    ? Array.from({ length: 5 }, (_, idx) => trainingPrice24('enhance', level + 1 + idx).stones).reduce(
        (sum, n) => sum + n,
        0,
      )
    : 0;
  const affordableBatch5 = canBatch5 && state.spiritStones >= batch5Cost;

  const statLabel = o.nativeSlot === 'armor' ? '守势' : '攻势';
  const currentBoostPct = (enhanceBonusFor(level) + (o.quality ?? 0) * 0.07) * 100;
  const nextStepPct = !atCap && owned ? enhanceStepDelta(level + 1) * 100 : 0;

  // Compare delta when previewing an unworn item against currently equipped in same slot
  const equippedInSlot = book.items.find((x) => x.id === book.slots[o.nativeSlot]);
  const equippedBoostPct = equippedInSlot
    ? (enhanceBonusFor(equippedInSlot.enhance ?? 0) + (equippedInSlot.quality ?? 0) * 0.07) * 100
    : 0;

  function choose(x: Piece) {
    setEssenceShortPrompt(null);
    shine('');
    say('');
    pick(x.id);
    inkSynth.play({ kind: 'draw' });
  }

  function quickEquip() {
    setEssenceShortPrompt(null);
    const action: api.OriginalAction23 = { type: 'life', action: { kind: 'equip', id } };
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
    inkSynth.play({ kind: 'draw' });
    shine(`已佩 · ${nameOf(o)}`);
    bumpPulse((n) => n + 1);
    say(`已换上 ${nameOf(o)}`);
  }

  function quickEnhance(steps = 1) {
    setEssenceShortPrompt(null);
    let lastLevel = level;
    let totalGainPct = 0;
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
      totalGainPct += enhanceStepDelta(nextLv) * 100;
      lastLevel = nextLv;
    }
    if (lastLevel > level) {
      shine(`${statLabel} +${totalGainPct.toFixed(1)}% ▲`);
      bumpPulse((n) => n + 1);
      inkSynth.play({ kind: 'draw' });
      const reachedCap = lastLevel >= cap;
      say(
        reachedCap && o.stars < 5
          ? `强化满 ${lastLevel} 级 · 可升星突破至 ${o.stars + 1}★`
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

  const primaryBar = (
    <div className="ui-bar v8-gear-cta">
      {!owned ? (
        <ActionForgeButton tone="jade" disabled>
          非本世真身
        </ActionForgeButton>
      ) : !worn ? (
        <ActionForgeButton
          tone="gold"
          className="main"
          data-try-equip
          data-guide="gear-inspect"
          disabled={!book.canWrite}
          onClick={quickEquip}
        >
          {o.nativeSlot === 'weapon' ? '换上此兵' : '换上此物'}
        </ActionForgeButton>
      ) : canStarUp ? (
        <ActionForgeButton
          tone="gold"
          className="main is-star-morph"
          data-star-breakthrough
          data-relic-grow
          disabled={!book.canWrite || state.spiritStones < starCost.stones}
          affordable={state.spiritStones >= starCost.stones && (state.relicEssence ?? 0) >= starCost.essence}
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
            tone="gold"
            className="main"
            data-quick-growth
            data-relic-grow
            data-guide="gear-inspect"
            disabled={!book.canWrite || state.spiritStones < nextEnhanceCost}
            affordable={state.spiritStones >= nextEnhanceCost}
            cost={
              state.spiritStones < nextEnhanceCost ? (
                `缺 ${formatNumber(Math.ceil(nextEnhanceCost - state.spiritStones))}`
              ) : (
                <>
                  <ItemMark id="spiritStones" size={15} />
                  {formatNumber(nextEnhanceCost)}
                </>
              )
            }
            onClick={() => quickEnhance(1)}
          >
            强化
          </ActionForgeButton>
          {affordableBatch5 && (
            <ActionForgeButton
              tone="jade"
              className="v8-batch5-btn"
              disabled={!book.canWrite}
              cost={
                <>
                  <ItemMark id="spiritStones" size={13} />
                  {formatNumber(batch5Cost)}
                </>
              }
              onClick={() => quickEnhance(5)}
            >
              连强 +5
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
      <div className="alcove" data-grade={grade(o)} data-flash={!!flash} data-pulse={pulse}>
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
              每星解锁 20 级强化；满级后可升星突破。化神期开启 150 级破限，大乘/飞升开启 200 级仙阶破限。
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
              {starGlyphs(o.stars)} · +{level}
            </span>
            {bound && <span className="votive">本命契</span>}
          </div>
        </div>

        {worn ? (
          canStarUp ? (
            <StatDeltaRow
              rows={[
                { label: '星级', before: o.stars, after: o.stars + 1, unit: '★' },
                { label: '强化上限', before: cap, after: enhanceCapFor({ stars: o.stars + 1 }, state), unit: '级' },
              ]}
            />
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
        ) : (
          <StatDeltaRow
            rows={[
              {
                label: statLabel,
                before: equippedBoostPct,
                after: currentBoostPct,
                unit: '%',
                format: (n) => n.toFixed(1),
              },
              {
                label: '强化',
                before: equippedInSlot?.enhance ?? 0,
                after: level,
              },
            ]}
          />
        )}
      </div>

      <section ref={pane} data-local-scroll aria-label="藏剑台" tabIndex={0}>
        <div className="stage-head">
          <h2>{nameOf(o)}</h2>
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
            {atCap && o.stars === 5 && <small className="v8-cap-badge">{capStatusLabel}</small>}
          </div>
        </div>

        <EvolutionStrip species={species} realmIndex={state.realmIndex} />

        <div className="stage-wallet num-tabular" aria-label="当前灵资">
          <JadePopover
            title="灵石 · 来源与用途"
            trigger={
              <span className="v8-wallet-pill">
                <ItemMark id="spiritStones" size={14} />
                灵石 {formatNumber(Math.floor(state.spiritStones))}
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
