import { InvestmentReading } from '../../relic/InvestmentReading';
import { TowerBadge } from '../../visuals/Badges';
import { JadeReading, VictoryLootTray, type LootSlot } from '../../gameUi';
import { formatNumber } from '../../../utils/format';
import { ItemMark } from '../../ItemMark';
import { getItemIdentity, type ItemKind } from '../../../engine/itemCatalog';
import { meetsPathRequirements } from '../../../engine/attentionEngine';
import { diagnosePrimaryBottleneck } from '../../../engine/bottleneckDiagnosis';
import { isResourceSinkUnlocked } from '../../../engine/resourceDisclosure';
import { pickSmartNextAction } from '../../../engine/smartNextAction';
import { DefeatLesson } from './DefeatLesson';
import { BattleLoot } from './BattleLoot';
import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronRight, Feather, Gem, RotateCcw, ScrollText } from 'lucide-react';
import { towerWorldLimitHint } from '../../../engine/combat/runRules';
import { inkMedicine, towerRegion } from '../../../engine/towerFusion';
import { ENEMY_ARCHETYPES, bossSpecForFloor, towerThemeForFloor } from '../../../data/towerEcology';
import { useWorldStore as useGameStore } from '../../../store/worldStore';
import { useSceneUi } from '../../layout/SceneUi';
import { Action, RiteStamp } from '../../system';
import { ARTS, STANCES, artName, encounterNote, opposite } from './approach';
import { BLITZ_PASS_MS, PASS_MS, PassageClock, type Decision, type Stopped, type TowerStep, type Rematch } from './towerRun';
import './towerFlow.css';

interface Props {
  prior?: number;
  blitz?: boolean;
  step: Exclude<TowerStep, { phase: 'running' }>;
  suspended: boolean;
  limit: number;
  onAdvance: (action: Decision) => void;
  onLobby: (target: number | null) => void;
  onRetry: (actual: Rematch) => void;
  onExplore: () => void;
}

function spoilsGrid({ leg: { receipt } }: Stopped) {
  const items: LootSlot[] = [];
  if (!receipt) return items;
  const liveState = useGameStore.getState();
  function add(kind: ItemKind, id: string, amount: string, floors: number[]) {
    const item = getItemIdentity(kind, id);
    const name = item?.name ?? '战利品';
    const use =
      kind === 'herb'
        ? '可即时汲灵或入炉炼丹'
        : kind === 'relic'
          ? '在藏剑阁比较、佩戴或养成'
          : kind === 'technique'
            ? '在藏剑阁参悟、运转'
            : ({
                spiritStones: '可用于藏剑阁淬锋主兵与仙坊采购',
                relicEssence: '可用于藏剑阁兵刃升星破限',
                talentPoints: '可在问道星盘点亮星印',
                spirit: '用于经脉冲穴与丹房压炉',
                timeDew: '可用于修行时光加速',
              } as Record<string, string>)[id] ?? '在行囊查看去处';
    items.push({
      id: kind + id + items.length,
      name,
      badge: amount,
      rank: item?.rarity ?? (kind === 'resource' ? 'common' : 'rare'),
      icon: <ItemMark kind={kind} id={id} size={42} />,
      detail: (
        <>
          <p>锁妖塔 · 第 {floors.join('、')} 层　{name} {amount}</p>
          <p>{use}</p>
          <ItemMark kind={kind} id={id} size={54} interactive />
        </>
      ),
    });
  }
  for (const { kind, id, delta } of receipt.totals) {
    if (delta <= 0) continue;
    if (kind === 'herb' && !isResourceSinkUnlocked(liveState, 'herb')) continue;
    if (kind === 'resource' && !isResourceSinkUnlocked(liveState, id as Parameters<typeof isResourceSinkUnlocked>[1])) continue;
    const cleanDelta = Math.abs(delta - Math.round(delta)) < 1e-6 ? Math.round(delta) : Math.round(delta * 100) / 100;
    add(
      kind,
      id,
      '+' + formatNumber(cleanDelta),
      receipt.bouts.filter((b) => b.receipt.amounts.some((x) => x.kind === kind && x.id === id && x.delta > 0)).map((b) => b.floor),
    );
  }
  for (const b of receipt.bouts) {
    for (const x of b.receipt.collection) if (x.after && x.kind !== 'codex') add(x.kind, x.id, '新', [b.floor]);
    for (const x of b.receipt.equipment) {
      if (x.acquired) add(x.kind, x.id, '新', [b.floor]);
      else if (x.starGain || x.refineGain) add(x.kind, x.id, x.starGain ? '★+' + x.starGain : '炼+' + x.refineGain, [b.floor]);
    }
  }
  return items;
}

function timing(step: Stopped, prior?: number) {
  const ticks = step.result.ticks;
  return (
    (ticks / 120).toFixed(2) +
    ' 秒 · ' +
    (prior === undefined
      ? '首次通关'
      : prior === ticks
        ? '追平最佳纪录'
        : (ticks < prior ? '新纪录 · 快 ' : '慢 ') + (Math.abs(ticks - prior) / 120).toFixed(2) + ' 秒')
  );
}

function Crossing({ step, suspended, onAdvance, onLobby, prior, blitz }: Props & { step: Stopped }) {
  const { navigateTo, followGuide, returnToHub } = useSceneUi();
  const gear = useGameStore((s) => s.unlockedSystems.includes('gear'));
  const ready = useGameStore((s) => step.setup.floor === 1 && s.realmIndex === 0 && meetsPathRequirements(s));
  const first = step.setup.floor === 1 && step.reward.newlyCleared && (gear || ready);
  const passDuration = blitz ? BLITZ_PASS_MS : PASS_MS;
  const host = useRef<HTMLDivElement>(null);
  const [passage] = useState(() => new PassageClock(passDuration));
  const live = useRef({ suspended, onAdvance });
  useLayoutEffect(() => {
    live.current = { suspended, onAdvance };
  });
  useLayoutEffect(() => {
    const node = host.current!;
    if (first) return;
    let raf = 0;
    let blurred = !document.hasFocus();
    const freeze = () => {
      passage.freeze();
      node.toggleAttribute('data-rest', true);
    };
    const visibility = () => {
      passage.release();
      freeze();
    };
    const blur = () => {
      blurred = true;
      visibility();
    };
    const focus = () => {
      blurred = false;
      freeze();
    };
    const tick = () => {
      if (document.hidden || blurred || passage.held || live.current.suspended || document.querySelector('dialog[open]')) {
        freeze();
      } else {
        node.toggleAttribute('data-rest', false);
        if (passage.frame(performance.now())) {
          live.current.onAdvance('pass');
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    node.style.setProperty('--ink-duration', passDuration + 'ms');
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    tick();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [step, passage, first, passDuration]);

  const {
    setup: { floor },
    reward: { gains, newlyCleared },
  } = step;
  const next = towerRegion(floor + 1);
  const nextTheme = next.boss ? null : towerThemeForFloor(floor + 1);
  const nextBoss = next.boss ? bossSpecForFloor(floor + 1) : null;
  const nextRoster = nextTheme
    ? [...new Set(nextTheme.waves.flat())].slice(0, 4).map((id) => ENEMY_ARCHETYPES[id].short).join(' · ')
    : '';
  function stop() {
    if (!document.hidden && !suspended && !document.querySelector('dialog[open]')) onLobby(floor + 1);
  }
  if (first) {
    return (
      <div className="tf-still" ref={host}>
        <VictoryLootTray
          first
          floor={floor}
          time={timing(step, prior)}
          items={spoilsGrid(step)}
          home={() => {
            stop();
            returnToHub();
          }}
          next={() => onAdvance('pass')}
        >
          <div className="first-prize">
            <Action
              tone="rite"
              size="compact"
              verb={gear ? '去藏剑阁强化' : '破境入炼气圆满'}
              onIntent={() => {
                if (suspended || document.hidden) return;
                const state = useGameStore.getState();
                onLobby(2);
                if (!gear && state.realmIndex === 0) state.attemptBreakthrough();
                if (useGameStore.getState().unlockedSystems.includes('gear')) navigateTo('gear');
                else followGuide({ system: 'meridian', anchor: 'breakthrough', hint: '破境入炼气圆满，开启藏剑阁' });
              }}
            />
            <Action tone="secondary" size="compact" verb="收招" dataAttrs={{ 'data-tower': 'lobby' }} onIntent={stop} />
          </div>
        </VictoryLootTray>
      </div>
    );
  }
  return (
    <div className="tf-crossing" ref={host}>
      <div className="tf-tidings" role="status">
        <div className="tf-thread" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((i) => (
            <i key={i} data-lit={i <= floor % 5} />
          ))}
        </div>
        <h3>
          <TowerBadge floor={floor} size={25} />第 {floor} 层{newlyCleared ? '已破' : '再破'} · 连闯 {floor % 5}/5
        </h3>
        {gains.length > 0 && <p>{gains.join('　')}</p>}
        <span>
          {next.boss
            ? `妖王将至 · 第 ${floor + 1} 层 ${next.enemy}（${nextBoss?.signatureLabel ?? '镇关强敌'}）`
            : `${blitz ? '破竹连进' : '不离画卷 · 连进'}第 ${floor + 1} 层 · ${nextTheme?.title}（${nextRoster}）`}
        </span>
        {next.boss && (step.result.carryMomentum ?? 0) > 0 && (
          <span className="tf-king-breath" data-carry-to-king={step.result.carryMomentum}>
            {step.result.carryMomentum === 100 ? '剑势已满' : '乘势入王关'}
            {step.result.carryCharge === 100 && ' · 神通已备'}
          </span>
        )}
      </div>
      <button
        type="button"
        data-tower="lobby"
        className="tf-stop"
        onPointerDown={(e) => {
          if (e.button !== 0 || !passage.press(e.pointerId)) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={(e) => {
          if (!passage.release(e.pointerId)) return;
          e.preventDefault();
          if (e.currentTarget.contains(document.elementFromPoint(e.clientX, e.clientY))) stop();
        }}
        onPointerCancel={(e) => passage.release(e.pointerId)}
        onLostPointerCapture={(e) => passage.release(e.pointerId)}
        onKeyDown={(e) => {
          if (e.key === ' ') passage.press('space');
        }}
        onKeyUp={(e) => {
          if (e.key === ' ') passage.release('space');
        }}
        onBlur={() => passage.release('space')}
        onClick={(e) => {
          if (e.detail === 0 && !passage.held) stop();
        }}
      >
        收招
      </button>
    </div>
  );
}

function DecisionView({ step, prior, limit, onAdvance, onLobby, onExplore, onRetry }: Props & { step: Stopped }) {
  const { openSheet, navigateTo, followGuide, returnToHub } = useSceneUi();
  const { setup, result, leg, reward } = step;
  const { floor, enemy } = setup;
  const boss = step.phase === 'boss';
  const atTop = floor >= limit;
  const ascend = useGameStore((s) => s.unlockedSystems.includes('prestige'));
  const gearUnlocked = useGameStore((s) => s.unlockedSystems.includes('gear'));
  const canImprint = useGameStore((s) => s.bestTowerWave > s.imprintedSweepWave && s.bestTowerWave === floor);
  const dose = useGameStore((s) =>
    s.battlePillSlots.some(Boolean) ? inkMedicine(s, boss ? floor + 1 : floor).spent.length : 0,
  );
  const other = opposite(setup);

  const title = boss ? enemy.name + (reward.newlyCleared ? '已伏' : '再伏') : '暂退半步';
  const comparison = step.comparison && (
    <p className="wd-t2">
      {{
        matched: '与试演一致',
        'matched-prefix': '与已执行的片段一致',
        'different-input': '操作有变，按实战结算',
        'different-result': '战况与试演不同',
      }[step.comparison]}
    </p>
  );
  const receipt = leg.receipt;
  const comparisonStep =
    boss && receipt
      ? {
          ...step,
          leg: {
            ...leg,
            receipt: {
              ...receipt,
              totals: [],
              bouts: receipt.bouts.map((b) => ({ ...b, receipt: { ...b.receipt, collection: [] } })),
            },
          },
        }
      : step;
  const foeLeft = Math.ceil((100 * result.enemyHp) / enemy.hp);
  const defeatBottleneck = !boss
    ? diagnosePrimaryBottleneck(useGameStore.getState(), {
        blockedFloor: floor,
        powerRatio: Math.max(0.05, 1 - foeLeft / 100),
      })
    : null;
  const rawSmart = boss ? pickSmartNextAction(useGameStore.getState()) : null;
  const smartAction =
    rawSmart && rawSmart.kind !== 'tower'
      ? {
          label: rawSmart.label,
          badge: rawSmart.badge,
          onClick: () => {
            onLobby(null);
            if (rawSmart.system === 'hub') returnToHub();
            else navigateTo(rawSmart.system);
          },
        }
      : null;

  return (
    <section
      className="vt-report tf-result ink-enter"
      data-ui="v16"
      data-outcome={boss ? 'win' : 'loss'}
      data-remaining-hp={result.hp}
      data-remaining-enemy-hp={result.enemyHp}
      data-ticks={result.ticks}
      data-first-floor={leg.first}
      data-comparison={step.comparison}
      aria-label={title}
    >
      {boss ? (
        <VictoryLootTray
          first={reward.newlyCleared}
          bossFirst={boss && reward.newlyCleared}
          floor={floor}
          items={spoilsGrid(step)}
          time={timing(step, prior)}
          smartAction={smartAction}
          home={() => {
            onLobby(null);
            returnToHub();
          }}
          next={atTop ? (ascend ? () => navigateTo('prestige') : undefined) : () => onAdvance('next')}
          nextLabel={atTop ? (limit === 100 ? '前往飞升' : '前往突破') : '挑战下一层'}
          notice={
            atTop
              ? towerWorldLimitHint(limit)
              : '下层：第 ' + (floor + 1) + ' 层（' + (step.auto ? '托管' : '亲控') + '）' + (dose ? ' · 耗丹 ' + dose + ' 枚' : '')
          }
        >
          <h3>{title}</h3>
          {comparison}
          <JadeReading title={leg.receipt?.newRelicIds.length ? '新装备对比与战报' : '战报详情'}>
            <BattleLoot key={leg.bouts} step={comparisonStep} retry={onRetry} />
          </JadeReading>
          <p className="tf-feat">
            <TowerBadge floor={floor} size={24} />
            {ARTS[setup.form].name} · {artName(setup)}
            {leg.bouts > 1 && '　' + leg.bouts + ' 战共 ' + (leg.ticks / 120).toFixed(2) + ' 秒'}
            {leg.doses > 0 && '　用丹 ' + leg.doses + ' 枚'}
          </p>

          {reward.milestone && (
            <button
              type="button"
              data-tower="milestones"
              className="tf-discovery"
              onClick={() => openSheet('combat:milestones')}
            >
              <Gem size={16} />领取首通奖 · {reward.milestone.title}
              <ChevronRight size={16} />
            </button>
          )}
          {floor === 5 && (
            <button type="button" className="tf-discovery" data-tower="explore" onClick={onExplore}>
              <Feather size={16} />
              {reward.newlyCleared ? '返照潭已开启 · 前往探索' : '重访返照潭'}
              <ChevronRight size={16} />
            </button>
          )}
          <div className="tf-choices">
            {canImprint && (
              <button type="button" data-guide="tower-imprint" onClick={() => useGameStore.getState().imprintBestWave()}>
                拓印第 {floor} 层（提升扫荡）
              </button>
            )}
            <button type="button" data-tower="rematch" onClick={() => onLobby(floor)}>
              再打一次
            </button>
            <button type="button" data-tower="lobby" onClick={() => onLobby(null)}>
              换装整备
            </button>
          </div>
        </VictoryLootTray>
      ) : (
        <div className="wd-report-sheet" data-local-scroll="">
          <RiteStamp
            outcome="loss"
            sealText="未破"
            title={`${result.reason === 'timeout' ? '时辰已尽' : '气血耗尽'} · ${enemy.name}`}
            evidence={
              <span className="wd-num">
                第 {floor} 层 · {artName(setup)} · {step.auto ? '托管' : '亲控'} · 敌余气血 {Math.ceil(result.enemyHp)}
              </span>
            }
            next={
              <>
                <Action
                  tone="secondary"
                  size="compact"
                  verb="回塔前整备"
                  dataAttrs={{ 'data-tower': 'lobby' }}
                  onIntent={() => onLobby(floor)}
                />
                <Action
                  tone="rite"
                  size="compact"
                  verb={`换${STANCES[other.stance]}式再战`}
                  price={dose > 0 ? `耗丹 ${dose} 枚` : '不耗丹'}
                  dataAttrs={{ 'data-tower': 'adapt' }}
                  onIntent={() => onAdvance('adapt')}
                />
              </>
            }
          >
            {comparison}
            <p className="wd-t2">{encounterNote(result, enemy.hp, setup, step.auto)}</p>

            {defeatBottleneck && (
              <div
                data-bottleneck={defeatBottleneck.kind}
                style={{
                  display: 'grid',
                  gap: 'var(--wd-space-8)',
                  padding: 'var(--wd-space-12)',
                  border: 'var(--wd-border) solid var(--wd-line-soft)',
                  borderRadius: 'var(--wd-radius-small)',
                  background: 'var(--wd-silk)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--wd-space-8)' }}>
                  <strong className="wd-t2">{defeatBottleneck.headline}</strong>
                  {defeatBottleneck.expectedGainPct !== null && (
                    <span className="wd-t2 wd-num" style={{ color: 'var(--wd-jade)', fontWeight: 700 }}>
                      +{defeatBottleneck.expectedGainPct}%
                    </span>
                  )}
                </div>
                <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>{defeatBottleneck.causeAction}</p>
                {useGameStore.getState().grandTowerScale === 600 &&
                  floor === useGameStore.getState().bestTowerWave + 1 &&
                  useGameStore.getState().unlockedSystems.includes('gear') && <InvestmentReading floor={floor} />}
                <Action
                  tone="secondary"
                  size="compact"
                  verb="去看看"
                  onIntent={() => {
                    onLobby(floor);
                    if (defeatBottleneck.system === 'hub') {
                      returnToHub();
                    } else if (defeatBottleneck.anchor.startsWith('shell:')) {
                      openSheet(defeatBottleneck.anchor as Parameters<typeof openSheet>[0]);
                    } else if (defeatBottleneck.system === 'combat') {
                      onLobby(Math.max(1, floor - 1));
                    } else {
                      followGuide({
                        system: defeatBottleneck.system,
                        anchor: defeatBottleneck.anchor,
                        hint: defeatBottleneck.headline,
                        stepHint: defeatBottleneck.causeAction,
                      });
                    }
                  }}
                />
              </div>
            )}

            <DefeatLesson step={step} />

            {leg.receipt && (
              <JadeReading title="本段战利与试装">
                <BattleLoot key={leg.bouts} step={step} retry={onRetry} />
              </JadeReading>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }}>
              {gearUnlocked && (
                <Action
                  tone="secondary"
                  size="compact"
                  verb="去藏剑阁"
                  onIntent={() => {
                    onLobby(floor);
                    navigateTo('gear');
                  }}
                />
              )}
              <Action
                tone="secondary"
                size="compact"
                icon={<RotateCcw size={15} aria-hidden="true" />}
                verb="原式再战" price={dose ? `耗丹 ${dose} 枚` : "不耗丹"}
                dataAttrs={{ 'data-tower': 'retry' }}
                onIntent={() => onAdvance('retry')}
              />
              <Action
                tone="secondary"
                size="compact"
                icon={<ScrollText size={15} aria-hidden="true" />}
                verb="备战"
                dataAttrs={{ 'data-tower': 'prepare' }}
                onIntent={() => openSheet('combat:prepare')}
              />
            </div>

            {dose > 0 && (
              <p className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                再战起手用丹 {dose} 枚 · 连战不续丹
              </p>
            )}
          </RiteStamp>
        </div>
      )}
    </section>
  );
}

export function TowerOverlay(props: Props) {
  const { step, onLobby, suspended } = props;
  const focus = useRef<HTMLDivElement>(null);
  const back = useRef(onLobby);
  useLayoutEffect(() => {
    back.current = onLobby;
  });
  useLayoutEffect(() => {
    if (step.phase !== 'passing' && !document.querySelector('dialog[open]')) {
      focus.current?.focus({ preventScroll: true });
    }
  }, [step]);
  useLayoutEffect(() => {
    if (suspended) return;
    const retreat = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) {
        back.current(
          step.phase === 'passing' ? step.setup.floor + 1 : step.phase === 'boss' ? null : step.setup.floor,
        );
      }
    };
    window.addEventListener('keydown', retreat, true);
    return () => window.removeEventListener('keydown', retreat, true);
  }, [step, suspended]);

  if (step.phase === 'passing') return <Crossing {...props} step={step} />;
  return (
    <div
      className="tf-still"
      ref={focus}
      tabIndex={-1}
      role="group"
      aria-label={step.phase === 'boss' ? '此段已破' : step.phase === 'defeat' ? '此战未胜' : '暂歇'}
    >
      {step.phase === 'blocked' ? (
        <div className="tf-message" data-ui="v16">
          <RiteStamp
            outcome="withdraw"
            sealText="暂歇"
            title="暂不可进"
            evidence={step.detail}
            next={
              <Action
                tone="secondary"
                size="compact"
                verb="回塔前整备"
                dataAttrs={{ 'data-tower': 'lobby' }}
                onIntent={() => onLobby(null)}
              />
            }
          />
        </div>
      ) : (
        <DecisionView {...props} step={step} />
      )}
    </div>
  );
}
