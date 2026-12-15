import { DAO_LADDER } from '../../data/daoLadder';
import { availableDaoProofs, daoProofName, PROOF_PRIVILEGES } from '../../engine/daoInheritanceEngine';
import { doctrineSummary, LIFE_DOCTRINES, SINGULARITIES } from '../../data/singularities';
import type { LifeDoctrine } from '../../types/game';
import { useState } from 'react';
import { BookOpen, CheckCircle2, CloudFog, Compass, Crown, Flame, Gem, Lock, Orbit, RefreshCw, RotateCcw, Sparkles, Swords } from 'lucide-react';
import { daoUpgradeCost, DAO_UPGRADES, DAO_UPGRADE_MAP, DESTINIES, DESTINY_MAP } from '../../data/destinies';
import { NATAL_FORGE_TIERS } from '../../data/gearDepth';
import { SPIRIT_FIRES } from '../../data/alchemyDepth';
import { CURIO_MAP } from '../../data/curios';
import { MAX_CALAMITY_LEVEL, type KarmaRealmId } from '../../data/karmaRealms';
import { STAR_CORE_MAP } from '../../data/starCores';
import { PRACTICE_TRIALS, PRACTICE_TRIAL_MAP } from '../../data/trials';
import { IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX, REALMS } from '../../data/realms';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { calamityModifiers, karmaBreakPower, karmaRealmsView, maxSelectableCalamity } from '../../engine/karmaEngine';
import { packedInheritance, canInheritRelic, canReincarnate, canReturnToMortalRealm, chronicleTotals, lifeEpithet, DESTINY_DESIGNATION_COST, DESTINY_REROLL_COST, prestigeBreakdown,
  reincarnationBagLimits } from '../../engine/prestigeEngine';
import { activePracticeTrial, practiceTrialProgress } from '../../engine/trialEngine';
import { rebirthPreviewReady } from '../../engine/questEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { SectLegacySheet } from './SectLegacySheet';
import { archetypeTones, InkGlyph, relicGlyph } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';
import { AscensionScene } from './AscensionScene';
import { KarmaDuel } from './CultivationDuel';
import { DaoPressureBadge } from '../combat/DuelStage';

const CALAMITY_LABELS = ['无劫', '一重', '二重', '三重', '四重', '五重', '六重', '七重', '八重', '九重'] as const;

export function PrestigePanel() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet } = useSceneUi();
  const [stageTab, setStageTab] = useState<'altar' | 'karma'>('altar');
  const [selectedTrial, setSelectedTrial] = useState<string | null>(null);
  const [nextCalamity, setNextCalamity] = useState(state.calamityLevel);
  const [duelId, setDuelId] = useState<KarmaRealmId | null>(null);
  const [showAscension, setShowAscension] = useState(state.realmIndex >= MAHAYANA_REALM_INDEX);
  const currentTrial = activePracticeTrial(state);
  const progress = practiceTrialProgress(state);
  const limits = reincarnationBagLimits(state);
  const available = canReincarnate(state) || canReturnToMortalRealm(state);
  const prestige = prestigeBreakdown(state);
  const bag = packedInheritance(state);
  const carried = [
    ...bag.inheritedRelicIds.map(id => RELIC_MAP[id].name + '虚影'),
    ...bag.inheritedStarCores.map(id => STAR_CORE_MAP[id].name),
    ...bag.inheritedCurios.map(id => CURIO_MAP[id].name),
    ...(bag.inheritedSpiritFire ? [SPIRIT_FIRES[bag.inheritedSpiritFire].name] : []),
  ];
  const pending = state.pendingDestinyChoices.length > 0;
  const proofs = availableDaoProofs(state);
  const currentDestiny = state.activeDestinyId ? DESTINY_MAP[state.activeDestinyId] : null;
  const destiny = sheet?.startsWith('prestige:destiny:') ? DESTINY_MAP[sheet.slice('prestige:destiny:'.length)] : undefined;
  const upgrade = sheet?.startsWith('prestige:upgrade:') ? DAO_UPGRADE_MAP[sheet.slice('prestige:upgrade:'.length)] : undefined;
  const level = upgrade ? state.daoUpgrades[upgrade.id] ?? 0 : 0;
  const cost = upgrade ? daoUpgradeCost(upgrade, level) : 0;
  const unlockedAscension = state.realmIndex >= MAHAYANA_REALM_INDEX || state.ascensionCount > 0;
  const immortal = state.realmIndex === IMMORTAL_REALM_INDEX;
  const maxCalamity = maxSelectableCalamity(state);
  const calamity = Math.min(nextCalamity, maxCalamity);
  const nextModifiers = calamityModifiers(calamity);
  const rebirthLabel = immortal ? '重入凡尘' : '兵解重修';
  const effectiveTab = guide?.anchor === 'prestige-rebirth' || guide?.anchor === 'rebirth-preview' ? 'altar' : stageTab;
  const karmaRealms = karmaRealmsView(state);
  const selectedKarma = sheet?.startsWith('prestige:karma:')
    ? karmaRealms.find((realm) => realm.id === sheet.slice('prestige:karma:'.length))
    : undefined;
  const breakPower = karmaBreakPower(state);
  const hasReadyKarma = karmaRealms.some((realm) => !realm.cleared && realm.canEnter);
  const bagSelectedCount =
    state.inheritedRelicIds.length +
    state.inheritedStarCores.length +
    Number(!!state.inheritedSpiritFire) +
    state.inheritedCurios.length;

  const chronicle = sheet === 'prestige:chronicle' ? chronicleTotals(state) : null;

  const DOCTRINE_IDS = Object.keys(LIFE_DOCTRINES) as LifeDoctrine[];

  function renderDoctrinePicker(
    title: string,
    selected: LifeDoctrine,
    onSelect: (id: LifeDoctrine) => void,
    disabled = false,
  ) {
    return (
      <section className="doctrine-picker" aria-label={title}>
        <div className="doctrine-picker-head">
          <strong><Compass size={14} aria-hidden="true" />{title} · {LIFE_DOCTRINES[selected]}</strong>
          <span>不锁系统 · 随时自由修诸艺</span>
        </div>
        <div className="doctrine-pills" role="radiogroup" aria-label={`选择${title}`}>
          {DOCTRINE_IDS.map((id) => {
            const isSelected = selected === id;
            const tone = id === 'polymath' ? 'is-polymath' : id === 'free' ? 'is-free' : 'is-spec';
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={disabled}
                className={`doctrine-pill ${tone} ${isSelected ? 'is-active' : ''}`}
                onClick={() => onSelect(id)}
              >
                {LIFE_DOCTRINES[id]}
              </button>
            );
          })}
        </div>
        <p className="doctrine-summary">{doctrineSummary(selected)}</p>
      </section>
    );
  }

  const calamityDial = (
    <section className="calamity-dial" aria-label="历世劫数">
      <div className="calamity-dial-head">
        <strong><Flame size={14} aria-hidden="true" />历世劫数 · {CALAMITY_LABELS[calamity]}</strong>
        <span className="num-tabular">已开放 0–{maxCalamity} 重</span>
      </div>
      <div className="calamity-steps" role="radiogroup" aria-label="选择下一世劫数">
        {Array.from({ length: MAX_CALAMITY_LEVEL + 1 }, (_, lv) => {
          const locked = lv > maxCalamity;
          const active = calamity === lv;
          return (
            <button
              key={lv}
              type="button"
              role="radio"
              aria-checked={active}
              className={`calamity-step ${active ? 'is-active' : ''} ${locked ? 'is-locked' : ''}`}
              disabled={!available || locked}
              onClick={() => setNextCalamity(lv)}
            >
              {locked && <Lock size={10} aria-hidden="true" />}
              <span>{CALAMITY_LABELS[lv]}</span>
            </button>
          );
        })}
      </div>
      <div className="calamity-metrics num-tabular">
        <span>敌血 <strong>×{nextModifiers.enemyHp.toFixed(2)}</strong></span>
        <span>敌攻 <strong>×{nextModifiers.enemyAttack.toFixed(2)}</strong></span>
        <span className="is-gold">道果 <strong>×{(1 + .10 * calamity).toFixed(2)}</strong></span>
        <span className="is-jade">掉宝 <strong>×{nextModifiers.treasure.toFixed(2)}</strong></span>
      </div>
    </section>
  );

  if (duelId) {
    return (
      <KarmaDuel
        id={duelId}
        onExit={() => {
          setDuelId(null);
          setStageTab('karma');
        }}
      />
    );
  }

  if (!pending && unlockedAscension && guide?.anchor !== 'prestige-rebirth' && (showAscension || sheet?.startsWith('prestige:ascension:'))) {
    return <AscensionScene onReturn={() => { closeSheet(); setShowAscension(false); }}
      onRebirth={() => { setShowAscension(false); setStageTab('altar'); openSheet('prestige:confirm'); }} />;
  }

  return (
    <SceneFrame variant="prestige" title={pending ? '择先天命格' : effectiveTab === 'karma' ? '因果秘境殿' : '轮回台'} status={<>
      <span className="ink-tag ink-tag-violet num-tabular">
        {pending ? `第 ${state.reincarnationCount + 1} 世` : `道果 ${state.daoFruits}`}
      </span>
      <span className="ink-tag">{LIFE_DOCTRINES[state.lifeDoctrine]}</span>
      {!pending && state.calamityLevel > 0 && (
        <span className="ink-tag ink-tag-gold">{CALAMITY_LABELS[state.calamityLevel]}劫</span>
      )}
    </>} tools={pending ? undefined : <>
      <button className="ink-action" onClick={() => openSheet('prestige:inherit')}>
        <Gem size={15} aria-hidden="true" />轮回行囊{bagSelectedCount > 0 ? ` (${bagSelectedCount})` : ''}
      </button>
      <button className="ink-action" onClick={() => openSheet('prestige:trials')}><Sparkles size={15} aria-hidden="true" />试炼</button>
      <button className="ink-action" onClick={() => openSheet('prestige:upgrades')}><Crown size={15} aria-hidden="true" />道果树</button>
      <button className="ink-action" onClick={() => openSheet('prestige:chronicle')}>
        <BookOpen size={15} aria-hidden="true" />历世长卷
      </button>
      {state.realmIndex >= 2 && (state.sectLegacyPending || state.sectSteles.length > 0) &&
        <button className="ink-action" onClick={() => openSheet('prestige:sect-legacy')}>旧日祖庭遗泽</button>}
      <button className={`ink-primary ${available ? 'glow-gold-ready' : ''}`} data-guide="prestige-rebirth" disabled={!available}
        onClick={() => openSheet('prestige:confirm')}><RotateCcw size={15} aria-hidden="true" />{rebirthLabel}</button>
      {unlockedAscension && <button className="ink-action" onClick={() => setShowAscension(true)}><Orbit size={15} aria-hidden="true" />{immortal ? '太初仙门' : '飞升'}</button>}
    </>}>
      {pending ? (
        <div className="destiny-stage">
          <div className="destiny-pair-layout" data-local-scroll>
            <section className="destiny-column" aria-label="择先天命格">
              <div className="destiny-column-head">
                <strong>先天命格 · 三选一</strong>
                <span className="num-tabular">道果 {state.daoFruits}</span>
              </div>
              <div className="destiny-podium" data-guide="destiny-choice">
                {state.pendingDestinyChoices.map((id) => {
                  const option = DESTINY_MAP[id];
                  return <ItemTile key={id} name={option.name} badge={ARCHETYPE_LABEL[option.archetype]}
                    glyph={{ kind: 'charm', tone: archetypeTones[option.archetype] }}
                    onClick={() => openSheet(`prestige:destiny:${option.id}`)} />;
                })}
              </div>
              <div className="destiny-fate-bar">
                <button type="button" className="ink-action" disabled={state.daoFruits < DESTINY_REROLL_COST}
                  onClick={state.rerollDestinyChoices}>
                  <RefreshCw size={14} aria-hidden="true" />重推天机 · {DESTINY_REROLL_COST} 道果
                </button>
                <button type="button" className="ink-action is-designate" disabled={state.daoFruits < DESTINY_DESIGNATION_COST}
                  onClick={() => openSheet('prestige:designate')}>
                  <Sparkles size={14} aria-hidden="true" />钦定命格 · {DESTINY_DESIGNATION_COST} 道果
                </button>
              </div>
            </section>
            <div className="destiny-doctrine-column">
              {renderDoctrinePicker('本世道途', state.lifeDoctrine, state.selectLifeDoctrine)}
            </div>
          </div>
        </div>
      ) : (
        <div className="prestige-stage">
          <div className="prestige-top-bar">
            <div className="prestige-stage-tabs" role="tablist" aria-label="轮回台切换">
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === 'altar'}
                className="prestige-tab-pill"
                onClick={() => setStageTab('altar')}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>轮回台</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === 'karma'}
                className="prestige-tab-pill"
                onClick={() => setStageTab('karma')}
              >
                <Swords size={13} aria-hidden="true" />
                <span>因果秘境</span>
                <small className="num-tabular">{state.clearedKarmaRealms.length}/5</small>
                {hasReadyKarma && <i className="market-pill-dot" aria-label="有可挑战因果秘境" />}
              </button>
            </div>
            {effectiveTab === 'karma' && (
              <span className="karma-power-chip num-tabular" title="轮回 +1.0 · 首破秘境 +0.8 · 试炼 +0.7 · 飞升 +3.0">
                破压底蕴 <strong>{breakPower.toFixed(1)}</strong>
              </span>
            )}
          </div>

          {effectiveTab === 'altar' ? (
            <div className="relic-altar reincarnation-altar">
              <svg className="altar-orbit" viewBox="0 0 320 240" aria-hidden="true">
                <ellipse cx="160" cy="142" rx="146" ry="53" fill="#8e6ea8" fillOpacity=".13" stroke="#c2a0d0" strokeOpacity=".3" strokeDasharray="2 6" />
                <ellipse cx="160" cy="132" rx="119" ry="38" fill="none" stroke="#b79cc6" strokeOpacity=".28" />
                <path d="M34 139q-13-30 110-33t143 35M66 169q121 27 204-15" fill="none" stroke="#c4a3d4" strokeOpacity=".24" />
              </svg>
              <div className="altar-relic-stack">
                <button type="button" className="altar-relic" onClick={() => openSheet(currentDestiny ? `prestige:destiny:${currentDestiny.id}` : 'prestige:rules')}
                  aria-label={currentDestiny?.name ?? '轮回结算规则'}>
                  <InkGlyph kind="charm" tone={currentDestiny ? archetypeTones[currentDestiny.archetype] : 'violet'} />
                  <strong>{currentDestiny?.name ?? '轮回玉佩'}</strong>
                  <div className="altar-pair-tags">
                    <span className="ink-tag ink-tag-gold">{LIFE_DOCTRINES[state.lifeDoctrine]}</span>
                    <span className="ink-tag ink-tag-violet">{available ? `道果 +${prestige.fruits}` : immortal ? '太初纪元' : '元婴可兵解'}</span>
                  </div>
                </button>
                {available && rebirthPreviewReady(state) && (
                  <button
                    type="button"
                    className="prestige-mirror-seal"
                    data-guide="rebirth-preview"
                    onClick={() => openSheet('prestige:preview')}
                  >
                    <Sparkles size={13} aria-hidden="true" />
                    <span>轮回推演镜 · {prestige.fruits} 道果</span>
                  </button>
                )}
              </div>
              {currentDestiny && <button className="altar-info ink-action" onClick={() => openSheet('prestige:rules')}>结算</button>}
            </div>
          ) : (
            <div className="karma-hall" data-local-scroll aria-label="五大因果秘境殿">
              <div className="karma-realm-grid">
                {karmaRealms.map((realm) => (
                  <button
                    key={realm.id}
                    type="button"
                    className={`karma-plaque ${realm.cleared ? 'is-cleared' : realm.canEnter ? 'is-ready' : 'is-veiled'}`}
                    onClick={() => openSheet(`prestige:karma:${realm.id}`)}
                  >
                    <div className="karma-plaque-copy">
                      <h3>{realm.name}</h3>
                      <span className="karma-plaque-elder">守关老祖 · {realm.opponent.name}</span>
                    </div>
                    {realm.cleared ? (
                      <span className="ink-seal karma-seal-cleared">已破</span>
                    ) : realm.canEnter ? (
                      <span className="ink-tag ink-tag-jade">可入</span>
                    ) : realm.meetsCondition ? (
                      <span className="ink-tag karma-tag-mist">暂闭</span>
                    ) : (
                      <span className="ink-tag karma-tag-mist">未齐</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {sheet && selectedKarma && (
        <InkSheet
          id={sheet}
          title={selectedKarma.name}
          eyebrow={`守关老祖 · ${selectedKarma.opponent.name}`}
        >
          <p className={`karma-plaque-cond ${selectedKarma.meetsCondition ? 'is-met' : 'is-unmet'}`}>
            {selectedKarma.meetsCondition ? <CheckCircle2 size={14} aria-hidden="true" /> : <CloudFog size={14} aria-hidden="true" />}
            <span>{selectedKarma.condition}</span>
          </p>

          <div className="karma-plaque-pressure">
            <DaoPressureBadge pressure={selectedKarma.pressure} showHint />
          </div>

          <div className="karma-plaque-reward">
            <small>{selectedKarma.cleared ? '终极秘传 · 已录' : '首破终极秘传'}</small>
            <p>{selectedKarma.reward}</p>
          </div>

          <div className="sheet-actions">
            <button
              type="button"
              className={selectedKarma.canEnter && !selectedKarma.cleared ? 'ink-primary glow-gold-ready' : 'ink-primary'}
              disabled={!selectedKarma.canEnter}
              onClick={() => {
                closeSheet();
                setDuelId(selectedKarma.id);
              }}
            >
              <Swords size={14} aria-hidden="true" />
              {!selectedKarma.meetsCondition
                ? '因果未应'
                : !selectedKarma.canEnter
                  ? '劫中暂闭'
                  : selectedKarma.cleared
                    ? `再会${selectedKarma.opponent.name}`
                    : `踏入秘境 · 战${selectedKarma.opponent.name}`}
            </button>
          </div>
        </InkSheet>
      )}
      {sheet && destiny && <InkSheet id={sheet} title={destiny.name} eyebrow={ARCHETYPE_LABEL[destiny.archetype]}>
        <SheetItem glyph={{ kind: 'charm', tone: archetypeTones[destiny.archetype] }}><p><TermText text={destiny.description} /></p></SheetItem>
        <div className="doctrine-note-strip">
          <strong>本世道途 · {LIFE_DOCTRINES[state.lifeDoctrine]}</strong>
          <p>{doctrineSummary(state.lifeDoctrine)}</p>
        </div>
        {state.pendingDestinyChoices.includes(destiny.id) && <div className="sheet-actions">
          <button className="ink-primary" onClick={() => { closeSheet(); state.chooseDestiny(destiny.id); }}>择此命格</button>
        </div>}
      </InkSheet>}
      {sheet === 'prestige:designate' && pending && <InkSheet id="prestige:designate" title="钦定先天命格" eyebrow={`消耗 ${DESTINY_DESIGNATION_COST} 道果 · 持有 ${state.daoFruits}`} wide>
        <p>以历世道果逆改天机，直接选定本世命格，直指心仪因果秘境。</p>
        <ul className="sheet-list destiny-designate-list">
          {DESTINIES.map((option) => (
            <li key={option.id} className="destiny-designate-row">
              <div className="destiny-designate-copy">
                <div className="destiny-designate-head">
                  <strong>{option.name}</strong>
                  <span className="ink-tag">{ARCHETYPE_LABEL[option.archetype]}</span>
                </div>
                <p><TermText text={option.description} /></p>
              </div>
              <button type="button" className="ink-primary" disabled={state.daoFruits < DESTINY_DESIGNATION_COST}
                onClick={() => { if (state.designateDestiny(option.id)) closeSheet(); }}>
                钦定 · {DESTINY_DESIGNATION_COST}
              </button>
            </li>
          ))}
        </ul>
      </InkSheet>}
      {sheet === 'prestige:preview' && (() => {
        const totalFruits = state.daoFruits + prestige.fruits;
        const autoCards = [
          {
            id: 'dao_auto_meridian',
            name: '前世道忆',
            cost: 36,
            desc: '自动贯通基础经脉',
            owned: (state.daoUpgrades['dao_auto_meridian'] ?? 0) >= 1,
          },
          {
            id: 'dao_cave_blueprint',
            name: '阵图铭心',
            cost: 48,
            desc: '按余额一键复原洞府',
            owned: (state.daoUpgrades['dao_cave_blueprint'] ?? 0) >= 1,
          },
        ] as const;

        return (
          <InkSheet id="prestige:preview" title="轮回推演镜" eyebrow="首周宿命双照 · 留世或兵解">
            <div className="rebirth-mirror">
              <section className="rebirth-mirror-hero" aria-label="本世道果推演">
                <div className="rebirth-mirror-hero-top">
                  <div className="rebirth-mirror-emblem" aria-hidden="true">
                    <svg viewBox="0 0 48 48" width="46" height="46">
                      <ellipse cx="24" cy="24" rx="20" ry="9" transform="rotate(-26 24 24)" fill="none" stroke="#c49bff" strokeWidth="1.35" strokeOpacity="0.72" />
                      <ellipse cx="24" cy="24" rx="20" ry="9" transform="rotate(26 24 24)" fill="none" stroke="#e5b95c" strokeWidth="1.25" strokeOpacity="0.62" strokeDasharray="3 2.5" />
                      <circle cx="24" cy="24" r="7.5" fill="rgba(196, 155, 255, 0.14)" stroke="#f6cd86" strokeWidth="1.4" />
                      <path d="M24 14.5 L25.6 22.4 L33.5 24 L25.6 25.6 L24 33.5 L22.4 25.6 L14.5 24 L22.4 22.4 Z" fill="#f6cd86" />
                    </svg>
                  </div>
                  <div className="rebirth-mirror-numbers num-tabular">
                    <div className="rebirth-mirror-gain">
                      <span>本世可得</span>
                      <strong>+{prestige.fruits}</strong>
                      <em>道果</em>
                    </div>
                    <div className="rebirth-mirror-total">
                      结算后共 <b>{totalFruits}</b> 道果
                      {prestige.crossRealmFruits > 0 && <p>含越境嘉奖 +{prestige.crossRealmFruits}</p>}
                    </div>
                  </div>
                </div>
                <span className="rebirth-speed-chip">
                  <Sparkles size={12} aria-hidden="true" />
                  携本命与自动化重修 · 重返元婴参考提速 ≈ 3.5×
                </span>
              </section>

              <section className="rebirth-auto-grid" aria-label="跨世自动化玉牌">
                {autoCards.map((card) => {
                  const statusTone = card.owned ? 'is-owned' : totalFruits >= card.cost ? 'is-ready' : 'is-short';
                  const statusText = card.owned ? '已习得' : totalFruits >= card.cost ? '立即可购' : `尚差 ${card.cost - totalFruits} 道果`;
                  return (
                    <div key={card.id} className={`rebirth-auto-card ${statusTone}`}>
                      <div className="rebirth-auto-head">
                        <strong>{card.name}</strong>
                        <span className={`rebirth-auto-badge ${statusTone} num-tabular`}>{statusText}</span>
                      </div>
                      <p className="rebirth-auto-desc num-tabular">
                        <em>{card.cost} 道果</em>
                        <span>{card.desc}</span>
                      </p>
                    </div>
                  );
                })}
              </section>

              <div className="rebirth-ledger-strip" aria-label="轮回留归对照">
                <div className="rebirth-ledger-row is-keep">
                  <span className="rebirth-ledger-tag">永留</span>
                  <p>万象仙录、历史器谱、古宝保底槽、道果树与择定传承</p>
                </div>
                <div className="rebirth-ledger-row is-reset">
                  <span className="rebirth-ledger-tag">归尘折果</span>
                  <p>境界、灵气灵石、地脉与剑匣（每 5 重已折入本世道果）</p>
                </div>
              </div>

              <div className="sheet-actions rebirth-mirror-actions">
                <button type="button" className="ink-action rebirth-stay-btn" onClick={closeSheet}>
                  继续本世 · 问鼎化神立宗
                </button>
                <button type="button" className="ink-primary glow-gold-ready rebirth-go-btn" onClick={() => openSheet('prestige:confirm')}>
                  先兵解 · 启二周目天道试炼
                </button>
              </div>
            </div>
          </InkSheet>
        );
      })()}
      {sheet === 'prestige:rules' && <InkSheet id="prestige:rules" title="轮回结算">
        <p>跨世保留历世道果、全历史器谱与淬锋、因果秘境首破、试炼勋章、奇观蓝图及行囊精选四宝。</p>
        <p>当世境界、洞府、天骄本世战绩与常规资源重铸。重生后择一道先天命格再启长生。</p>
        {available && <dl className="sheet-metrics">
          <div><dt>境界</dt><dd>{prestige.realmScore}</dd></div><div><dt>塔层</dt><dd>{Math.round(prestige.towerScore)}</dd></div>
          <div><dt>本世图鉴</dt><dd>{prestige.codexScore}</dd></div><div><dt>灵脉</dt><dd>{prestige.veinScore}</dd></div>
          <div><dt>淬铭</dt><dd>{prestige.inscriptionScore}</dd></div><div><dt>金丹增幅</dt><dd>×{prestige.coreMult.toFixed(1)}</dd></div>
          <div><dt>本世劫数</dt><dd>{CALAMITY_LABELS[state.calamityLevel]} · 道果 ×{prestige.calamityMult.toFixed(2)}</dd></div>
        </dl>}
      </InkSheet>}
      {sheet === 'prestige:sect-legacy' && <SectLegacySheet id={sheet} />}
      {sheet === 'prestige:inherit' && <InkSheet id="prestige:inherit" title="轮回行囊" eyebrow="四分区精选随世" wide>
        <div className="bag-quota-bar num-tabular">
          <span className={state.inheritedRelicIds.length ? 'is-filled' : ''}>法宝 {state.inheritedRelicIds.length}/{limits.relics}</span>
          <span className={state.inheritedStarCores.length ? 'is-filled' : ''}>星核 {state.inheritedStarCores.length}/{limits.cores}</span>
          <span className={state.inheritedSpiritFire ? 'is-filled' : ''}>火种 {Number(!!state.inheritedSpiritFire)}/{limits.fire}</span>
          <span className={state.inheritedCurios.length ? 'is-filled' : ''}>奇珍 {state.inheritedCurios.length}/{limits.curios}</span>
        </div>

        <section className="bag-section">
          <div className="bag-section-head">
            <h3>护道法宝</h3>
            <span className="ink-tag ink-tag-gold num-tabular">{state.inheritedRelicIds.length}/{limits.relics}</span>
          </div>
          <p className="bag-section-note">入世化作虚影，随境界四重解封；保留器灵与天劫铭文。</p>
          {state.ownedRelics.filter((id) => canInheritRelic(state, id)).length === 0 ? (
            <p className="bag-empty">本世尚无可护道法宝。</p>
          ) : (
            <div className="tile-grid">
              {state.ownedRelics.filter((id) => canInheritRelic(state, id)).map((id) => {
                const relic = RELIC_MAP[id];
                const selected = state.inheritedRelicIds.includes(id);
                return <ItemTile key={id} name={relic.name} glyph={relicGlyph(relic)} rank={relic.rarity}
                  aria-pressed={selected} badge={selected ? '已带' : undefined}
                  disabled={!selected && state.inheritedRelicIds.length >= limits.relics}
                  onClick={() => state.toggleInheritedRelic(id)} />;
              })}
            </div>
          )}
        </section>

        <section className="bag-section">
          <div className="bag-section-head">
            <h3>转世星核</h3>
            <span className="ink-tag ink-tag-violet num-tabular">{state.inheritedStarCores.length}/{limits.cores}</span>
          </div>
          <p className="bag-section-note">随行入世，新一世开启问道星盘后即可镶嵌。</p>
          {state.ownedStarCores.length === 0 ? <p className="bag-empty">尚无星核。</p> : <div className="tile-grid">
            {state.ownedStarCores.map((id) => {
              const selected = state.inheritedStarCores.includes(id);
              return <ItemTile key={id} name={STAR_CORE_MAP[id].name} glyph={{ kind: 'cosmos', tone: 'violet' }}
                aria-pressed={selected} badge={selected ? '已带' : undefined}
                disabled={!selected && state.inheritedStarCores.length >= limits.cores}
                onClick={() => state.toggleInheritedStarCore(id)} />;
            })}
          </div>}
        </section>

        <section className="bag-section">
          <div className="bag-section-head">
            <h3>本命火种</h3>
            <span className="ink-tag ink-tag-gold num-tabular">{Number(!!state.inheritedSpiritFire)}/{limits.fire}</span>
          </div>
          <p className="bag-section-note">留一缕异火种，转世入金丹丹房后引火重燃。</p>
          {state.spiritFires.length === 0 ? <p className="bag-empty">尚无异火。</p> : <div className="tile-grid">
            {state.spiritFires.map((id) => {
              const selected = state.inheritedSpiritFire === id;
              return <ItemTile key={id} name={SPIRIT_FIRES[id].name} short={SPIRIT_FIRES[id].short} glyph={{ kind: 'charm', tone: 'gold' }}
                aria-pressed={selected} badge={selected ? '已带' : undefined}
                onClick={() => state.chooseInheritedSpiritFire(selected ? null : id)} />;
            })}
          </div>}
        </section>

        <section className="bag-section">
          <div className="bag-section-head">
            <h3>随身奇珍</h3>
            <span className="ink-tag ink-tag-jade num-tabular">{state.inheritedCurios.length}/{limits.curios}</span>
          </div>
          <p className="bag-section-note">随身珍藏，新一世博古架即时陈列。</p>
          {state.ownedCurios.length === 0 ? <p className="bag-empty">尚无奇珍。</p> : <div className="tile-grid">
            {state.ownedCurios.map((id) => {
              const selected = state.inheritedCurios.includes(id);
              return <ItemTile key={id} name={CURIO_MAP[id].name} glyph={{ kind: 'charm', tone: 'jade' }}
                aria-pressed={selected} badge={selected ? '已带' : undefined}
                disabled={!selected && state.inheritedCurios.length >= limits.curios}
                onClick={() => state.toggleInheritedCurio(id)} />;
            })}
          </div>}
        </section>

        {available && <div className="sheet-actions">
          <button className="ink-primary" onClick={() => openSheet('prestige:confirm')}>前往{rebirthLabel}结算</button>
        </div>}
      </InkSheet>}
      {sheet === 'prestige:trials' && <InkSheet id="prestige:trials" title="天道试炼">
        {currentTrial && progress && <div className="sheet-inscription">
          <strong>本世 · {currentTrial.name}</strong><p>{currentTrial.ruleText}</p>
          <p>{currentTrial.goalText} · {'tower' in currentTrial.target ? `${progress.progress} / ${progress.target} 层` : REALMS[state.realmIndex].name}</p>
          {state.trials.completed.includes(currentTrial.id) && <p>永久奖励已生效</p>}
        </div>}
        <fieldset className="trial-choices" disabled={!available}>
          <legend>下一世规则</legend>
          <label className="trial-choice"><input type="radio" name="practice-trial" checked={selectedTrial === null} onChange={() => setSelectedTrial(null)} />常规轮回</label>
          {PRACTICE_TRIALS.map((trial) => <label className="trial-choice" key={trial.id}>
            <input type="radio" name="practice-trial" checked={selectedTrial === trial.id} onChange={() => setSelectedTrial(trial.id)} />
            <span><strong>{trial.name}</strong><span>{trial.ruleText}</span><span>{trial.goalText} · {trial.rewardText}</span>
              {state.trials.completed.includes(trial.id) && <span>✓ 已刻入历世道果碑</span>}</span>
          </label>)}
        </fieldset>
        {calamityDial}
        {available && <button className="ink-action" onClick={() => openSheet('prestige:confirm')}>回到轮回结算</button>}
      </InkSheet>}
      {chronicle && (
        <InkSheet id="prestige:chronicle" title="历世长卷" eyebrow="道果编年">
          <p className="chronicle-summary num-tabular">
            <strong>长生总纪</strong>
            <span>轮回 {chronicle.reincarnations} 世</span>
            <span>飞升 {chronicle.ascensions} 次</span>
            <span>最高 {chronicle.peakTower} 层</span>
            <span>觉醒 {chronicle.awakenings} 种极境</span>
          </p>
          {state.carriedProofId && <p>本世承证 · {DAO_LADDER[state.carriedProofId].name}。{PROOF_PRIVILEGES[state.carriedProofId]}</p>}
          {state.reincarnationChronicle.length === 0 ? <p>此卷尚空，待兵解或飞升后落下第一笔。</p> : (
            <ol className="sheet-list">
              {[...state.reincarnationChronicle].reverse().map((entry) => (
                <li key={entry.lifeNumber} className="v9-depth-card">
                  <div className="v9-depth-head">
                    <strong>第 {entry.lifeNumber} 世 · {LIFE_DOCTRINES[entry.doctrine]}</strong>
                    <span className="ink-tag ink-tag-gold" title="世评谥号">{lifeEpithet(entry)}</span>
                  </div>
                  <p>{entry.ending === 'ascension' ? '九霄飞升' : '兵解轮回'} · {entry.destinyId ? DESTINY_MAP[entry.destinyId].name : '无先天命格'}</p>
                  <dl className="sheet-metrics">
                    <div><dt>最高境界</dt><dd>{REALMS[entry.peakRealmIndex].name}</dd></div>
                    <div><dt>塔中战绩</dt><dd>第 {entry.peakTowerWave} 层</dd></div>
                    <div><dt>已破因果</dt><dd>{entry.clearedKarmaCount} 座</dd></div>
                  </dl>
                  {entry.proofName && entry.proofName !== entry.carriedProofName &&
                    <p className="ink-tag ink-tag-gold">本世真证 · {entry.proofName}</p>}
                  {entry.carriedProofName && <p className="ink-tag ink-tag-jade">传入新世 · {entry.carriedProofName}</p>}
                  {entry.natalWeaponId && <p>本命 · {RELIC_MAP[entry.natalWeaponId].name} · {NATAL_FORGE_TIERS[entry.natalForgeTier].name}</p>}
                  {entry.awakenedSingularities.length > 0 && <p>觉醒 · {entry.awakenedSingularities.map((id) => SINGULARITIES[id].name.split(' · ')[0]).join('、')}</p>}
                  <time className="v9-depth-note" dateTime={new Date(entry.timestamp).toISOString()}>
                    {new Date(entry.timestamp).toLocaleDateString('zh-CN')}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </InkSheet>
      )}
      {sheet === 'prestige:upgrades' && <InkSheet id="prestige:upgrades" title="历世道果树" eyebrow={`可用 ${state.daoFruits} 枚`}>
        <div className="tile-grid">
          {DAO_UPGRADES.map((item) => {
            const lv = state.daoUpgrades[item.id] ?? 0;
            return <ItemTile key={item.id} name={item.name} glyph={{ kind: 'book', tone: lv ? 'gold' : 'jade' }}
              badge={`${lv}/${item.maxLevel}`} marked={lv < item.maxLevel && state.daoFruits >= daoUpgradeCost(item, lv) ? 'ready' : undefined}
              onClick={() => openSheet(`prestige:upgrade:${item.id}`)} />;
          })}
        </div>
      </InkSheet>}
      {sheet && upgrade && <InkSheet id={sheet} title={upgrade.name} eyebrow={`已悟 ${level}/${upgrade.maxLevel} 阶`}>
        <SheetItem glyph={{ kind: 'book', tone: 'gold' }}><p><TermText text={upgrade.description} /></p></SheetItem>
        <div className="sheet-actions">
          <button className="ink-primary" disabled={level >= upgrade.maxLevel || state.daoFruits < cost}
            onClick={() => state.buyDaoUpgrade(upgrade.id)}>{level >= upgrade.maxLevel ? '已圆满' : `参悟 · ${cost} 道果`}</button>
          <button className="ink-action" onClick={() => openSheet('prestige:upgrades')}>道果树</button>
        </div>
      </InkSheet>}
      {sheet === 'prestige:confirm' && <InkSheet id="prestige:confirm" title={'确认' + rebirthLabel} eyebrow={immortal ? '太初重入凡尘' : '兵解轮回'}>
        <div className="epoch-record">
          <strong>{REALMS[state.realmIndex].name} · 当世通塔 {state.bestTowerWave} 层 · 道果 {state.daoFruits} → {state.daoFruits + prestige.fruits}</strong>
          <p>留存 · 历世塔峰、仙录 {state.discoveredCodex.length} 项、器谱与淬锋、道果树、试炼勋章。</p>
          <p>重修 · 境界、灵石、星印与洞府重新起步。未携法宝需重新寻回。</p>
          <p>随身 · {carried.join('、') || '行囊为空，可先整点再入世'}{bag.inheritedRelicIds.length > 0 && ' · 虚影随境界解封'}</p>
          <p>第 {state.reincarnationCount + 2} 世 · 择一先天命格，花道果修前世道忆。</p>
        </div>
        <p>下一世规则 · <strong>{selectedTrial ? PRACTICE_TRIAL_MAP[selectedTrial].name : '常规轮回'}</strong></p>
        {calamityDial}
        {renderDoctrinePicker('下一世道途', state.nextLifeDoctrine, state.selectLifeDoctrine, !available)}
        {proofs.length > 0 && <section className="doctrine-picker" aria-label="带证开新世">
          <strong>带证开新世</strong>
          <div className="doctrine-pills">
            {proofs.map((id) => <button key={id} type="button" className="ink-action" disabled={!available}
              aria-pressed={state.nextProofId === id} onClick={() => state.selectDaoProof(state.nextProofId === id ? null : id)}>
              {DAO_LADDER[id].name} · {daoProofName(state, id)}
            </button>)}
          </div>
          <p className="doctrine-summary">{state.nextProofId ? PROOF_PRIVILEGES[state.nextProofId] : '可钦点一枚本世真证。'}</p>
        </section>}
        <div className="sheet-actions">
          <button className="ink-action" onClick={() => openSheet('prestige:inherit')}>整点行囊</button>
          <button className="ink-action" onClick={() => openSheet('prestige:trials')}>选择试炼</button>
          <button className="ink-primary" disabled={!available} onClick={() => {
            const rebirth = immortal ? state.beginMortalEpoch : state.performReincarnation;
            if (rebirth(selectedTrial, calamity)) closeSheet();
          }}>确认{rebirthLabel}</button>
        </div>
      </InkSheet>}
    </SceneFrame>
  );
}
