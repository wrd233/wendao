import { useState } from 'react';
import { Crown, Gem, Orbit, RotateCcw, Sparkles } from 'lucide-react';
import { daoUpgradeCost, DAO_UPGRADES, DAO_UPGRADE_MAP, DESTINY_MAP } from '../../data/destinies';
import { PRACTICE_TRIALS, PRACTICE_TRIAL_MAP } from '../../data/trials';
import { IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX, REALMS } from '../../data/realms';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { canReincarnate, prestigeBreakdown } from '../../engine/prestigeEngine';
import { activePracticeTrial, inheritanceSlots, practiceTrialProgress } from '../../engine/trialEngine';
import { useGameStore } from '../../store/useGameStore';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { archetypeTones, InkGlyph, relicGlyph } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';
import { AscensionScene } from './AscensionScene';

export function PrestigePanel() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet } = useSceneUi();
  const [selectedTrial, setSelectedTrial] = useState<string | null>(null);
  const [showAscension, setShowAscension] = useState(state.realmIndex >= MAHAYANA_REALM_INDEX);
  const currentTrial = activePracticeTrial(state);
  const progress = practiceTrialProgress(state);
  const carryLimit = inheritanceSlots(state);
  const available = canReincarnate(state);
  const prestige = prestigeBreakdown(state);
  const pending = state.pendingDestinyChoices.length > 0;
  const currentDestiny = state.activeDestinyId ? DESTINY_MAP[state.activeDestinyId] : null;
  const destiny = sheet?.startsWith('prestige:destiny:') ? DESTINY_MAP[sheet.slice('prestige:destiny:'.length)] : undefined;
  const upgrade = sheet?.startsWith('prestige:upgrade:') ? DAO_UPGRADE_MAP[sheet.slice('prestige:upgrade:'.length)] : undefined;
  const level = upgrade ? state.daoUpgrades[upgrade.id] ?? 0 : 0;
  const cost = upgrade ? daoUpgradeCost(upgrade, level) : 0;
  const unlockedAscension = state.realmIndex >= MAHAYANA_REALM_INDEX || state.ascensionCount > 0;
  const immortal = state.realmIndex === IMMORTAL_REALM_INDEX;

  if (!pending && unlockedAscension && guide?.anchor !== 'prestige-rebirth' && (showAscension || sheet?.startsWith('prestige:ascension:'))) {
    return <AscensionScene onReturn={() => { closeSheet(); setShowAscension(false); }} />;
  }

  return (
    <SceneFrame variant="prestige" title={pending ? '择先天命格' : '轮回台'} status={<span className="ink-tag ink-tag-violet">
      {pending ? `第 ${state.reincarnationCount + 1} 世` : `道果 ${state.daoFruits}`}
    </span>} tools={!pending && <>
      <button className="ink-action" onClick={() => openSheet('prestige:inherit')}><Gem size={15} aria-hidden="true" />护道</button>
      <button className="ink-action" onClick={() => openSheet('prestige:trials')}><Sparkles size={15} aria-hidden="true" />试炼</button>
      <button className="ink-action" onClick={() => openSheet('prestige:upgrades')}><Crown size={15} aria-hidden="true" />道果树</button>
      {!immortal && <button className="ink-primary" data-guide="prestige-rebirth" disabled={!available}
        onClick={() => openSheet('prestige:confirm')}><RotateCcw size={15} aria-hidden="true" />兵解重修</button>}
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
      {sheet === 'prestige:rules' && <InkSheet id="prestige:rules" title="轮回结算">
        <p>跨世保留仙录、道果、试炼奖励、仙途记录，以及选中法宝的器灵和天劫词条。</p>
        <p>当世境界、洞府与普通资源重修。重生后从三道先天命格择一。</p>
        {available && <dl className="sheet-metrics">
          <div><dt>境界</dt><dd>{prestige.realmScore}</dd></div><div><dt>塔层</dt><dd>{Math.round(prestige.towerScore)}</dd></div>
          <div><dt>本世图鉴</dt><dd>{prestige.codexScore}</dd></div><div><dt>灵脉</dt><dd>{prestige.veinScore}</dd></div>
          <div><dt>淬铭</dt><dd>{prestige.inscriptionScore}</dd></div><div><dt>金丹乘区</dt><dd>×{prestige.coreMult.toFixed(1)}</dd></div>
        </dl>}
      </InkSheet>}
      {sheet === 'prestige:inherit' && <InkSheet id="prestige:inherit" title="护道传承" eyebrow={`${state.inheritedRelicIds.length}/${carryLimit} 席`}>
        <div className="tile-grid">
          {state.ownedRelics.map((id) => {
            const relic = RELIC_MAP[id];
            const selected = state.inheritedRelicIds.includes(id);
            return <ItemTile key={id} name={relic.name} glyph={relicGlyph(relic)} rank={relic.rarity}
              aria-pressed={selected} badge={selected ? '✓' : undefined} disabled={!selected && state.inheritedRelicIds.length >= carryLimit}
              onClick={() => state.toggleInheritedRelic(id)} />;
          })}
        </div>
        <p>选中的法宝连同器灵与天劫词条带到下一世。</p>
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
      {sheet === 'prestige:confirm' && <InkSheet id="prestige:confirm" title="确认兵解重修" eyebrow="轮回">
        <p>散去本世修为，结算 {prestige.fruits} 枚道果后，择一道先天命格。</p>
        <p>护道 · {state.inheritedRelicIds.map((id) => RELIC_MAP[id].name).join('、') || '未选法宝'}</p>
        <p>下一世 · {selectedTrial ? PRACTICE_TRIAL_MAP[selectedTrial].name : '常规轮回'}</p>
        <div className="sheet-actions">
          <button className="ink-action" onClick={closeSheet}>继续修行</button>
          <button className="ink-primary" disabled={!available} onClick={() => { closeSheet(); state.performReincarnation(selectedTrial); }}>确认兵解</button>
        </div>
      </InkSheet>}
    </SceneFrame>
  );
}
