import { PracticeEntry } from './PracticeEntry';
import type { DefeatReading } from '../../towerInk/battleReport';
import { useEffect, useState } from 'react';
import { Flame, Gift, Sparkles } from 'lucide-react';
import { inkSynth } from '../../../audio/inkSynth';
import { grandIdleStonesPerMin } from '../../../data/grandTower';
import { type GrandLootBox, type HorizonMilestone, toGrandStageRef } from '../../../data/grandTowerContract';
import { resolveUnifiedAsset, UNIFIED_RARITY_FRAMES } from '../../../data/unifiedArtManifest';
import { readHeartDemonSnapshot } from '../../../engine/heartDemonEngine';
import { readHorizonMilestones } from '../../../engine/horizonMilestones';
import { useWorldStore as useGameStore } from '../../../store/worldStore';
import { formatNumber } from '../../../utils/format';
import { InvestmentReading } from '../../relic/InvestmentReading';
import { diagnosePrimaryBottleneck, type BottleneckDiagnosis } from '../../../engine/bottleneckDiagnosis';
import { Action, LootTray, RiteStamp, SilkScroll } from '../../system';

export function HorizonBar({ compact = false, onJumpTower }: { compact?: boolean; onJumpTower?: () => void }) {
  const scale = useGameStore((s) => s.grandTowerScale);
  const best = useGameStore((s) => s.bestTowerWave);
  const [preview, setPreview] = useState<HorizonMilestone | null>(null);
  if (scale !== 600) return null;
  const items = readHorizonMilestones({ bestTowerWave: best }, compact ? 1 : 2);
  if (!items.length) return null;

  if (compact) {
    const first = items[0];
    return (
      <button
        type="button"
        className="gt-hub-horizon-pill"
        data-v9="hub-horizon"
        onClick={onJumpTower}
        title={`再破 ${first.stagesAway} 关达成 ${first.label}：${first.previewSummary}`}
      >
        <Sparkles size={13} aria-hidden="true" />
        <strong>再破 {first.stagesAway} 关</strong>
        <span>{first.label} · {first.title}</span>
      </button>
    );
  }

  return (
    <section className="gt-horizon" aria-label="前方目标预告">
      <div className="gt-horizon-row">
        {items.map((item) => (
          <button
            key={item.stage}
            type="button"
            className={`gt-horizon-card is-${item.kind}`}
            data-v9-horizon={item.label}
            onClick={() => setPreview(item)}
          >
            <span className="gt-horizon-main">
              <span className="gt-horizon-kicker">再破 {item.stagesAway} 关 → 第 {item.label} 关</span>
              <span className="gt-horizon-title">{item.title}</span>
            </span>
            <span className="gt-horizon-badge">{item.badge}</span>
          </button>
        ))}
      </div>
      {preview && (
        <SilkScroll
          title={`前方目标 · 第 ${preview.label} 关`}
          eyebrow={`还差 ${preview.stagesAway} 关`}
          onClose={() => setPreview(null)}
          actions={<Action tone="battle" size="compact" verb="知道了" onIntent={() => setPreview(null)} />}
        >
          <p className="wd-t3" style={{ fontWeight: 700 }}>{preview.title}（{preview.badge}）</p>
          <p className="wd-t2 wd-num" style={{ color: 'var(--wd-quiet)' }}>
            通关第 {preview.label} 关后，挂机灵石产速将升至{' '}
            <strong style={{ color: 'var(--wd-ochre)' }}>{formatNumber(grandIdleStonesPerMin(preview.stage))}/分</strong>
            ，并开启对应节点。
          </p>
        </SilkScroll>
      )}
    </section>
  );
}

export function HeartDemonBar({ onOpenBoxes }: { onOpenBoxes?: () => void }) {
  const state = useGameStore((s) => s);
  const ignite = useGameStore((s) => s.igniteHeartDemon);
  const calm = useGameStore((s) => s.calmHeartDemon);
  if (state.grandTowerScale !== 600) return null;
  const snap = readHeartDemonSnapshot(state);
  const boxes = snap.pool.pendingBoxes;
  if (!snap.unlocked && boxes.length === 0) return null;

  return (
    <section
      data-tier={snap.tier.id}
      data-v9="heart-demon-bar"
      aria-label="外部心魔劫煞"
      style={{
        display: 'grid',
        gap: 'var(--wd-space-8)',
        padding: 'var(--wd-space-12)',
        border: 'var(--wd-border) solid var(--wd-line-soft)',
        borderRadius: 'var(--wd-radius-small)',
        background: 'var(--wd-silk)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
        <span className="wd-t2 wd-num" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-4)', fontWeight: 700 }}>
          <Flame size={15} aria-hidden="true" />
          心魔 · {snap.tier.name}（{snap.gauge}/100）
        </span>
        <span className="wd-t1 wd-num" style={{ color: 'var(--wd-quiet)' }}>
          怪血 ×{snap.tier.enemyHpMult.toFixed(2)} · 乱入 {Math.round(snap.tier.baseIntrusionRate * 100)}% · 劫池 ×{snap.tier.poolMultiplier.toFixed(1)}
        </span>
      </div>

      <div
        role="meter"
        aria-label="外部心魔刻度"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={snap.gauge}
        style={{
          blockSize: '6px',
          borderRadius: 'var(--wd-radius-round)',
          background: 'rgba(24, 54, 57, 0.14)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            blockSize: '100%',
            inlineSize: `${snap.gauge}%`,
            background: snap.gauge >= 70 ? 'var(--wd-cinnabar)' : snap.gauge >= 30 ? 'var(--wd-aster)' : 'var(--wd-jade)',
          }}
        />
      </div>

      <p className="wd-t1 wd-num" style={{ color: 'var(--wd-quiet)' }}>
        新前沿：第 {toGrandStageRef(snap.frontier + 1).label} 关
        {snap.claritySec > 0 ? ` · 道心通明 +30%（${Math.ceil(snap.claritySec / 60)}分）` : ''}
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }}>
        {snap.unlocked && (
          <>
            <Action tone="secondary" size="compact" verb="引煞(30)" state={snap.canIgnite30 ? 'idle' : 'disabled'} onIntent={() => ignite(30)} />
            <Action tone="secondary" size="compact" verb="燃魔(70)" state={snap.canIgnite70 ? 'idle' : 'disabled'} onIntent={() => ignite(70)} />
            <Action tone="secondary" size="compact" verb="静心涤魔" state={snap.canCalm ? 'idle' : 'disabled'} onIntent={() => calm()} />
          </>
        )}
        {boxes.length > 0 && onOpenBoxes && (
          <Action
            tone="rite"
            size="compact"
            icon={<Gift size={14} aria-hidden="true" />}
            verb={`手拆秘匣 ×${boxes.length}`}
            dataAttrs={{ 'data-v9': 'open-boxes' }}
            onIntent={onOpenBoxes}
          />
        )}
      </div>
    </section>
  );
}

const EMPTY_LOOT_BOXES: GrandLootBox[] = [];

export function GrandLootBoxModal({ onClose }: { onClose: () => void }) {
  const boxes = useGameStore((s) => s.heartDemonPool?.pendingBoxes ?? EMPTY_LOOT_BOXES);
  const openBox = useGameStore((s) => s.openGrandLootBox);
  const [step, setStep] = useState<'jade' | 'gold' | 'crimson'>('jade');
  const [revealed, setRevealed] = useState<GrandLootBox | null>(null);
  const [batchSummary, setBatchSummary] = useState<{
    opened: number;
    stones: number;
    essence: number;
    reforgeStones: number;
    seekTokens: number;
    embryos: number;
    highest: 'jade' | 'gold' | 'crimson';
  } | null>(null);
  const [blockedNote, setBlockedNote] = useState<string>('');
  const current = revealed ?? boxes[0] ?? null;

  useEffect(() => {
    if (!revealed) return;
    setStep('jade');
    const t1 = window.setTimeout(() => {
      if (revealed.rarity === 'gold' || revealed.rarity === 'crimson') setStep('gold');
    }, 180);
    const t2 = window.setTimeout(() => {
      if (revealed.rarity === 'crimson') setStep('crimson');
    }, 380);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [revealed]);

  if (!current && !batchSummary) return null;

  const visualTier = batchSummary ? batchSummary.highest : revealed ? step : current!.rarity;
  const frameSrc =
    visualTier === 'crimson'
      ? UNIFIED_RARITY_FRAMES.mythic.src
      : visualTier === 'gold'
        ? UNIFIED_RARITY_FRAMES.legendary.src
        : UNIFIED_RARITY_FRAMES.rare.src;
  const chestSrc = resolveUnifiedAsset('hud', 'chest_full').src;

  function handleCrack() {
    if (!boxes[0]) return;
    setBatchSummary(null);
    const opened = openBox(boxes[0].id);
    if (opened) {
      inkSynth.playChime(opened.rarity === 'crimson' ? 5 : opened.rarity === 'gold' ? 4 : 2);
      setBlockedNote('');
      setRevealed(opened);
    } else {
      setBlockedNote('此器匣需先在藏剑阁佩带未满阶本命主兵方可启封。');
    }
  }

  function handleCrackAll() {
    const queue = [...(useGameStore.getState().heartDemonPool?.pendingBoxes ?? [])];
    if (!queue.length) return;
    let opened = 0;
    let stones = 0;
    let essence = 0;
    let reforgeStones = 0;
    let seekTokens = 0;
    let embryos = 0;
    let highest: 'jade' | 'gold' | 'crimson' = 'jade';
    for (const box of queue) {
      const res = openBox(box.id);
      if (!res) continue;
      opened++;
      stones += res.stones;
      essence += res.essence;
      reforgeStones += res.reforgeStones ?? 0;
      seekTokens += res.seekTokens ?? 0;
      if (res.embryo) embryos++;
      if (res.rarity === 'crimson') highest = 'crimson';
      else if (res.rarity === 'gold' && highest === 'jade') highest = 'gold';
    }
    if (opened > 0) {
      inkSynth.playBreakthrough();
      setRevealed(null);
      setBlockedNote('');
      setBatchSummary({ opened, stones, essence, reforgeStones, seekTokens, embryos, highest });
    } else {
      setBlockedNote('当前秘匣需先佩带未满阶本命主兵方可启封。');
    }
  }

  const settledEntries = batchSummary
    ? [
        batchSummary.stones > 0 ? { id: 'stones', label: '灵石', amount: `+${formatNumber(batchSummary.stones)}` } : null,
        batchSummary.essence > 0 ? { id: 'essence', label: '器魄', amount: `+${formatNumber(batchSummary.essence)}` } : null,
        batchSummary.reforgeStones > 0 ? { id: 'reforge', label: '洗练石', amount: `+${batchSummary.reforgeStones}` } : null,
        batchSummary.seekTokens > 0 ? { id: 'tokens', label: '请星令', amount: `+${batchSummary.seekTokens}` } : null,
        batchSummary.embryos > 0 ? { id: 'embryo', label: '主兵跨阶胚', amount: `×${batchSummary.embryos}` } : null,
      ].filter((e): e is { id: string; label: string; amount: string } => e !== null)
    : revealed
      ? [
          revealed.stones > 0 ? { id: 'stones', label: '灵石', amount: `+${formatNumber(revealed.stones)}` } : null,
          revealed.essence > 0 ? { id: 'essence', label: '器魄', amount: `+${revealed.essence}` } : null,
          (revealed.reforgeStones ?? 0) > 0 ? { id: 'reforge', label: '洗练石', amount: `+${revealed.reforgeStones}` } : null,
          (revealed.seekTokens ?? 0) > 0 ? { id: 'tokens', label: '请星令', amount: `+${revealed.seekTokens}` } : null,
          revealed.embryo ? { id: 'embryo', label: '主兵跨阶胚', amount: '+1' } : null,
        ].filter((e): e is { id: string; label: string; amount: string } => e !== null)
      : [];

  return (
    <SilkScroll
      title={
        batchSummary
          ? `连开 ${batchSummary.opened} 只秘匣`
          : revealed
            ? `已启封 · ${revealed.label}`
            : `待启秘匣（余 ${boxes.length} 只）`
      }
      eyebrow="机缘开匣"
      onClose={onClose}
      actions={
        <>
          {!revealed && !batchSummary ? (
            <>
              <Action tone="rite" size="compact" verb="启封秘匣" onIntent={handleCrack} />
              {boxes.length > 1 && (
                <Action tone="secondary" size="compact" verb={`全开 ×${boxes.length}`} onIntent={handleCrackAll} />
              )}
            </>
          ) : boxes.length > 0 ? (
            <>
              <Action
                tone="battle"
                size="compact"
                verb={`再启一只（余 ${boxes.length}）`}
                onIntent={() => {
                  setRevealed(null);
                  setBatchSummary(null);
                }}
              />
              {boxes.length > 1 && (
                <Action tone="secondary" size="compact" verb={`全开余下 ×${boxes.length}`} onIntent={handleCrackAll} />
              )}
            </>
          ) : null}
          <Action tone="secondary" size="compact" verb="收囊" onIntent={onClose} />
        </>
      }
    >
      <div style={{ display: 'grid', justifyItems: 'center', gap: 'var(--wd-space-12)' }}>
        <div
          data-step={visualTier}
          style={{
            position: 'relative',
            inlineSize: '104px',
            blockSize: '104px',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <img src={frameSrc} alt="" aria-hidden="true" draggable={false} style={{ position: 'absolute', inset: 0, inlineSize: '100%', blockSize: '100%' }} />
          <img src={chestSrc} alt="" aria-hidden="true" draggable={false} style={{ position: 'relative', inlineSize: '68px', blockSize: '68px', objectFit: 'contain' }} />
        </div>

        <p className="wd-t3" style={{ fontWeight: 700, textAlign: 'center' }}>
          {batchSummary
            ? `共启封 ${batchSummary.opened} 只秘匣，所得已收好`
            : `${current!.label} · 第 ${toGrandStageRef(current!.stage).label} 关`}
        </p>

        {(batchSummary || revealed) ? (
          <div style={{ inlineSize: '100%' }}>
            <LootTray
              receiptKey={batchSummary ? `batch-${batchSummary.opened}` : `box-${revealed?.id}`}
              title="开匣所得"
              settled={settledEntries.length ? settledEntries : [{ id: 'spirit', label: '主兵灵性', amount: '+25' }]}
            />
          </div>
        ) : (
          <p className="wd-t2" style={{ color: blockedNote ? 'var(--wd-loss)' : 'var(--wd-quiet)', textAlign: 'center' }}>
            {blockedNote || '轻启秘匣，品阶随灵光沉定。'}
          </p>
        )}
      </div>
    </SilkScroll>
  );
}

export interface GrandChainReportData {
  defeat?: { floor: number; timeout: boolean; reading?: DefeatReading };
  reason: 'voluntary' | 'domain_clear' | 'defeat';
  startStage: number;
  lastCleared: number;
  clears: number;
  stonesGained: number;
  poolPayout: number;
  idleStart: number;
  idleEnd: number;
  boxesEarned: number;
  intrusionsSlain: number;
}

export function GrandChainReport({
  data,
  onContinue,
  onAdvice,
  onReturn,
  onOpenBoxes,
}: {
  data: GrandChainReportData;
  onAdvice?: (action: BottleneckDiagnosis) => void;
  onContinue: () => void;
  onReturn: () => void;
  onOpenBoxes?: () => void;
}) {
  const [advice] = useState(() =>
    data.defeat ? diagnosePrimaryBottleneck(useGameStore.getState(), { blockedFloor: data.defeat.floor }) : null,
  );
  const surgePct = data.idleStart > 0 ? Math.round((data.idleEnd / data.idleStart - 1) * 100) : data.idleEnd > 0 ? 100 : 0;
  const outcome = data.reason === 'domain_clear' ? 'win' : data.reason === 'voluntary' ? 'withdraw' : 'loss';
  const heading =
    data.reason === 'domain_clear'
      ? '斩破镇域大妖王'
      : data.reason === 'voluntary'
        ? '见好就收 · 已稳妥收好'
        : data.defeat
          ? `${toGrandStageRef(data.defeat.floor).label} · ${data.defeat.timeout ? '时辰尽了，未能过关' : '此战未能守住'}`
          : '本趟战果已收好';
  const startLabel = toGrandStageRef(data.startStage).label;
  const endLabel = data.lastCleared >= data.startStage ? toGrandStageRef(data.lastCleared).label : startLabel;
  const totalStones = data.stonesGained + data.poolPayout;

  const settled = [
    ...(totalStones > 0 ? [{ id: 'stones', label: '总获灵石', amount: `+${formatNumber(totalStones)}` }] : []),
    ...(data.poolPayout > 0
      ? [{ id: 'pool', label: '心魔劫池', amount: `+${formatNumber(data.poolPayout)}`, note: data.reason === 'defeat' ? '未锁折半' : '已含于总石' }]
      : []),
    ...(data.intrusionsSlain > 0 ? [{ id: 'intrusions', label: '斩落乱入', amount: `×${data.intrusionsSlain}` }] : []),
  ];
  const pending = data.boxesEarned > 0 ? [{ id: 'boxes', label: '待启秘匣', amount: `×${data.boxesEarned}`, note: '待启' }] : [];

  return (
    <div
      className="wd-report-overlay"
      data-ui="v16"
      role="dialog"
      aria-label="本趟连闯战报"
      data-v9="chain-report"
    >
      <div className="wd-report-sheet" data-local-scroll="">
        <RiteStamp
          outcome={outcome}
          sealText={outcome === 'win' ? '破域' : outcome === 'withdraw' ? '收手' : '未破'}
          title={heading}
          evidence={
            <span className="wd-num">
              {data.clears > 0 ? `连破 ${data.clears} 关（${startLabel} → ${endLabel}）` : `止步第 ${startLabel} 关`}
              {' · '}
              {surgePct > 0
                ? `每分灵石 ${formatNumber(data.idleStart)} → ${formatNumber(data.idleEnd)}（+${surgePct}%）`
                : `当前每分 ${formatNumber(data.idleEnd)} 灵石`}
            </span>
          }
          gains={
            <LootTray
              receiptKey={`chain-${data.startStage}-${data.lastCleared}-${data.clears}`}
              title="本趟所得"
              settled={settled}
              pending={pending}
              emptyText="本趟尚无新增灵石"
              reveal="instant"
            />
          }
          next={
            <>
              {data.boxesEarned > 0 && onOpenBoxes && (
                <Action tone="rite" size="compact" verb={`手拆秘匣 ×${data.boxesEarned}`} onIntent={onOpenBoxes} />
              )}
              {(!advice || advice.system !== 'combat') && (
                <Action tone="secondary" size="compact" verb="回塔前整备" onIntent={onReturn} />
              )}
              <Action tone={advice ? 'secondary' : 'battle'} size="compact" verb="再闯锁妖塔" onIntent={onContinue} />
            </>
          }
        >
          {data.defeat?.reading && (
            <PracticeEntry floor={data.defeat.floor} plan={data.defeat.reading.plan} prior={data.defeat.reading} />
          )}

          <div className="wd-stat-grid wd-num">
            <div className="wd-stat-cell">
              <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>本次连破</span>
              <strong className="wd-t2">{data.clears ? `${data.clears} 关（${startLabel} → ${endLabel}）` : '本趟未过关'}</strong>
            </div>
            <div className="wd-stat-cell">
              <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>总获灵石</span>
              <strong className="wd-t2">+{formatNumber(totalStones)}</strong>
            </div>
            <div className="wd-stat-cell">
              <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>心魔劫池落袋</span>
              <strong className="wd-t2">
                {data.poolPayout > 0 ? `+${formatNumber(data.poolPayout)}` : '0'}
                {data.reason === 'defeat' ? '（未锁折半）' : ''}
              </strong>
            </div>
            <div className="wd-stat-cell">
              <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>乱入与秘匣</span>
              <strong className="wd-t2">斩 {data.intrusionsSlain} 尊 · 匣 ×{data.boxesEarned}</strong>
            </div>
          </div>

          {data.defeat && advice && onAdvice && (
            <div
              data-bottleneck={advice.kind}
              style={{
                display: 'grid',
                gap: 'var(--wd-space-8)',
                padding: 'var(--wd-space-12)',
                border: 'var(--wd-border) solid var(--wd-line-soft)',
                borderRadius: 'var(--wd-radius-small)',
                background: 'var(--wd-silk)',
              }}
            >
              {!data.defeat.reading && <p className="wd-t2">{advice.causeAction}</p>}
              {useGameStore.getState().unlockedSystems.includes('gear') && (
                <InvestmentReading floor={data.defeat.floor} />
              )}
              <Action
                tone="battle"
                size="compact"
                verb={advice.system === 'combat' ? '回塔前查看' : advice.headline}
                onIntent={() => onAdvice(advice)}
              />
            </div>
          )}
        </RiteStamp>
      </div>
    </div>
  );
}
