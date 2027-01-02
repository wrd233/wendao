import { useState, type MouseEvent } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { RedDotBadge } from '../gameUi';
import { Action, JadeControl, JadeLedger, SkyHud } from '../system';
import { CompassSealIcon, DispatchSlipIcon, QiOrbIcon, SpiritStoneIcon, SwordIcon } from '../visuals/GameIcons';
import { SoundSeal } from '../../audio/SoundSeal';
import soundSealStyles from '../../audio/SoundSeal.css?inline';
import { stageName } from '../system/cultivationReading';
import { immortalRankName, isGreaterPass, realmStageDisplay } from '../../data/heartDemon';
import { grandCultivationBarView } from '../../data/grandTower';
import { getRealmByIndex, IMMORTAL_REALM_INDEX } from '../../data/realms';
import { battlePower } from '../../engine/arenaRules';
import { hasLivesMail } from '../../engine/chronicle/livesClock';
import { shouldLightTiandao } from '../../engine/chronicle/tiandaoRead';
import { nextSecondQi } from '../../engine/progressionEngine';
import { grandCultivationGoal } from '../../engine/tribulationEngine';
import { questBadges } from '../../engine/uxSignals';
import type { GameState } from '../../types/game';
import type { DerivedStats } from '../../types/modifiers';
import { formatNumber } from '../../utils/format';
import { useSceneUi } from '../layout/SceneUi';
import { InkDialog } from '../modals/InkDialog';
import { currentGap, growingWeapon, stoneBudget, useWallet } from './wallet';
import { accounts, exact, SceneResources } from './ResourceBook';

type Detail = 'qi' | 'spiritStones' | 'relicEssence' | 'gap';
const titles = { qi: '境界与灵气', spiritStones: '灵石', relicEssence: '器魄', gap: '眼前所缺' };
function core(resource: Exclude<Detail, 'gap'>) {
  return { 'data-testid': 'wallet-core-item', 'data-resource': resource, 'data-v15-persistent-resource': resource };
}

function V16ResourceSearch({ state }: { state: GameState }) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<string>();
  const allRows = Object.values(accounts(state)).flat();
  const trimmed = query.trim();
  const rows = trimmed ? allRows.filter(([, name]) => name.includes(trimmed)) : allRows;

  return (
    <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
      <JadeControl
        kind="text"
        label="查找灵资"
        inputType="search"
        placeholder="输入灵资名称"
        value={query}
        onDraft={setQuery}
      />
      <div style={{ display: 'grid', gap: 'var(--wd-space-4)', maxBlockSize: '260px' }} data-local-scroll="">
        {rows.map(([id, name, count, source, usage]) => {
          const isOpen = expanded === id;
          return (
            <div
              key={id}
              data-account={id}
              style={{
                border: 'var(--wd-border) solid var(--wd-line-soft)',
                borderRadius: 'var(--wd-radius-small)',
                background: 'var(--wd-silk)',
                padding: 'var(--wd-space-4) var(--wd-space-8)',
              }}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setExpanded(isOpen ? undefined : id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 'var(--wd-space-8)',
                  inlineSize: '100%',
                  minBlockSize: 'var(--wd-target-min)',
                  textAlign: 'left',
                }}
              >
                <span className="wd-t2">{name}</span>
                <strong className="wd-t2 wd-num">{exact(count)}</strong>
              </button>
              {isOpen && (
                <p className="wd-t1" style={{ color: 'var(--wd-quiet)', paddingBottom: 'var(--wd-space-4)' }}>
                  来源：{source} · 用途：{usage}
                </p>
              )}
            </div>
          );
        })}
        {rows.length === 0 && (
          <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>没有找到这件灵资。</p>
        )}
      </div>
    </div>
  );
}

export function DomainTopHud({ state, stats, ready, onToggleSound, lesson, variant = 'v15' }: {
  lesson?: { title: string; start: () => void };
  state: GameState;
  stats: DerivedStats;
  ready: boolean;
  onToggleSound: () => void;
  variant?: 'v15' | 'v16';
}) {
  const { openSheet, navigateTo } = useSceneUi();
  const { target, hidden, hide } = useWallet();
  const [detail, show] = useState<{ kind: Detail; key?: string; origin?: HTMLElement | null }>();
  const open = (kind: Detail, key?: string) => (e: MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.focus({ preventScroll: true });
    show({ kind, key, origin: e.currentTarget });
  };
  const realm = getRealmByIndex(state.realmIndex);
  const display = isGreaterPass(state.realmIndex) ? realmStageDisplay(realm.name, state.realmSubStage).name
    : state.realmIndex === IMMORTAL_REALM_INDEX ? immortalRankName(state.immortalRank) : realm.name;
  const hasMail = hasLivesMail(state) || shouldLightTiandao(state);
  const questCount = questBadges(state).total;
  const qi = grandCultivationBarView(state);
  const budget = stoneBudget(state);
  const weapon = growingWeapon(state, target?.kind === 'weapon' ? target.id : undefined);
  const gap = currentGap(state, weapon, target);
  const goal = detail?.kind === 'qi' ? grandCultivationGoal(state) : null;
  const picks = !!state.pendingCuratedPick;
  const noPrice = budget === null ? '此后无大境灵石门槛' : '破境所需暂未能估算';
  const close = () => show(undefined);

  if (variant === 'v16') {
    const visibleGap = gap && gap.key !== hidden ? gap : undefined;
    const dispatchSignal = ready && picks ? 'gold' : ready && hasMail ? 'cinnabar' : ready && questCount > 0 ? 'jade' : false;

    return (
      <>
        <SkyHud
          ready={ready}
          realm={{
            realmLabel: stageName(state).split('·')[0],
            qiCurrent: formatNumber(qi.current),
            qiTarget: formatNumber(qi.target),
            progress: qi.progress,
            icon: <QiOrbIcon size={15} />,
            ariaLabel: `${display}，灵气 ${exact(qi.current)} / ${exact(qi.target)}，战力 ${formatNumber(battlePower(stats))}，道体与行囊`,
            onInspect: open('qi'),
            testAttrs: { ...core('qi'), 'data-hud-target': 'qi' },
          }}
          stones={{
            amount: formatNumber(state.spiritStones),
            heldLabel: budget && budget.price > 0 ? `留 ${formatNumber(budget.held)}` : undefined,
            icon: <SpiritStoneIcon size={14} />,
            ariaLabel: `灵石 ${exact(state.spiritStones)}${budget ? `，破境留石 ${exact(budget.held)}` : `，${noPrice}`}`,
            onInspect: open('spiritStones'),
            testAttrs: { ...core('spiritStones'), 'data-hud-target': 'stones' },
          }}
          equippedEssence={weapon ? {
            amount: formatNumber(state.relicEssence),
            subLabel: weapon.star ? '可升星' : `${weapon.level}/${weapon.cap}`,
            icon: <SwordIcon size={14} />,
            ariaLabel: `器魄 ${exact(state.relicEssence)}，${weapon.name}`,
            onInspect: open('relicEssence', weapon.id),
            testAttrs: { ...core('relicEssence'), 'data-hud-target': 'essence' },
          } : undefined}
          gap={visibleGap ? {
            material: visibleGap.material,
            label: `缺 ${exact(Math.ceil(visibleGap.need - visibleGap.have))} ${visibleGap.material}`,
            ariaLabel: `${visibleGap.action}，还差 ${exact(visibleGap.need - visibleGap.have)} ${visibleGap.material}`,
            onInspect: open('gap', visibleGap.key),
            testId: 'wallet-gap',
          } : undefined}
          dispatch={{
            label: picks ? '自选珍宝' : hasMail ? '来信与主线（有新来信）' : '主线卷轴与来信',
            icon: <DispatchSlipIcon size={17} />,
            signal: dispatchSignal,
            onClick: () => openSheet(picks ? 'shell:curated' : hasMail ? 'shell:letters' : 'shell:story'),
          }}
          sound={{
            label: state.soundEnabled ? '关闭音效' : '开启音效',
            icon: state.soundEnabled ? <Volume2 size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />,
            pressed: state.soundEnabled,
            desktopOnly: true,
            onClick: onToggleSound,
            dataAttrs: { 'data-ink-mute': state.soundEnabled ? 'on' : 'off' },
          }}
          settings={{
            label: '存档与设置',
            icon: <CompassSealIcon size={17} />,
            onClick: () => openSheet('shell:save'),
          }}
        />

        {ready && detail && (
          <JadeLedger
            mode="dialog"
            subject={titles[detail.kind]}
            snapshot={`${display} · 战力 ${formatNumber(battlePower(stats))}`}
            sheetId="wallet-v16"
            origin={detail.origin}
            onClose={close}
            footer={<Action tone="secondary" size="compact" verb="收起" onIntent={close} />}
          >
            <section data-testid="wallet-detail" style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
              {detail.kind === 'spiritStones' && (
                <>
                  <h3 className="wd-t4 wd-num">持有 {exact(state.spiritStones)} 灵石</h3>
                  {budget ? (
                    <div style={{ display: 'grid', gap: 'var(--wd-space-4)' }} className="wd-t2 wd-num">
                      <p>{grandCultivationGoal(state).minor ? '此小境不耗灵石。' : ''}下次大境需 {exact(budget.price)} 灵石。</p>
                      <p>破境留石 {exact(budget.held)} · 还差 {exact(budget.missing)} · 留足后还剩 {exact(budget.spare)}</p>
                      <p style={{ color: 'var(--wd-quiet)' }}>这份灵石还在你手里。现在用了，破境前得补齐。</p>
                    </div>
                  ) : (
                    <p className="wd-t2">{noPrice}</p>
                  )}
                  <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>可从闯塔、挂机与洞府取得，用于破境、淬锋与仙坊采购。</p>
                </>
              )}

              {goal && (
                <>
                  <h3 className="wd-t4 wd-num">{display} · 灵气 {exact(qi.current)} / {exact(qi.target)}</h3>
                  <p className="wd-t2 wd-num">吐纳与洞府聚灵 · 每秒 +{exact(nextSecondQi(state, stats.qiPerSec))}</p>
                  {goal.gates.filter((g) => g.current < g.required).map((g) => (
                    <p key={g.id} className="wd-t2 wd-num" style={{ color: 'var(--wd-loss)' }}>
                      {g.label} · {g.binary ? '尚未达成' : `${exact(g.current)} / ${exact(g.required)}`}
                    </p>
                  ))}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }}>
                    <Action tone="secondary" size="compact" verb="道体与行囊" onIntent={() => { close(); openSheet('shell:daobody'); }} />
                    {picks && (
                      <Action tone="secondary" size="compact" verb="主线卷轴" onIntent={() => { close(); openSheet('shell:story'); }} />
                    )}
                    {lesson && (
                      <Action tone="rite" size="compact" verb={`进课 · ${lesson.title}`} onIntent={() => { close(); lesson.start(); }} />
                    )}
                  </div>
                  <JadeControl kind="disclosure" label="查找灵资" summary="全部四十项灵资出处">
                    <V16ResourceSearch state={state} />
                  </JadeControl>
                </>
              )}

              {detail.kind === 'relicEssence' && (weapon && detail.key === weapon.id ? (
                <>
                  <h3 className="wd-t4 wd-num">{weapon.name} · {weapon.stars} 星 · {weapon.level} 级</h3>
                  <p className="wd-t2 wd-num">持有 {exact(state.relicEssence)} 器魄</p>
                  {weapon.star ? (
                    <p className="wd-t2 wd-num">
                      升星需 {exact(weapon.cost.stones)} 灵石、{exact(weapon.cost.essence)} 器魄。
                      {weapon.cost.essence > state.relicEssence && `还差 ${exact(weapon.cost.essence - state.relicEssence)} 器魄。`}
                    </p>
                  ) : (
                    <p className="wd-t2 wd-num">先淬锋至 {weapon.cap} 级，下一次需 {exact(weapon.cost.stones)} 灵石。</p>
                  )}
                  <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>可从闯塔、炼化闲置兵刃取得，用于真器升星。</p>
                </>
              ) : (
                <p className="wd-t2">这件兵器已不在手中或已达本境上限。</p>
              ))}

              {detail.kind === 'gap' && (visibleGap && visibleGap.key === detail.key ? (
                <>
                  <h3 className="wd-t4">{visibleGap.action} · {visibleGap.material}</h3>
                  <p className="wd-t2 wd-num">
                    需 {exact(visibleGap.need)}，现有 {exact(visibleGap.have)}，还差 {exact(visibleGap.need - visibleGap.have)}。
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }}>
                    <Action tone="battle" size="compact" verb={visibleGap.link} onIntent={() => { close(); navigateTo(visibleGap.destination); }} />
                    <Action tone="secondary" size="compact" verb="暂不看" onIntent={() => { hide(visibleGap.key); close(); }} />
                  </div>
                </>
              ) : (
                <p className="wd-t2">目标已变化，请回到原处查看。</p>
              ))}
            </section>
          </JadeLedger>
        )}
      </>
    );
  }

  return (
    <header className="fd-top-hud num-tabular" data-surface="lacquer" aria-label="修士状态与核心资源">
      <style href="ink-sound-seal" precedence="scene">{soundSealStyles}</style>
      {!ready ? <p role="status">行囊尚未读出</p> : (
        <div className="fd-hud-main">
          <div className="fd-hud-row-top">
            <button type="button" className="fd-balance fd-cultivation" {...core('qi')} data-hud-target="qi"
              onClick={open('qi')} aria-label={display + '，灵气 ' + exact(qi.current) + ' / ' + exact(qi.target) + '，道体与行囊'}>
              <span className="fd-cultivation-line">
                <span className="fd-realm-name"><QiOrbIcon size={15} /><strong>{display}</strong></span>
                <small className="fd-power-pill">战力 {formatNumber(battlePower(stats))}</small>
                <small className="fd-qi-ratio">{formatNumber(qi.current)}/{formatNumber(qi.target)}</small>
              </span>
              <i className="fd-qi-track" data-v15-motion="qi"><i style={{ width: Math.min(100, qi.progress * 100) + '%' }} /></i>
            </button>
            <div className="fd-hud-right">
              <button type="button" className="fd-hud-seal" onClick={() => openSheet(picks ? 'shell:curated' : hasMail ? 'shell:letters' : 'shell:story')}
                aria-label={picks ? '自选珍宝' : hasMail ? '来信与主线任务（有新来信）' : '主线卷轴与来信'}>
                <DispatchSlipIcon size={16} />
                <RedDotBadge show={ready && (picks || hasMail || questCount > 0)} />
              </button>
              <SoundSeal at="hub" enabled={state.soundEnabled} toggle={onToggleSound} />
              <button type="button" className="fd-hud-seal" onClick={() => openSheet('shell:save')} aria-label="存档与设置">
                <CompassSealIcon size={16} />
              </button>
            </div>
          </div>

          <div className="fd-hud-row-res">
            <div className="fd-balances">
              <button type="button" className="fd-balance fd-res-stone" {...core('spiritStones')} data-hud-target="stones"
                aria-label={'灵石 ' + exact(state.spiritStones) + (budget ? '，破境留石 ' + exact(budget.held) : '，' + noPrice)}
                onClick={open('spiritStones')}>
                <span><SpiritStoneIcon size={14} />灵石 {formatNumber(state.spiritStones)}</span>
                {budget && budget.price > 0 && <small>留 {formatNumber(budget.held)}</small>}
              </button>
              {weapon && <button type="button" className="fd-balance fd-res-essence" {...core('relicEssence')} data-hud-target="essence"
                aria-label={'器魄 ' + exact(state.relicEssence) + '，' + weapon.name} onClick={open('relicEssence', weapon.id)}>
                <span><SwordIcon size={14} />器魄 {formatNumber(state.relicEssence)}</span>
                <small>{weapon.star ? '可升星' : `${weapon.level}/${weapon.cap}`}</small>
              </button>}
            </div>
            {gap && gap.key !== hidden && <button type="button" data-testid="wallet-gap" className="fd-balance fd-gap"
              aria-label={gap.action + '，还差 ' + exact(gap.need - gap.have) + gap.material}
              onClick={open('gap', gap.key)}>缺 {exact(Math.ceil(gap.need - gap.have))} {gap.material}</button>}
          </div>
        </div>
      )}
      {!ready && <div className="fd-hud-right">
        <SoundSeal at="hub" enabled={state.soundEnabled} toggle={onToggleSound} />
        <button type="button" className="fd-hud-seal" onClick={() => openSheet('shell:save')} aria-label="存档与设置">
          <CompassSealIcon size={16} />
        </button>
      </div>}
      {ready && detail && <InkDialog title={titles[detail.kind]} onClose={close} sheetId="wallet">
        <section className="resource-book" data-testid="wallet-detail">
          {detail.kind === 'spiritStones' && <>
            <h3>持有 {exact(state.spiritStones)} 灵石</h3>
            {budget ? <>
              <p>{grandCultivationGoal(state).minor && '此小境不耗石。'}下次大境需 {exact(budget.price)} 灵石。</p>
              <p>破境留石 {exact(budget.held)} · 尚差 {exact(budget.missing)} · 留足后余 {exact(budget.spare)}</p>
              <p>这份灵石还在你手里。现在用了，破境前得补齐。</p>
            </> : <p>{noPrice}</p>}
            <p>可从闯塔、挂机与洞府取得，用于破境、淬锋与采购。</p>
          </>}
          {goal && <>
            <h3>{display} · 灵气 {exact(qi.current)} / {exact(qi.target)}</h3>
            <p>吐纳与洞府聚灵 · 每秒 {exact(nextSecondQi(state, stats.qiPerSec))}</p>
            {goal.gates.filter(g => g.current < g.required).map(g => <p key={g.id}>
              {g.label} · {g.binary ? '尚未达成' : exact(g.current) + ' / ' + exact(g.required)}</p>)}
            <button type="button" className="ink-action" onClick={() => { close(); openSheet('shell:daobody'); }}>道体与行囊</button>
            {picks && <button type="button" className="ink-action" onClick={() => { close(); openSheet('shell:story'); }}>主线卷轴</button>}
            <SceneResources label="查找灵资" />
            {lesson && <button type="button" className="ink-action" onClick={() => { close(); lesson.start(); }}>
              进入教学并领取本课备料 · {lesson.title}
            </button>}
          </>}
          {detail.kind === 'relicEssence' && (weapon && detail.key === weapon.id ? <>
            <h3>{weapon.name} · {weapon.stars} 星 · {weapon.level} 级</h3>
            <p>持有 {exact(state.relicEssence)} 器魄</p>
            {weapon.star ? <p>升星需 {exact(weapon.cost.stones)} 灵石、{exact(weapon.cost.essence)} 器魄。
              {weapon.cost.essence > state.relicEssence && '还差 ' + exact(weapon.cost.essence - state.relicEssence) + ' 器魄。'}</p>
              : <p>先淬锋至 {weapon.cap} 级，下一次需 {exact(weapon.cost.stones)} 灵石。</p>}
            <p>可从闯塔、炼化闲置兵刃取得，用于真器升星。</p>
          </> : <p>这件兵器已不在手中或已达本境上限。</p>)}
          {detail.kind === 'gap' && (gap && gap.key === detail.key ? <>
            <h3>{gap.action} · {gap.material}</h3>
            <p>需 {exact(gap.need)}，现有 {exact(gap.have)}，还差 {exact(gap.need - gap.have)}。</p>
            <div className="sheet-actions">
              <button type="button" className="ink-primary" onClick={() => { close(); navigateTo(gap.destination); }}>{gap.link}</button>
              <button type="button" className="ink-action" onClick={() => { hide(gap.key); close(); }}>暂不看</button>
            </div>
          </> : <p>目标已变化，请回到原处查看。</p>)}
        </section>
      </InkDialog>}
    </header>
  );
}
