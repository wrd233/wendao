import './grandTowerUi.css';
import { useEffect, useState } from 'react';
import { Flame, Gift, ShieldAlert, Sparkles, Swords } from 'lucide-react';
import { grandIdleStonesPerMin } from '../../../data/grandTower';
import { type GrandLootBox, type HorizonMilestone, toGrandStageRef } from '../../../data/grandTowerContract';
import { readHeartDemonSnapshot } from '../../../engine/heartDemonEngine';
import { readHorizonMilestones } from '../../../engine/horizonMilestones';
import { useWorldStore as useGameStore } from '../../../store/worldStore';
import { formatNumber } from '../../../utils/format';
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p style={{ margin: 0, color: '#f3ecdc', fontWeight: 600 }}>{preview.title}（{preview.badge}）</p>
            <p style={{ margin: 0, color: '#b7afa0', fontSize: 13 }}>
              通关第 {preview.label} 关后，挂机灵石产速将升至{' '}
              <strong style={{ color: '#e5b95c' }}>{formatNumber(grandIdleStonesPerMin(preview.stage))}/分</strong>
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

export function GrandLootBoxModal({ onClose }: { onClose: () => void }) {
  const boxes = useGameStore((s) => s.heartDemonPool?.pendingBoxes ?? []);
  const openBox = useGameStore((s) => s.openGrandLootBox);
  const [step, setStep] = useState<'jade' | 'gold' | 'crimson'>('jade');
  const [revealed, setRevealed] = useState<GrandLootBox | null>(null);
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

  if (!current) return null;

  function handleCrack() {
    if (!boxes[0]) return;
    const opened = openBox(boxes[0].id);
    if (opened) {
      setBlockedNote('');
      setRevealed(opened);
    } else {
      setBlockedNote('此器匣需先在藏剑阁佩带本命主兵（且主兵未满阶）方可启封');
    }
  }

  return (
    <InkDialog title={revealed ? `已启封 · ${revealed.label}` : `待启秘匣（余 ${boxes.length} 只）`} eyebrow="机缘开匣" onClose={onClose}>
      <div className="gt-box-stage">
        <div className="gt-box-orb" data-step={revealed ? step : current.rarity}>
          {revealed ? (step === 'crimson' ? '红' : step === 'gold' ? '金' : '青') : '匣'}
        </div>
        <p style={{ margin: 0, fontWeight: 700, color: '#f3ecdc' }}>{current.label} · 第 {toGrandStageRef(current.stage).label} 关</p>
        {revealed ? (
          <div className="gt-box-rewards">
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
          <p style={{ margin: 0, fontSize: 12, color: blockedNote ? '#e8b365' : '#b7afa0' }}>
            {blockedNote || '轻启秘匣，品阶随灵光逐重升华'}
          </p>
        )}
        <div style={{ display: 'flex', gap: 10 }}>
          {!revealed ? (
            <button type="button" className="ink-primary" onClick={handleCrack}>启封秘匣</button>
          ) : boxes.length > 0 ? (
            <button type="button" className="ink-primary" onClick={() => setRevealed(null)}>启封下一只（余 {boxes.length}）</button>
          ) : null}
          <button type="button" className="ink-action" onClick={onClose}>收囊</button>
        </div>
      </div>
    </InkDialog>
  );
}

export interface GrandChainReportData {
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
  onReturn,
  onOpenBoxes,
}: {
  data: GrandChainReportData;
  onContinue: () => void;
  onReturn: () => void;
  onOpenBoxes?: () => void;
}) {
  const surgePct = data.idleStart > 0 ? Math.round(((data.idleEnd / data.idleStart) - 1) * 100) : data.idleEnd > 0 ? 100 : 0;
  const heading = data.reason === 'domain_clear'
    ? '斩破镇域大妖王！'
    : data.reason === 'voluntary'
      ? '见好就收 · 全额落袋'
      : '撞上硬墙 · 战果已保底';
  const startLabel = toGrandStageRef(data.startStage).label;
  const endLabel = data.lastCleared >= data.startStage ? toGrandStageRef(data.lastCleared).label : startLabel;

  return (
    <div className="gt-report-overlay" role="dialog" aria-label="本趟连闯总战报" data-v9="chain-report">
      <div className="gt-report-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div>
            <small style={{ color: '#e5b95c', fontSize: 11, letterSpacing: '0.08em' }}>本趟连闯总战报</small>
            <h3 style={{ margin: '2px 0 0', fontSize: 18, color: '#fff6dc' }}>{heading}</h3>
          </div>
          {data.reason === 'defeat' ? <ShieldAlert size={22} color="#e5534b" /> : <Swords size={22} color="#e5b95c" />}
        </div>

        <div className="gt-report-surge">
          <small>挂机灵石产速跃升（过关即刻生效）</small>
          <strong>
            {formatNumber(data.idleStart)}/分 → {formatNumber(data.idleEnd)}/分
            {surgePct > 0 && <em>+{surgePct}%</em>}
          </strong>
        </div>

        <div className="gt-report-grid">
          <div className="gt-report-stat">
            <span>本次连破</span>
            <strong>{data.clears} 关（{startLabel} → {endLabel}）</strong>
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
          {data.boxesEarned > 0 && onOpenBoxes && (
            <button type="button" className="gt-demon-btn is-gold" onClick={onOpenBoxes}>立即手拆秘匣</button>
          )}
          <button type="button" className="ink-action" onClick={onReturn}>回塔前整备</button>
          <button type="button" className="ink-primary" onClick={onContinue}>再闯锁妖塔</button>
        </div>
      </div>
    </div>
  );
}
