import { PracticeEntry } from './PracticeEntry';
import type { DefeatReading } from '../../towerInk/battleReport';
import './grandTowerUi.css';
import { useEffect, useState } from 'react';
import { Flame, Gift, ShieldAlert, Sparkles, Swords } from 'lucide-react';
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
import { InkDialog } from '../../modals/InkDialog';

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
        <InkDialog title={`前方目标 · 第 ${preview.label} 关`} eyebrow={`还差 ${preview.stagesAway} 关`} onClose={() => setPreview(null)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '6px 14px 14px' }}>
            <p style={{ margin: 0, color: '#2f1b08', fontWeight: 800, fontSize: 15 }}>{preview.title}（{preview.badge}）</p>
            <p style={{ margin: 0, color: '#53391f', fontSize: 13.5, lineHeight: 1.55 }}>
              通关第 {preview.label} 关后，挂机灵石产速将升至{' '}
              <strong style={{ color: '#8a4606' }}>{formatNumber(grandIdleStonesPerMin(preview.stage))}/分</strong>
              ，并解锁对应里程碑节点。
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" className="ink-primary" onClick={() => setPreview(null)}>知道了</button>
            </div>
          </div>
        </InkDialog>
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
    <section className="gt-demon-bar" data-tier={snap.tier.id} data-v9="heart-demon-bar" aria-label="外部心魔劫煞">
      <div className="gt-demon-head">
        <span className="gt-demon-tier" data-tier={snap.tier.id}>
          <Flame size={15} aria-hidden="true" />
          心魔 · {snap.tier.name}（{snap.gauge} / 100）
        </span>
        <span style={{ fontSize: 12, color: '#b7afa0' }}>
          怪血 ×{snap.tier.enemyHpMult.toFixed(2)} · 乱入 {Math.round(snap.tier.baseIntrusionRate * 100)}% · 劫池 ×{snap.tier.poolMultiplier.toFixed(1)}
        </span>
      </div>
      <div className="gt-demon-track" role="meter" aria-label="外部心魔刻度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={snap.gauge}>
        <div className="gt-demon-fill" data-tier={snap.tier.id} style={{ width: `${snap.gauge}%` }} />
        <span className="gt-demon-ticks" aria-hidden="true">
          <i style={{ left: '30%' }} />
          <i style={{ left: '70%' }} />
        </span>
      </div>
      <div className="gt-demon-meta">
        <span>
          新前沿资格：第 {toGrandStageRef(snap.frontier + 1).label} 关
          {snap.claritySec > 0 ? ` · 道心通明 +30%（${Math.ceil(snap.claritySec / 60)}分）` : ''}
        </span>
        <div className="gt-demon-actions">
          {snap.unlocked && (
            <>
              <button type="button" className="gt-demon-btn is-violet" disabled={!snap.canIgnite30} onClick={() => ignite(30)}>
                引煞躁动(30)
              </button>
              <button type="button" className="gt-demon-btn is-crimson" disabled={!snap.canIgnite70} onClick={() => ignite(70)}>
                燃魔入劫(70)
              </button>
              <button type="button" className="gt-demon-btn" disabled={!snap.canCalm} onClick={() => calm()}>
                静心涤魔
              </button>
            </>
          )}
          {boxes.length > 0 && onOpenBoxes && (
            <button type="button" className="gt-demon-btn is-gold" data-v9="open-boxes" onClick={onOpenBoxes}>
              <Gift size={13} aria-hidden="true" style={{ marginRight: 4, verticalAlign: -2 }} />
              手拆秘匣 ×{boxes.length}
            </button>
          )}
        </div>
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
      setBlockedNote('此器匣需先在藏剑阁佩带本命主兵（且主兵未满阶）方可启封');
    }
  }

  function handleCrackAll() {
    const queue = [...useGameStore.getState().heartDemonPool?.pendingBoxes ?? []];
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
      setBlockedNote('当前秘匣需先佩带未满阶本命主兵方可启封');
    }
  }

  return (
    <InkDialog
      title={
        batchSummary
          ? `连开 ${batchSummary.opened} 只秘匣`
          : revealed
            ? `已启封 · ${revealed.label}`
            : `待启秘匣（余 ${boxes.length} 只）`
      }
      eyebrow="机缘开匣"
      onClose={onClose}
    >
      <div className="gt-box-stage">
        <div className="gt-box-orb" data-step={visualTier}>
          <img src={frameSrc} className="gt-box-frame" alt="" aria-hidden="true" draggable={false} />
          <img src={chestSrc} className="gt-box-chest" alt="" aria-hidden="true" draggable={false} />
          <span className="gt-box-tier-seal">
            {visualTier === 'crimson' ? '仙红' : visualTier === 'gold' ? '金光' : '青玉'}
          </span>
        </div>

        <p className="gt-box-title">
          {batchSummary
            ? `共启封 ${batchSummary.opened} 只秘匣，全部战利品已落袋！`
            : `${current!.label} · 第 ${toGrandStageRef(current!.stage).label} 关`}
        </p>

        {batchSummary ? (
          <div className="gt-box-rewards num-tabular">
            {batchSummary.stones > 0 && <span>灵石 +{formatNumber(batchSummary.stones)}</span>}
            {batchSummary.essence > 0 && <span>器魄 +{formatNumber(batchSummary.essence)}</span>}
            {batchSummary.reforgeStones > 0 && <span>洗练石 +{batchSummary.reforgeStones}</span>}
            {batchSummary.seekTokens > 0 && <span>请星令 +{batchSummary.seekTokens}</span>}
            {batchSummary.embryos > 0 && <span>主兵跨阶胚 ×{batchSummary.embryos}</span>}
          </div>
        ) : revealed ? (
          <div className="gt-box-rewards num-tabular">
            {revealed.stones > 0 && <span>灵石 +{formatNumber(revealed.stones)}</span>}
            {revealed.essence > 0 && <span>器魄 +{revealed.essence}</span>}
            {(revealed.reforgeStones ?? 0) > 0 && <span>洗练石 +{revealed.reforgeStones}</span>}
            {(revealed.seekTokens ?? 0) > 0 && <span>寻仙令 +{revealed.seekTokens}</span>}
            {revealed.embryo && <span>主兵品阶 +1（定向跨阶胚）</span>}
            {!revealed.stones && !revealed.essence && !revealed.reforgeStones && !revealed.seekTokens && !revealed.embryo && (
              <span>主兵灵性 +25</span>
            )}
          </div>
        ) : (
          <p className={`gt-box-hint ${blockedNote ? 'is-warn' : ''}`}>
            {blockedNote || '轻启秘匣，品阶随灵光逐重升华'}
          </p>
        )}

        <div className="gt-box-actions">
          {!revealed && !batchSummary ? (
            <>
              <button type="button" className="ink-primary" onClick={handleCrack}>启封秘匣</button>
              {boxes.length > 1 && (
                <button type="button" className="ink-action" onClick={handleCrackAll}>
                  一键全开（×{boxes.length}）
                </button>
              )}
            </>
          ) : boxes.length > 0 ? (
            <>
              <button type="button" className="ink-primary" onClick={() => { setRevealed(null); setBatchSummary(null); }}>
                继续启封（余 {boxes.length}）
              </button>
              {boxes.length > 1 && (
                <button type="button" className="ink-action" onClick={handleCrackAll}>
                  全开余下 ×{boxes.length}
                </button>
              )}
            </>
          ) : null}
          <button type="button" className="ink-action" onClick={onClose}>收囊</button>
        </div>
      </div>
    </InkDialog>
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
  const [advice] = useState(() => data.defeat
    ? diagnosePrimaryBottleneck(useGameStore.getState(), { blockedFloor: data.defeat.floor })
    : null);
  const surgePct = data.idleStart > 0 ? Math.round(((data.idleEnd / data.idleStart) - 1) * 100) : data.idleEnd > 0 ? 100 : 0;
  const heading = data.reason === 'domain_clear'
    ? '斩破镇域大妖王！'
    : data.reason === 'voluntary'
      ? '见好就收 · 全额落袋'
      : data.defeat ? toGrandStageRef(data.defeat.floor).label + (data.defeat.timeout ? ' · 时间耗尽' : ' · 未能守住') : '战果已保底';
  const startLabel = toGrandStageRef(data.startStage).label;
  const endLabel = data.lastCleared >= data.startStage ? toGrandStageRef(data.lastCleared).label : startLabel;

  return (
    <div className="gt-report-overlay" role="dialog" aria-label="本趟连闯总战报" data-v9="chain-report">
      <div className="gt-report-card" data-local-scroll="">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div>
            <small style={{ color: '#e5b95c', fontSize: 11, letterSpacing: '0.08em' }}>本趟连闯总战报</small>
            <h3 style={{ margin: '2px 0 0', fontSize: 18, color: '#fff6dc' }}>{heading}</h3>
          </div>
          {data.reason === 'defeat' ? <ShieldAlert size={22} color="#e5534b" /> : <Swords size={22} color="#e5b95c" />}
        </div>

        {data.defeat?.reading && <PracticeEntry floor={data.defeat.floor} plan={data.defeat.reading.plan} prior={data.defeat.reading}/>}
        <div className="gt-report-surge">
          <small>{surgePct > 0 ? "过关后的挂机收入" : "当前挂机收入"}</small>
          <strong>
            {surgePct > 0 && formatNumber(data.idleStart) + "/分 → "}{formatNumber(data.idleEnd)}/分
            {surgePct > 0 && <em>+{surgePct}%</em>}
          </strong>
        </div>

        <div className="gt-report-grid">
          <div className="gt-report-stat">
            <span>本次连破</span>
            <strong>{data.clears ? data.clears + ' 关（' + startLabel + ' → ' + endLabel + '）' : '本趟未过关'}</strong>
          </div>
          <div className="gt-report-stat">
            <span>总获灵石</span>
            <strong>+{formatNumber(data.stonesGained + data.poolPayout)}</strong>
          </div>
          <div className="gt-report-stat">
            <span>心魔劫池落袋</span>
            <strong>{data.poolPayout > 0 ? `+${formatNumber(data.poolPayout)}` : '0'}{data.reason === 'defeat' ? '（未锁折半）' : ''}</strong>
          </div>
          <div className="gt-report-stat">
            <span>乱入大货 / 秘匣</span>
            <strong>斩 {data.intrusionsSlain} 尊 · 匣 ×{data.boxesEarned}</strong>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {data.defeat && advice && onAdvice && <div className="gt-advice" data-bottleneck={advice.kind}>
            {!data.defeat.reading && <p>{advice.causeAction}</p>}
            {useGameStore.getState().unlockedSystems.includes('gear') && <InvestmentReading floor={data.defeat.floor}/>}
            <button type="button" className="ink-primary" onClick={() => onAdvice(advice)}>
              {advice.system === 'combat' ? '回塔前查看' : advice.headline}
            </button>
          </div>}
          {data.boxesEarned > 0 && onOpenBoxes && (
            <button type="button" className="gt-demon-btn is-gold" onClick={onOpenBoxes}>立即手拆秘匣</button>
          )}
          {(!advice || advice.system !== 'combat') && <button type="button" className="ink-action" onClick={onReturn}>回塔前整备</button>}
          <button type="button" className={advice ? 'ink-action' : 'ink-primary'} onClick={onContinue}>再闯锁妖塔</button>
        </div>
      </div>
    </div>
  );
}
