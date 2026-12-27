import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Gem, Lock, Sparkles, Unlock, Zap } from 'lucide-react';
import { REALMS } from '../../data/realms';
import { INSCRIPTIONS, INSCRIPTION_MAP, REFINING_TIERS, REFINING_TIER_MAP } from '../../data/refining';
import { REFORGE_AFFIXES, REFORGE_GRADES, affixValue } from '../../data/gearDepth';
import { SWORD_SPIRITS, type SwordSpiritId } from '../../data/swordDao';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { inscriptionMechanism } from '../../engine/gearMechanisms';
import { InscriptionSignature } from './tower/BuildRibbon';
import { canLockAffix, immortalReforgeQuote, reforgeCost } from '../../engine/gearDepthEngine';
import { gearReforgeUnlocked } from '../../engine/progressionUnlocks';
import { relicSpiritLevel } from '../../engine/progressionEngine';
import { canBeginRefining, refiningCosts, type RefiningPayment } from '../../engine/refiningEngine';
import { CURRENCY_LOOPS } from '../../engine/equipmentDisclosure';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { ActionForgeButton, JadePopover, RedDotBadge, StoryDescCard, StoryRichText } from '../gameUi';
import { ItemMark } from '../ItemMark';
import { relicGlyph } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';

function refiningHeroImage(relicId: string, slot?: string): string {
  const base = import.meta.env.BASE_URL;
  if (relicId.includes('blade') || relicId.includes('cleaver')) return `${base}art/weapons/blade.webp`;
  if (relicId.includes('thunder') || relicId.includes('spear')) return `${base}art/weapons/thunder.webp`;
  if (relicId.includes('venom') || relicId.includes('gourd') || relicId.includes('mask')) return `${base}art/weapons/gu.webp`;
  if (relicId.includes('star') || relicId.includes('mirror')) return `${base}art/weapons/star.webp`;
  if (slot === 'weapon' || relicId.includes('sword')) return `${base}art/weapons/sword.webp`;
  return `${base}art/weapons/spirit_spring.webp`;
}

export function RefiningPanel() {
  const state = useGameStore();
  const { sheet, openSheet, closeSheet } = useSceneUi();
  const [hallTab, setHallTab] = useState<'inscribe' | 'reforge' | 'spirit'>('inscribe');
  const [forge, setForge] = useState<typeof import('../swordDeck/refiningEmber')>();
  const [lostSlip, setLostSlip] = useState(false);
  const [selected, setSelected] = useState('');
  const [tierId, setTierId] = useState(REFINING_TIERS[0].id);
  const tier = REFINING_TIER_MAP[tierId];
  const relicId = state.ownedRelics.includes(selected) ? selected : state.equippedRelics[0] ?? state.ownedRelics[0] ?? '';
  const relic = RELIC_MAP[relicId];
  const original = state.relicInscriptions[relicId];
  const spiritLevel = relicSpiritLevel(state.relicSpiritExp[relicId] ?? 0);
  const cost = refiningCosts(state, tier);
  const affixes = state.relicAffixes[relicId];
  const pendingRoll = state.pendingRelicRoll?.relicId === relicId ? state.pendingRelicRoll.affixes : null;
  const reforgeUnlocked = !!relic && gearReforgeUnlocked(state, relicId);
  const washPrice = relic && reforgeUnlocked ? reforgeCost(relicId, state) : null;
  const immortalWash = washPrice ? immortalReforgeQuote(state) : null;
  const lockAllowed = !!relic && canLockAffix(state, relicId);
  const lockedIdx = state.relicLockedAffix[relicId];
  const boundSpirit = state.boundSwordSpirits[relicId];
  // Load the companion with the altar, never on the mountain. A delayed
  // module may enable a button; only a new, live click can spend anything.
  useEffect(() => {
    let present = true;
    import('../swordDeck/refiningEmber').then(api => { if (present) setForge(api); },
      () => { if (present) setLostSlip(true); });
    return () => { present = false; };
  }, []);
  const embers = useMemo(() => forge?.readEmbers(state) ?? 0,
    [forge, state.refiningResult, !!state.refiningTrial, state.saveStatus, state.saveEpoch]);

  function begin(payment: RefiningPayment) {
    const latest = useGameStore.getState();
    if ((!forge && tier.id !== 'silver') || latest.saveEpoch !== state.saveEpoch || latest.saveStatus !== 'ready' ||
      !canBeginRefining(latest, relicId, tier, payment)) return;
    // Finalise a suspended attempt before a fresh one can replace its witness.
    forge?.settlePending(latest);
    latest.beginRefinement(relicId, tier.id, payment);
    if (useGameStore.getState().refiningTrial) {
      if (forge) setLostSlip(!forge.observeHighRefining());
      closeSheet();
    }
  }

  return (
    <SceneFrame
      variant="refining"
      title="铭纹殿"
      status={
        <div className="workshop-currencies num-tabular">
          <span className="ink-tag ink-tag-violet">
            <Zap size={14} aria-hidden="true" />已淬 {Object.keys(state.relicInscriptions).length}
            {lostSlip ? ' · 剑匣未能留印' : embers > 0 ? ' · 劫雷余烬 ' + embers : ''}
          </span>
          {(state.reforgeStones ?? 0) > 0 && (
            <JadePopover
              title="洗练石 · 来源与用途"
              trigger={
                <span className="workshop-currency-pill">
                  <ItemMark id="reforgeStones" size={14} />
                  洗练石 {formatNumber(state.reforgeStones)}
                </span>
              }
            >
              <p>{CURRENCY_LOOPS.reforgeStones?.oneLiner}</p>
            </JadePopover>
          )}
        </div>
      }
      tools={
        hallTab === 'inscribe' ? (
          <>
            <button type="button" className="ink-action" onClick={() => openSheet('refining:tiers')}>
              <Zap size={15} aria-hidden="true" />雷劫：{tier.name}
            </button>
            <button type="button" className="ink-action" onClick={() => openSheet('refining:affixes')}>
              <BookOpen size={15} aria-hidden="true" />十二铭文图谱
            </button>
          </>
        ) : (
          <button type="button" className="ink-action" onClick={() => openSheet('refining:relics')}>
            换一件法宝
          </button>
        )
      }
    >
      <div className="workshop-stage">
        <div className="workshop-header-bar">
          <div className="ui-tabs" role="tablist" aria-label="铭纹殿三重玄法">
            <button
              type="button"
              role="tab"
              aria-selected={hallTab === 'inscribe'}
              aria-pressed={hallTab === 'inscribe'}
              onClick={() => setHallTab('inscribe')}
            >
              <Zap size={14} aria-hidden="true" />引雷淬纹
            </button>
            <button
              type="button"
              role="tab"
              style={{ position: 'relative' }}
              aria-selected={hallTab === 'reforge'}
              aria-pressed={hallTab === 'reforge'}
              onClick={() => setHallTab('reforge')}
            >
              <Sparkles size={14} aria-hidden="true" />词条洗练
              <RedDotBadge show={!!pendingRoll} />
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={hallTab === 'spirit'}
              aria-pressed={hallTab === 'spirit'}
              onClick={() => setHallTab('spirit')}
            >
              <Gem size={14} aria-hidden="true" />器灵共鸣
            </button>
          </div>
        </div>

        {hallTab === 'inscribe' && (
        <div className="relic-altar gf-altar sb-refining-stage">
          {relic ? (
            <>
              <button
                type="button"
                className="altar-relic sb-refining-pedestal"
                data-gear="altar"
                onClick={() => openSheet('refining:relics')}
                aria-label={`选择承雷法宝，当前 ${relic.name}`}
              >
                <span className="sb-thunder-halo" aria-hidden="true" />
                <span className="sb-thunder-ring" aria-hidden="true" />
                <img
                  className="sb-refining-art"
                  src={refiningHeroImage(relicId, relic.slot)}
                  alt={relic.name}
                />
              </button>

              <StoryDescCard
                className="sb-refining-card"
                surface="parchment"
                title={relic.name}
                badge={`${tier.name} · 铭文 ×${tier.strength}`}
                footer={
                  <div className="sb-refining-actions">
                    <button type="button" className="ink-action" onClick={() => openSheet('refining:relics')}>
                      换一件承雷
                    </button>
                    <ActionForgeButton
                      tone="gem"
                      disabled={!relic}
                      onClick={() => openSheet('refining:payment')}
                    >
                      引雷淬宝
                    </ActionForgeButton>
                  </div>
                }
              >
                {original ? (
                  <div className="sb-refining-sig">
                    <InscriptionSignature state={state} id={relicId} />
                  </div>
                ) : null}
                <p className="sb-desc-para">
                  <StoryRichText
                    text={
                      original
                        ? `当前法宝 **器灵 ${spiritLevel} 阶**，已携雷火铭文。再次发起 [[${tier.name}]] 承雷可重刻更高倍率（++铭文 ×${tier.strength}++），${
                            state.spirit < cost.minSpirit
                              ? `当前还 --缺 ${Math.ceil(cost.minSpirit - state.spirit)} 神识--。`
                              : `需耗 --${formatNumber(cost.stones)} 灵石-- 或 --${cost.karma} 业障--。`
                          }`
                        : `当前法宝 **器灵 ${spiritLevel} 阶**，初次承雷即可铭刻一枚改变战斗机制的 **专属天雷铭文**（++倍率 ×${tier.strength}++）。${
                            state.spirit < cost.minSpirit
                              ? `眼下 --缺 ${Math.ceil(cost.minSpirit - state.spirit)} 神识--，恢复神识后再引雷。`
                              : `本次引雷消耗 --${formatNumber(cost.stones)} 灵石-- 或 --${cost.karma} 业障--。`
                          }`
                    }
                  />
                </p>
                {!!embers && !state.refiningTrial && (
                  <p className="sb-desc-para" data-forge-ember="" role="status">
                    <StoryRichText text={`剑匣尚余 **${embers === 1 ? '一' : '两'}枚劫雷余烬**，入 [[古剑冢]] 可继续温养成剑。`} />
                  </p>
                )}
              </StoryDescCard>
            </>
          ) : (
            <span className="scene-empty">尚无承雷法宝</span>
          )}
        </div>
        )}

        {hallTab === 'reforge' && (
          <div className="workshop-content" data-local-scroll>
            {relic ? (
              <div className="workshop-card">
                <div className="workshop-card-head">
                  <h4>{relic.name} · 双词条洗练</h4>
                  <button type="button" className="ink-action" onClick={() => openSheet('refining:relics')}>换一件法宝</button>
                </div>
                {!reforgeUnlocked ? (
                  <p>需踏入金丹期或将法宝立为本命，方可开启词条洗练。</p>
                ) : (
                  <>
                    <div className="workshop-affix-grid">
                      {(affixes ?? []).map((affix, idx) => {
                        const def = REFORGE_AFFIXES[affix.id];
                        const isLocked = lockedIdx === idx;
                        return (
                          <div key={idx} className={`workshop-affix-card ${isLocked ? 'is-locked' : ''}`}>
                            <div className="workshop-row-meta">
                              <strong>{def.name} · {REFORGE_GRADES[affix.grade].name}</strong>
                              <small>{affixValue(affix)}</small>
                            </div>
                            {lockAllowed && (
                              <button
                                type="button"
                                className="ink-action"
                                aria-label={isLocked ? '解锁词条' : '锁定词条'}
                                onClick={() => state.toggleLockAffix(relicId, idx as 0 | 1)}
                              >
                                {isLocked ? <Lock size={14} aria-hidden="true" /> : <Unlock size={14} aria-hidden="true" />}
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {!affixes && <p>尚未洗练词条，首次洗练可随机觉醒两条词条。</p>}
                    </div>

                    {pendingRoll ? (
                      <div className="workshop-card">
                        <div className="workshop-card-head">
                          <h4>新词条预览（尚未覆盖）</h4>
                        </div>
                        <div className="workshop-affix-grid">
                          {pendingRoll.map((a, idx) => (
                            <div key={idx} className="workshop-affix-card">
                              <div className="workshop-row-meta">
                                <strong>{REFORGE_AFFIXES[a.id].name} · {REFORGE_GRADES[a.grade].name}</strong>
                                <small>{affixValue(a)}</small>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="ui-bar">
                          <ActionForgeButton tone="jade" onClick={() => state.settleRelicReforge(false)}>保留原词条</ActionForgeButton>
                          <ActionForgeButton tone="gem" redDot onClick={() => state.settleRelicReforge(true)}>采用新词条</ActionForgeButton>
                        </div>
                      </div>
                    ) : washPrice && (
                      <div className="ui-bar">
                        <ActionForgeButton
                          tone="gem"
                          disabled={state.spiritStones < washPrice.stones || state.spirit < washPrice.spirit}
                          cost={`灵石 ${formatNumber(washPrice.stones)} · 神识 ${formatNumber(washPrice.spirit)}`}
                          onClick={() => state.rollRelicReforge(relicId, false)}
                        >
                          普通洗练
                        </ActionForgeButton>
                        {(state.reforgeStones ?? 0) > 0 && (
                          <ActionForgeButton
                            tone="jade"
                            disabled={state.spiritStones < washPrice.stones || state.spirit < washPrice.spirit}
                            cost="洗练石 ×1"
                            onClick={() => state.rollRelicReforge(relicId, true)}
                          >
                            灵石精洗
                          </ActionForgeButton>
                        )}
                        {immortalWash && immortalWash.left > 0 && (
                          <ActionForgeButton
                            tone="gold"
                            onClick={() => state.rollRelicReforge(relicId, 'immortal')}
                          >
                            仙品洗练
                          </ActionForgeButton>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : <p className="scene-empty">尚无可洗练法宝</p>}
          </div>
        )}

        {hallTab === 'spirit' && (
          <div className="workshop-content" data-local-scroll>
            {relic ? (
              <div className="workshop-card">
                <div className="workshop-card-head">
                  <h4>{relic.name} · 器灵共鸣</h4>
                  <span className="ink-tag num-tabular">器灵 {spiritLevel} 阶 · 修为 {formatNumber(state.relicSpiritExp[relicId] ?? 0)}</span>
                </div>
                <p>携法宝入塔出战，器灵修为随之增长，并可在此为法宝结契剑灵激活专属战技共鸣。</p>
                <div className="workshop-list">
                  {(Object.keys(SWORD_SPIRITS) as SwordSpiritId[]).map((sid) => {
                    const sp = SWORD_SPIRITS[sid];
                    const tamed = state.tamedSwordSpirits.includes(sid);
                    const active = boundSpirit === sid;
                    return (
                      <div key={sid} className="workshop-row">
                        <div className="workshop-row-meta">
                          <strong>{sp.name}{active ? ' · 已共鸣' : ''}</strong>
                          <small>{sp.description}</small>
                        </div>
                        <button
                          type="button"
                          className={active ? 'ink-primary' : 'ink-action'}
                          disabled={!tamed && !active}
                          onClick={() => state.bindSwordSpirit(relicId, active ? null : sid)}
                        >
                          {active ? '解契' : tamed ? '共鸣' : '未驯服'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : <p className="scene-empty">尚无法宝</p>}
          </div>
        )}
      </div>

      {sheet === 'refining:relics' && (
        <InkSheet id="refining:relics" title="承雷法宝">
          <div className="tile-grid">
            {state.ownedRelics.map((id) => {
              const item = RELIC_MAP[id];
              const insc = state.relicInscriptions[id];
              return (
                <ItemTile
                  key={id}
                  data-etch-relic={id}
                  name={item.name}
                  glyph={relicGlyph(item)}
                  rank={item.rarity}
                  badge={insc ? (insc.id === 'set_wildcard' ? '万象' : INSCRIPTION_MAP[insc.id].name.slice(0, 2)) : undefined}
                  marked={id === relicId ? 'active' : undefined}
                  onClick={() => { setSelected(id); closeSheet(); }}
                />
              );
            })}
          </div>
        </InkSheet>
      )}

      {sheet === 'refining:tiers' && (
        <InkSheet id="refining:tiers" title="雷劫强度">
          <div className="tile-grid">
            {REFINING_TIERS.map((option) => (
              <ItemTile
                key={option.id}
                name={option.name}
                glyph={{ kind: 'seal', tone: option.id === tierId ? 'gold' : 'violet' }}
                badge={`×${option.strength}`}
                marked={tierId === option.id ? 'active' : undefined}
                onClick={() => { setTierId(option.id); closeSheet(); }}
              />
            ))}
          </div>
          <ul className="sheet-list">
            {REFINING_TIERS.map((option) => (
              <li key={option.id}>
                {option.name} · {REALMS[option.realmIndex].name} · 神识 {refiningCosts(state, option).minSpirit}
              </li>
            ))}
          </ul>
        </InkSheet>
      )}

      {sheet === 'refining:payment' && (
        <InkSheet id="refining:payment" title="引雷淬宝" eyebrow={tier.name}>
          {relic && (
            <SheetItem glyph={relicGlyph(relic)}>
              <strong>{relic.name}</strong>
              <InscriptionSignature state={state} id={relicId}/>
              <p>器灵 {spiritLevel} 阶。温养提升承雷气血与祭宝次数。</p>
              {original && (
                <p>上次承{REFINING_TIER_MAP[original.tierId].name}。本次成功后会换下旧铭。</p>
              )}
            </SheetItem>
          )}
          <dl className="sheet-metrics">
            <div><dt>神识需求</dt><dd>{cost.minSpirit}</dd></div>
            <div><dt>可借业障</dt><dd>{formatNumber(state.heartDemon)}</dd></div>
            <div><dt>铭文增益</dt><dd>×{tier.strength}</dd></div>
          </dl>
          <p>借业障会增强每道雷。离场后雷劫照常结算。</p>
          {tier.id !== 'silver' && <p>此劫若失手，剑匣可收一枚劫雷余烬，至多两枚。带入古剑冢，温养可成「百炼破劫斩」。</p>}
          <div className="sheet-actions" data-guide="refine-start">
            <button
              type="button"
              className="ink-primary"
              disabled={(!forge && tier.id !== 'silver') || !canBeginRefining(state, relicId, tier, 'stones')}
              onClick={() => begin('stones')}
            >
              <Gem size={15} aria-hidden="true" />灵石引雷 · {formatNumber(cost.stones)}
            </button>
            <button
              type="button"
              className="ink-action"
              disabled={(!forge && tier.id !== 'silver') || !canBeginRefining(state, relicId, tier, 'karma')}
              onClick={() => begin('karma')}
            >
              借业障引雷 · {cost.karma}
            </button>
          </div>
        </InkSheet>
      )}

      {sheet === 'refining:affixes' && (
        <InkSheet id="refining:affixes" title="十二天劫铭文" eyebrow={`共 ${INSCRIPTIONS.length} 种`}>
          <ul className="sheet-list refining-affix-list">
            {[...INSCRIPTIONS].sort((a, b) => Number(b.id === original?.id) - Number(a.id === original?.id)).map((affix) => {
              const isWildcard = affix.id === 'set_wildcard';
              return (
                <li key={affix.id} className={isWildcard ? 'is-wildcard' : ''}>
                  <div className="gf-etch-row">
                    <div className="gf-etch-copy">
                      <strong>
                        {isWildcard && <Sparkles size={13} aria-hidden="true" />}
                        {affix.name}{original?.id === affix.id && <em>本器</em>}
                      </strong>
                      <span>{inscriptionMechanism(affix.id, state, relicId)}</span>
                    </div>
                    <JadePopover title={affix.name} trigger="ⓘ 详述" className="gf-etch-info">
                      <p><TermText text={affix.description} /></p>
                    </JadePopover>
                  </div>
                </li>
              );
            })}
          </ul>
          <p>穿戴后铭文生效。选作护道法宝时，器灵与铭文一同传承。</p>
        </InkSheet>
      )}
    </SceneFrame>
  );
}
