import { useState } from 'react';
import { Crown, Gem, Orbit, RotateCcw, Sparkles } from 'lucide-react';
import { daoUpgradeCost, DAO_UPGRADES, DAO_UPGRADE_MAP, DESTINIES, DESTINY_MAP } from '../../data/destinies';
import { SPIRIT_FIRES } from '../../data/alchemyDepth';
import { CURIO_MAP } from '../../data/curios';
import type { KarmaRealmId } from '../../data/karmaRealms';
import { STAR_CORE_MAP } from '../../data/starCores';
import { PRACTICE_TRIALS, PRACTICE_TRIAL_MAP } from '../../data/trials';
import { IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX, REALMS } from '../../data/realms';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { calamityModifiers, karmaRealmsView, maxSelectableCalamity } from '../../engine/karmaEngine';
import { canInheritRelic, canReincarnate, canReturnToMortalRealm, DESTINY_DESIGNATION_COST, DESTINY_REROLL_COST, prestigeBreakdown,
  reincarnationBagLimits } from '../../engine/prestigeEngine';
import { activePracticeTrial, practiceTrialProgress } from '../../engine/trialEngine';
import { useGameStore } from '../../store/useGameStore';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { archetypeTones, InkGlyph, relicGlyph } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';
import { AscensionScene } from './AscensionScene';
import { KarmaDuel } from './CultivationDuel';
import { DaoPressureBadge } from '../combat/DuelStage';

export function PrestigePanel() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet } = useSceneUi();
  const [selectedTrial, setSelectedTrial] = useState<string | null>(null);
  const [nextCalamity, setNextCalamity] = useState(state.calamityLevel);
  const [duelId, setDuelId] = useState<KarmaRealmId | null>(null);
  const [showAscension, setShowAscension] = useState(state.realmIndex >= MAHAYANA_REALM_INDEX);
  const currentTrial = activePracticeTrial(state);
  const progress = practiceTrialProgress(state);
  const limits = reincarnationBagLimits(state);
  const available = canReincarnate(state) || canReturnToMortalRealm(state);
  const prestige = prestigeBreakdown(state);
  const pending = state.pendingDestinyChoices.length > 0;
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
  const calamitySelect = (
    <label className="trial-choice calamity-picker">
      <span>下一世劫数</span>
      <select value={calamity} onChange={(event) => setNextCalamity(Number(event.target.value))} disabled={!available}>
        {Array.from({ length: maxCalamity + 1 }, (_, level) => <option key={level} value={level}>{level === 0 ? '无劫' : level + ' 重'}</option>)}
      </select>
      <span>敌方气血 ×{nextModifiers.enemyHp.toFixed(2)} · 攻击 ×{nextModifiers.enemyAttack.toFixed(2)} · 道果 ×{nextModifiers.daoFruits.toFixed(2)}</span>
    </label>
  );

  if (duelId) return <KarmaDuel id={duelId} onExit={() => { setDuelId(null); openSheet('prestige:karma'); }} />;

  if (!pending && unlockedAscension && guide?.anchor !== 'prestige-rebirth' && (showAscension || sheet?.startsWith('prestige:ascension:'))) {
    return <AscensionScene onReturn={() => { closeSheet(); setShowAscension(false); }}
      onRebirth={() => { setShowAscension(false); openSheet('prestige:confirm'); }} />;
  }

  return (
    <SceneFrame variant="prestige" title={pending ? '择先天命格' : '轮回台'} status={<span className="ink-tag ink-tag-violet">
      {pending ? `第 ${state.reincarnationCount + 1} 世` : `道果 ${state.daoFruits}`}
    </span>} tools={pending ? <>
      <button className="ink-action" disabled={state.daoFruits < DESTINY_REROLL_COST} onClick={state.rerollDestinyChoices}>重推天机 · {DESTINY_REROLL_COST} 道果</button>
      <button className="ink-action" disabled={state.daoFruits < DESTINY_DESIGNATION_COST} onClick={() => openSheet('prestige:designate')}>钦定命格 · {DESTINY_DESIGNATION_COST} 道果</button>
    </> : <>
      <button className="ink-action" onClick={() => openSheet('prestige:inherit')}><Gem size={15} aria-hidden="true" />轮回行囊</button>
      <button className="ink-action" onClick={() => openSheet('prestige:trials')}><Sparkles size={15} aria-hidden="true" />试炼</button>
      <button className="ink-action" onClick={() => openSheet('prestige:upgrades')}><Crown size={15} aria-hidden="true" />道果树</button>
      <button className="ink-action" onClick={() => openSheet('prestige:karma')}>因果秘境</button>
      <button className="ink-primary" data-guide="prestige-rebirth" disabled={!available}
        onClick={() => openSheet('prestige:confirm')}><RotateCcw size={15} aria-hidden="true" />{rebirthLabel}</button>
      {unlockedAscension && <button className="ink-action" onClick={() => setShowAscension(true)}><Orbit size={15} aria-hidden="true" />{immortal ? '太初仙门' : '飞升'}</button>}
    </>}>
      {pending ? <div className="destiny-podium" data-guide="destiny-choice">
        {state.pendingDestinyChoices.map((id) => {
          const option = DESTINY_MAP[id];
          return <ItemTile key={id} name={option.name} glyph={{ kind: 'charm', tone: archetypeTones[option.archetype] }}
            onClick={() => openSheet(`prestige:destiny:${option.id}`)} />;
        })}
      </div> : <div className="relic-altar reincarnation-altar">
        <svg className="altar-orbit" viewBox="0 0 320 240" aria-hidden="true">
          <ellipse cx="160" cy="142" rx="146" ry="53" fill="#8e6ea8" fillOpacity=".13" stroke="#c2a0d0" strokeOpacity=".3" strokeDasharray="2 6" />
          <ellipse cx="160" cy="132" rx="119" ry="38" fill="none" stroke="#b79cc6" strokeOpacity=".28" />
          <path d="M34 139q-13-30 110-33t143 35M66 169q121 27 204-15" fill="none" stroke="#c4a3d4" strokeOpacity=".24" />
        </svg>
        <button className="altar-relic" onClick={() => openSheet(currentDestiny ? `prestige:destiny:${currentDestiny.id}` : 'prestige:rules')}
          aria-label={currentDestiny?.name ?? '轮回结算规则'}>
          <InkGlyph kind="charm" tone={currentDestiny ? archetypeTones[currentDestiny.archetype] : 'violet'} />
          <strong>{currentDestiny?.name ?? '轮回玉佩'}</strong>
          <span className="ink-tag ink-tag-violet">{available ? `道果 +${prestige.fruits}` : immortal ? '太初纪元' : '元婴可兵解'}</span>
        </button>
        {currentDestiny && <button className="altar-info ink-action" onClick={() => openSheet('prestige:rules')}>结算</button>}
      </div>}
      {sheet && destiny && <InkSheet id={sheet} title={destiny.name} eyebrow={ARCHETYPE_LABEL[destiny.archetype]}>
        <SheetItem glyph={{ kind: 'charm', tone: archetypeTones[destiny.archetype] }}><p><TermText text={destiny.description} /></p></SheetItem>
        {state.pendingDestinyChoices.includes(destiny.id) && <div className="sheet-actions">
          <button className="ink-primary" onClick={() => { closeSheet(); state.chooseDestiny(destiny.id); }}>择此命格</button>
        </div>}
      </InkSheet>}
      {sheet === 'prestige:designate' && pending && <InkSheet id="prestige:designate" title="钦定命格" eyebrow={`可用 ${state.daoFruits} 道果`}>
        <ul className="sheet-list">
          {DESTINIES.map((option) => <li key={option.id}>
            <strong>{option.name}</strong><TermText text={option.description} />
            <button className="ink-action" disabled={state.daoFruits < DESTINY_DESIGNATION_COST}
              onClick={() => { if (state.designateDestiny(option.id)) closeSheet(); }}>钦定{option.name} · {DESTINY_DESIGNATION_COST} 道果</button>
          </li>)}
        </ul>
      </InkSheet>}
      {sheet === 'prestige:karma' && <InkSheet id="prestige:karma" title="五座因果秘境" eyebrow={`已破 ${state.clearedKarmaRealms.length} / 5`}>
        {karmaRealmsView(state).map((realm) => <section key={realm.id} className="sheet-inscription">
          <h3>{realm.name}</h3>
          <p>{realm.meetsCondition ? '因果已应' : '因果未应'} · {realm.condition}</p>
          <p>{realm.opponent.name} · <DaoPressureBadge pressure={realm.pressure} /></p>
          <p>{realm.cleared ? '已获' : '首破'} · {realm.reward}</p>
          <button className="ink-action" disabled={!realm.canEnter} onClick={() => { closeSheet(); setDuelId(realm.id); }}>
            {realm.cleared ? '再会' : '挑战'}{realm.opponent.name}
          </button>
        </section>)}
      </InkSheet>}
      {sheet === 'prestige:rules' && <InkSheet id="prestige:rules" title="轮回结算">
        <p>跨世保留仙录、道果、试炼奖励、仙途记录，以及选中法宝的器灵和天劫词条。</p>
        <p>当世境界、洞府与普通资源重修。重生后从三道先天命格择一。</p>
        {available && <dl className="sheet-metrics">
          <div><dt>境界</dt><dd>{prestige.realmScore}</dd></div><div><dt>塔层</dt><dd>{Math.round(prestige.towerScore)}</dd></div>
          <div><dt>本世图鉴</dt><dd>{prestige.codexScore}</dd></div><div><dt>灵脉</dt><dd>{prestige.veinScore}</dd></div>
          <div><dt>淬铭</dt><dd>{prestige.inscriptionScore}</dd></div><div><dt>金丹增幅</dt><dd>×{prestige.coreMult.toFixed(1)}</dd></div>
          <div><dt>本世劫数</dt><dd>{state.calamityLevel} 重 · 道果 ×{prestige.calamityMult.toFixed(2)}</dd></div>
        </dl>}
      </InkSheet>}
      {sheet === 'prestige:inherit' && <InkSheet id="prestige:inherit" title="轮回行囊">
        <h3>护道法宝 · {state.inheritedRelicIds.length}/{limits.relics}</h3>
        <div className="tile-grid">
          {state.ownedRelics.filter((id) => canInheritRelic(state, id)).map((id) => {
            const relic = RELIC_MAP[id];
            const selected = state.inheritedRelicIds.includes(id);
            return <ItemTile key={id} name={relic.name} glyph={relicGlyph(relic)} rank={relic.rarity}
              aria-pressed={selected} badge={selected ? '✓' : undefined} disabled={!selected && state.inheritedRelicIds.length >= limits.relics}
              onClick={() => state.toggleInheritedRelic(id)} />;
          })}
        </div>
        <p>法宝带着器灵和天劫铭文入世，随新一世境界解封。</p>
        <h3>转世星核 · {state.inheritedStarCores.length}/{limits.cores}</h3>
        {state.ownedStarCores.length === 0 ? <p>尚无星核。</p> : <div className="tile-grid">
          {state.ownedStarCores.map((id) => {
            const selected = state.inheritedStarCores.includes(id);
            return <ItemTile key={id} name={STAR_CORE_MAP[id].name} glyph={{ kind: 'cosmos', tone: 'violet' }}
              aria-pressed={selected} badge={selected ? '✓' : undefined} disabled={!selected && state.inheritedStarCores.length >= limits.cores}
              onClick={() => state.toggleInheritedStarCore(id)} />;
          })}
        </div>}
        <h3>本命火种 · {Number(!!state.inheritedSpiritFire)}/{limits.fire}</h3>
        {state.spiritFires.length === 0 ? <p>尚无异火。</p> : <div className="tile-grid">
          {state.spiritFires.map((id) => {
            const selected = state.inheritedSpiritFire === id;
            return <ItemTile key={id} name={SPIRIT_FIRES[id].name} short={SPIRIT_FIRES[id].short} glyph={{ kind: 'charm', tone: 'gold' }}
              aria-pressed={selected} badge={selected ? '✓' : undefined} onClick={() => state.chooseInheritedSpiritFire(selected ? null : id)} />;
          })}
        </div>}
        <p>转世后到金丹丹房引火重燃。</p>
        <h3>随身奇珍 · {state.inheritedCurios.length}/{limits.curios}</h3>
        {state.ownedCurios.length === 0 ? <p>尚无奇珍。</p> : <div className="tile-grid">
          {state.ownedCurios.map((id) => {
            const selected = state.inheritedCurios.includes(id);
            return <ItemTile key={id} name={CURIO_MAP[id].name} glyph={{ kind: 'charm', tone: 'jade' }}
              aria-pressed={selected} badge={selected ? '✓' : undefined} disabled={!selected && state.inheritedCurios.length >= limits.curios}
              onClick={() => state.toggleInheritedCurio(id)} />;
          })}
        </div>}
        {available && <button className="ink-action" onClick={() => openSheet('prestige:confirm')}>回到轮回结算</button>}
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
        {calamitySelect}
        {available && <button className="ink-action" onClick={() => openSheet('prestige:confirm')}>回到轮回结算</button>}
      </InkSheet>}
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
      {sheet === 'prestige:confirm' && <InkSheet id="prestige:confirm" title={'确认' + rebirthLabel} eyebrow="轮回">
        <p>散去本世修为，结算 {prestige.fruits} 枚道果后，择一道先天命格。</p>
        <p>行囊 · 法宝 {state.inheritedRelicIds.length} · 星核 {state.inheritedStarCores.length} · 火种 {Number(!!state.inheritedSpiritFire)} · 奇珍 {state.inheritedCurios.length}</p>
        <p>下一世 · {selectedTrial ? PRACTICE_TRIAL_MAP[selectedTrial].name : '常规轮回'}</p>
        {calamitySelect}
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
