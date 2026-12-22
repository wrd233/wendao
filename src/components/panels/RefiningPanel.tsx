import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Gem, Sparkles, Zap } from 'lucide-react';
import { REALMS } from '../../data/realms';
import { INSCRIPTIONS, INSCRIPTION_MAP, REFINING_TIERS, REFINING_TIER_MAP } from '../../data/refining';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { inscriptionMechanism } from '../../engine/gearMechanisms';
import { InscriptionSignature } from './tower/BuildRibbon';
import { relicSpiritLevel } from '../../engine/progressionEngine';
import { canBeginRefining, refiningCosts, type RefiningPayment } from '../../engine/refiningEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { JadePopover } from '../gameUi';
import { InkGlyph, relicGlyph } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';

export function RefiningPanel() {
  const state = useGameStore();
  const { sheet, openSheet, closeSheet } = useSceneUi();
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
      title="引雷台"
      status={
        <span className="ink-tag ink-tag-violet">
          <Zap size={14} aria-hidden="true" />已淬 {Object.keys(state.relicInscriptions).length}
          {lostSlip ? ' · 剑匣未能留印' : embers > 0 ? ' · 劫雷余烬 ' + embers : ''}
        </span>
      }
      tools={
        <>
          <button type="button" className="ink-action" onClick={() => openSheet('refining:tiers')}>
            <Zap size={15} aria-hidden="true" />{tier.name}
          </button>
          <button type="button" className="ink-action" onClick={() => openSheet('refining:affixes')}>
            <BookOpen size={15} aria-hidden="true" />十二铭文
          </button>
          <button type="button" className="ink-primary" disabled={!relic} onClick={() => openSheet('refining:payment')}>
            <Zap size={15} aria-hidden="true" />引雷淬宝
          </button>
        </>
      }
    >
      <div className="relic-altar gf-altar">
        <svg className="altar-orbit" viewBox="0 0 320 240" aria-hidden="true">
          <ellipse cx="160" cy="173" rx="146" ry="50" fill="#9580af" fillOpacity=".09" stroke="#aa8ebc" strokeOpacity=".31" strokeDasharray="2 6" />
          <ellipse cx="160" cy="172" rx="120" ry="34" fill="#161926" fillOpacity=".73" stroke="#e0c5f8" strokeOpacity=".25" />
          <path d="m125 1-18 62 31-17-9 54 31-39m53-51-15 48 21-8-13 43" fill="none" stroke="#d3b3ed" strokeOpacity=".45" strokeWidth="1.4" />
          <path d="M34 169q123-21 249 0M64 197q86 16 195-3" fill="none" stroke="#c3a6e2" strokeOpacity=".31" />
        </svg>
        {relic ? (
          <button
            type="button"
            className="altar-relic"
            data-gear="altar"
            onClick={() => openSheet('refining:relics')}
            aria-label={`选择承雷法宝，当前 ${relic.name}`}
          >
            <InkGlyph {...relicGlyph(relic)} />
            <strong>{relic.name}</strong>
            {original ? <InscriptionSignature state={state} id={relicId}/>
              : <span className="gf-etch">器灵 {spiritLevel} 阶 · 初次承雷，可得一枚铭文</span>}
            <small>{tier.name} · 铭文 ×{tier.strength} · {state.spirit < cost.minSpirit
              ? '缺 ' + Math.ceil(cost.minSpirit - state.spirit) + ' 神识' : formatNumber(cost.stones) + ' 灵石或 ' + cost.karma + ' 业障'}</small>
            {!!embers && !state.refiningTrial && <small data-forge-ember="" role="status">
              剑匣尚有{embers === 1 ? '一' : '两'}枚劫雷余烬，入古剑冢可温养成剑。
            </small>}
            <span className="gf-rechoose">换一件承雷</span>
          </button>
        ) : (
          <span className="scene-empty">尚无承雷法宝</span>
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
