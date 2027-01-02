import { useEffect, useMemo, useState } from 'react';
import { FastForward, RotateCw, Shield, Swords } from 'lucide-react';
import { inkSynth } from '../../../audio/inkSynth';
import {
  GUARDIAN_FACTIONS,
  GUARDIAN_ROLES,
  STAR_CALL_POOLS,
  STAR_GUARDIAN_MAP,
  type GuardianId,
  type GuardianPoolId,
} from '../../../data/starGuardians';
import { factionEmblemAsset, guardianPortraitAsset, starIconAsset } from '../../../data/towerEcology';
import { readStarGuardians, unlockedGuardianSlots } from '../../../engine/starGuardians/engine';
import type { StarCallOutcome } from '../../../engine/starGuardians/types';
import { useWorldStore } from '../../../store/worldStore';
import { formatNumber } from '../../../utils/format';
import { Action, LootTray, ObjectSlot, RiteStamp, SilkScroll, type LootTrayEntry } from '../../system';
import '../../../styles/scenes/armory.css';

export interface StarCallRevealModalProps {
  outcomes: StarCallOutcome[];
  pool: GuardianPoolId;
  count: 1 | 10;
  currencyCount: number;
  currencyName: string;
  canDraw1: boolean;
  canDraw10: boolean;
  deployedIds?: readonly GuardianId[];
  onDrawAgain: (count: 1 | 10) => void;
  onOpenRoster: (guardianId?: GuardianId) => void;
  onGoTower?: () => void;
  onClose: () => void;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function highestTierOf(outcomes: readonly StarCallOutcome[]): 'venerable' | 'guardian' | 'trace' {
  if (outcomes.some((o) => o.kind === 'guardian' && o.isVenerable)) return 'venerable';
  if (outcomes.some((o) => o.kind === 'guardian')) return 'guardian';
  return 'trace';
}

export function StarCallRevealModal({
  outcomes,
  pool,
  count,
  currencyCount,
  currencyName,
  canDraw1,
  canDraw10,
  deployedIds,
  onDrawAgain,
  onOpenRoster,
  onGoTower,
  onClose,
}: StarCallRevealModalProps) {
  const state = useWorldStore();
  const sg = readStarGuardians(state);
  const slotCap = unlockedGuardianSlots(state);
  const squad = deployedIds ?? sg.activeSquad;

  const tier = useMemo(() => highestTierOf(outcomes), [outcomes]);
  const [skipped, setSkipped] = useState(prefersReducedMotion);
  const [selectedIdx, setSelectedIdx] = useState<number>(() => {
    const hi = outcomes.findIndex((o) => o.kind === 'guardian' && o.isVenerable);
    if (hi >= 0) return hi;
    const g = outcomes.findIndex((o) => o.kind === 'guardian');
    return g >= 0 ? g : 0;
  });

  useEffect(() => {
    const hi = outcomes.findIndex((o) => o.kind === 'guardian' && o.isVenerable);
    const g = outcomes.findIndex((o) => o.kind === 'guardian');
    setSelectedIdx(hi >= 0 ? hi : g >= 0 ? g : 0);
    setSkipped(prefersReducedMotion());
    if (tier !== 'trace') inkSynth.playBreakthrough();
    else inkSynth.playChime(2);
  }, [outcomes, tier]);

  const poolCfg = STAR_CALL_POOLS[pool];
  const guardianHits = outcomes.filter((o): o is StarCallOutcome & { guardianId: GuardianId } =>
    o.kind === 'guardian' && Boolean(o.guardianId),
  );
  const firstHeroId = guardianHits[0]?.guardianId;
  const inspected = outcomes[selectedIdx];
  const inspectedHero =
    inspected?.kind === 'guardian' && inspected.guardianId ? STAR_GUARDIAN_MAP[inspected.guardianId] : null;
  const inspectedOwned = inspectedHero ? Boolean(sg.owned[inspectedHero.id]) : false;
  const inspectedDeployedIdx = inspectedHero ? squad.indexOf(inspectedHero.id) : -1;
  const fullSquad = squad.length >= slotCap && slotCap > 0;
  const leadName = squad[0] ? STAR_GUARDIAN_MAP[squad[0]]?.name : undefined;

  function deployHeroNow(heroId: GuardianId) {
    if (!sg.owned[heroId] || squad.includes(heroId)) return;
    const next = squad.length >= slotCap ? [...squad.slice(1), heroId] : [...squad, heroId];
    state.setActiveGuardians(next);
  }

  // Group into P10 LootTray buckets: settled vs converted (distinctly separated)
  const settledEntries: LootTrayEntry[] = [];
  const convertedEntries: LootTrayEntry[] = [];
  outcomes.forEach((o, i) => {
    if (o.kind === 'guardian' && o.guardianId) {
      const cfg = STAR_GUARDIAN_MAP[o.guardianId];
      if (o.convertedShards) {
        convertedEntries.push({
          id: `conv-${i}`,
          label: `${cfg.name}·满转折算`,
          amount: `碎玉 +${o.convertedShards}`,
          bucket: 'converted',
          note: '折算',
        });
      } else {
        settledEntries.push({
          id: `hero-${i}`,
          label: cfg.name,
          amount: o.isNew ? '新得本体' : '重复魂印 +1',
          bucket: 'settled',
          note: o.isVenerable ? '九转尊者' : o.isNew ? '已收好' : '魂印',
        });
      }
    } else if (o.kind === 'traces' && o.tracesFaction) {
      settledEntries.push({
        id: `trace-${i}`,
        label: `${GUARDIAN_FACTIONS[o.tracesFaction].short}道痕`,
        amount: `×${o.tracesAmount ?? 1}`,
        bucket: 'settled',
        note: '本派道痕',
      });
    } else {
      settledEntries.push({
        id: `gift-${i}`,
        label: o.bonusLabel ?? '星道资粮',
        amount: '×1',
        bucket: 'settled',
        note: '已收好',
      });
    }
  });

  const receiptKey = `starcall-${pool}-${count}-${outcomes.length}-${sg.pity.totalCalls}`;
  const revealMode = skipped ? 'instant' : 'animated';

  const title =
    tier === 'venerable'
      ? '尊者临凡'
      : guardianHits.length >= 2
        ? `喜逢 ${guardianHits.length} 位护道大能`
        : guardianHits.length === 1
          ? '护道大能赴约'
          : '星辉落定 · 道痕归囊';

  return (
    <SilkScroll
      title={title}
      eyebrow={`${poolCfg.name} · 实用 ${count} ${currencyName}`}
      purpose="brief"
      wide
      onClose={onClose}
      actions={
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--wd-space-8)',
            inlineSize: '100%',
            flexWrap: 'wrap',
          }}
        >
          <span className="wd-t2 wd-num" style={{ color: 'var(--wd-quiet)' }}>
            余 {currencyName} <strong>{formatNumber(currencyCount)}</strong>
          </span>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
            <Action tone="secondary" size="compact" verb="收起" onIntent={onClose} />
            {firstHeroId && (
              <Action
                tone="secondary"
                size="compact"
                icon={<Shield size={14} aria-hidden="true" />}
                verb="布阵"
                onIntent={() => {
                  onClose();
                  onOpenRoster(firstHeroId);
                }}
              />
            )}
            {firstHeroId && onGoTower && (
              <Action
                tone="battle"
                size="compact"
                icon={<Swords size={14} aria-hidden="true" />}
                verb="进塔试手"
                onIntent={() => {
                  onClose();
                  onGoTower();
                }}
              />
            )}
            <Action
              tone="secondary"
              size="compact"
              icon={<RotateCw size={14} aria-hidden="true" />}
              verb={count === 10 ? '再请十连' : '再请一抽'}
              price={`${count} ${currencyName}`}
              state={(count === 10 ? !canDraw10 : !canDraw1) ? 'disabled' : 'idle'}
              onIntent={() => onDrawAgain(count)}
            />
          </div>
        </div>
      }
    >
      <div className="wd-reveal-stage" data-pool={pool}>
        <RiteStamp
          outcome={tier === 'trace' ? 'unseal' : 'win'}
          sealText={tier === 'venerable' ? '尊者' : guardianHits.length > 0 ? '赴约' : '道痕'}
          title={title}
          evidence={
            <span className="wd-num">
              {poolCfg.name} · 实用 {count} {currencyName} · 共得 {outcomes.length} 项（已收好）
            </span>
          }
          onSkip={!skipped ? () => setSkipped(true) : undefined}
        />

        {/* ObjectSlot Grid showing every outcome in original order (body / duplicate / traces / converted) */}
        <div
          className="wd-reveal-grid"
          data-single={outcomes.length === 1 ? 'true' : undefined}
          role="group"
          aria-label="本次请星所得"
        >
          {outcomes.map((o, i) => {
            const isSelected = selectedIdx === i;
            if (o.kind === 'guardian' && o.guardianId) {
              const cfg = STAR_GUARDIAN_MAP[o.guardianId];
              return (
                <ObjectSlot
                  key={i}
                  id={`${o.guardianId}-${i}`}
                  name={`${cfg.name}，${o.isNew ? '新得本体' : o.convertedShards ? `折算碎玉 ${o.convertedShards}` : '重复魂印 +1'}`}
                  shortName={cfg.name}
                  art={guardianPortraitAsset(o.guardianId, Boolean(o.isVenerable))}
                  grade={o.isVenerable ? 'mythic' : 'legendary'}
                  size={64}
                  selected={isSelected}
                  state={o.isNew ? 'pending' : 'owned'}
                  stateLabel={o.convertedShards ? `碎玉+${o.convertedShards}` : o.isNew ? '新大能' : '魂印+1'}
                  onSelect={() => setSelectedIdx(i)}
                />
              );
            }
            if (o.kind === 'traces' && o.tracesFaction) {
              const faction = GUARDIAN_FACTIONS[o.tracesFaction];
              return (
                <ObjectSlot
                  key={i}
                  id={`trace-${i}`}
                  name={`${faction.short}道痕 ×${o.tracesAmount ?? 1}`}
                  shortName={`${faction.short}道痕`}
                  art={factionEmblemAsset(o.tracesFaction)}
                  grade="rare"
                  size={64}
                  count={`×${o.tracesAmount ?? 1}`}
                  selected={isSelected}
                  state="owned"
                  stateLabel="道痕"
                  onSelect={() => setSelectedIdx(i)}
                />
              );
            }
            return (
              <ObjectSlot
                key={i}
                id={`gift-${i}`}
                name={o.bonusLabel ?? '星道资粮'}
                shortName={o.bonusLabel ?? '资粮'}
                art={starIconAsset('essence_stone')}
                grade="uncommon"
                size={64}
                selected={isSelected}
                state="owned"
                stateLabel="资粮"
                onSelect={() => setSelectedIdx(i)}
              />
            );
          })}
        </div>

        {/* Selected Guardian Action Card: explicit auto-deploy vs full-squad replacement warning */}
        {inspectedHero && (
          <div className="wd-reveal-hero-banner">
            <img
              src={guardianPortraitAsset(inspectedHero.id, Boolean(inspected?.isVenerable))}
              alt={inspectedHero.name}
              style={{ inlineSize: 64, blockSize: 64, borderRadius: 'var(--wd-radius-small)', objectFit: 'cover' }}
              draggable={false}
            />
            <div style={{ display: 'grid', gap: 'var(--wd-space-4)', minWidth: 0 }}>
              <strong className="wd-t3">
                {inspectedHero.name} · {GUARDIAN_FACTIONS[inspectedHero.faction].short} · {GUARDIAN_ROLES[inspectedHero.role].short}
              </strong>
              <p className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                「{inspectedHero.tagline}」 · {inspectedHero.ultimateName}
              </p>
              {inspectedOwned && inspectedDeployedIdx >= 0 ? (
                <span className="wd-t1" style={{ color: 'var(--wd-jade)', fontWeight: 700 }}>
                  已在阵中（第 {inspectedDeployedIdx + 1} 席）
                </span>
              ) : inspectedOwned && slotCap > 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                  {fullSquad && leadName && (
                    <span className="wd-t1" style={{ color: 'var(--wd-loss)', fontWeight: 700 }}>
                      满席，上阵将换下 {leadName}
                    </span>
                  )}
                  <Action
                    tone="battle"
                    size="compact"
                    verb={fullSquad && leadName ? `上阵（换下${leadName}）` : '编入出战席'}
                    onIntent={() => deployHeroNow(inspectedHero.id)}
                  />
                </div>
              ) : null}
            </div>
          </div>
        )}

        <LootTray
          receiptKey={receiptKey}
          title="本批清点"
          settled={settledEntries}
          converted={convertedEntries}
          reveal={revealMode}
          onSkip={!skipped ? () => setSkipped(true) : undefined}
        />

        {!skipped && (
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Action
              tone="link"
              size="compact"
              icon={<FastForward size={14} aria-hidden="true" />}
              verb="跳过演出"
              onIntent={() => setSkipped(true)}
            />
          </div>
        )}
      </div>
    </SilkScroll>
  );
}
