import { TitleBadge } from '../visuals/Badges';
import { DAO_LADDER } from '../../data/daoLadder';
import { availableDaoProofs, daoProofName, PROOF_PRIVILEGES } from '../../engine/daoInheritanceEngine';
import { LIFE_DOCTRINES, SINGULARITIES } from '../../data/singularities';
import type { LifeDoctrine } from '../../types/game';
import { useState } from 'react';
import { CheckCircle2, CloudFog, Compass, Flame, Lock, Swords } from 'lucide-react';
import { daoUpgradeCost, DAO_UPGRADE_MAP, DESTINIES, DESTINY_MAP } from '../../data/destinies';
import { NATAL_FORGE_TIERS } from '../../data/gearDepth';
import { MAX_CALAMITY_LEVEL, type KarmaRealmId } from '../../data/karmaRealms';
import { PRACTICE_TRIALS, PRACTICE_TRIAL_MAP } from '../../data/trials';
import { IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX, REALMS } from '../../data/realms';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { calamityModifiers, karmaBreakPower, karmaRealmsView, maxSelectableCalamity } from '../../engine/karmaEngine';
import { canReincarnate, canReturnToMortalRealm, chronicleTotals, lifeEpithet, DESTINY_DESIGNATION_COST, prestigeBreakdown } from '../../engine/prestigeEngine';
import { sealPlan } from '../../engine/progressionEconomy/seals';
import { evaluateReincarnationGate } from '../../engine/reincarnationArtifactEngine';
import { RebirthGateCard } from '../artifacts/RebirthGateCard';
import { ferryTier } from '../../engine/prestige/ferry';
import { ferryCourse, type Shore } from '../../engine/prestige/course';
import { destinyAdvice } from '../../data/prestige/destiny';
import { activePracticeTrial, practiceTrialProgress } from '../../engine/trialEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { FerryRitual } from './prestige/FerryRitual';
import { RitualBag } from './prestige/FerryRitualBag';
import { FerryGuideTrigger, FerryStage } from './prestige/FerryStage';
import { FerryMirror, FerryRules, Orchard, OrchardNote, UnripeGate } from './prestige/FerryPapers';
import { DestinyStage } from './prestige/DestinyStage';
import { PrestigeSpotlight } from './prestige/PrestigeSpotlight';
import { InkSheet } from '../modals/InkSheet';
import { SectLegacySheet } from './SectLegacySheet';
import { archetypeTones } from '../visuals/InkGlyph';
import { SheetItem } from '../visuals/ItemTile';
import { AscensionScene } from './AscensionScene';
import { KarmaDuel } from './CultivationDuel';
import { DaoPressureBadge } from '../combat/DuelStage';

export { default as SkyRite } from './prestige/SkyRite';

const CALAMITY_LABELS = ['无劫', '一重', '二重', '三重', '四重', '五重', '六重', '七重', '八重', '九重'] as const;

function doctrineNote(doctrine: LifeDoctrine) {
  if (doctrine === 'free') return '不绑死单一流派，先试新命格，爬塔前随时自由切换 7 条大道附身。';
  if (doctrine === 'polymath') return '汇总前相加的增益额外 +45%；极境席位多 1 格（上限 5 格），装满 2 印起副印累计值再 +0.15 点。';
  const path = Object.values(SINGULARITIES).find(s => s.doctrine === doctrine);
  return (path?.systemName ?? '本门') + '深养省 20% 消耗，该道担任入塔主印时，主印增益另乘 1.15，提前越境门槛更低。';
}

export function PrestigePanel() {
  const state = useGameStore();
  const seals = state.grandTowerScale === 600 ? sealPlan(state) : null;
  const { sheet, guide, openSheet, closeSheet, navigateTo, returnToHub } = useSceneUi();
  const [shore, setShore] = useState<Shore>();
  const [leg, setLeg] = useState<'review' | 'destinations' | 'quick'>('review');
  const [coach, setCoach] = useState<'new' | 'open' | 'seen'>('new');
  const tier = ferryTier(state);
  const [selectedTrial, setSelectedTrial] = useState<string | null>(null);
  const [nextCalamity, setNextCalamity] = useState(state.calamityLevel);
  const [duelId, setDuelId] = useState<KarmaRealmId | null>(null);
  const currentTrial = activePracticeTrial(state);
  const progress = practiceTrialProgress(state);
  const available = canReincarnate(state) || canReturnToMortalRealm(state);
  const prestige = prestigeBreakdown(state);
  const pending = state.pendingDestinyChoices.length > 0;
  const proofs = availableDaoProofs(state);
  const destiny = sheet?.startsWith('prestige:destiny:') ? DESTINY_MAP[sheet.slice('prestige:destiny:'.length)] : undefined;
  const upgrade = sheet?.startsWith('prestige:upgrade:') ? DAO_UPGRADE_MAP[sheet.slice('prestige:upgrade:'.length)] : undefined;
  const level = upgrade ? state.daoUpgrades[upgrade.id] ?? 0 : 0;
  const cost = upgrade ? daoUpgradeCost(upgrade, level) : 0;
  const immortal = state.realmIndex === IMMORTAL_REALM_INDEX;
  const maxCalamity = maxSelectableCalamity(state);
  const calamity = Math.min(nextCalamity, maxCalamity);
  const nextModifiers = calamityModifiers(calamity);
  const rebirthLabel = immortal ? '重入凡尘' : '兵解重修';
  const course = ferryCourse(tier, state.ascensionCount > 0, pending, shore, sheet, guide?.anchor);
  const karmaRealms = tier > 1 || sheet?.startsWith('prestige:karma') ? karmaRealmsView(state) : [];
  const selectedKarma = sheet?.startsWith('prestige:karma:')
    ? karmaRealms.find((realm) => realm.id === sheet.slice('prestige:karma:'.length))
    : undefined;
  const breakPower = karmaBreakPower(state);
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
          <span>其他大道照常能修能附身</span>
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
        <p className="doctrine-summary">{doctrineNote(selected)}</p>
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
        <span className="is-gold">修至元婴，道果 <strong>×{Math.max(prestige.calamityMult, 1 + .10 * calamity).toFixed(2)}</strong></span>
        <span className="is-jade">掉宝 <strong>×{nextModifiers.treasure.toFixed(2)}</strong></span>
      </div>
    </section>
  );

  const choices = (
    <fieldset className="trial-choices" disabled={!available} aria-label="来世试炼">
      {sheet === 'prestige:trials' && <legend>来世试炼</legend>}
      <label className="trial-choice"><input type="radio" name="practice-trial" checked={selectedTrial === null} onChange={() => setSelectedTrial(null)} />常规轮回</label>
      {PRACTICE_TRIALS.map((trial) => <label className="trial-choice" key={trial.id}>
        <input type="radio" name="practice-trial" checked={selectedTrial === trial.id} onChange={() => setSelectedTrial(trial.id)} />
        <span><strong>{trial.name}</strong><span>{trial.ruleText}</span><span>{trial.goalText} · {trial.rewardText}</span>
          {state.trials.completed.includes(trial.id) && <span>已刻入历世道果碑</span>}</span>
      </label>)}
    </fieldset>
  );

  function embark(mode: typeof leg) {
    setShore('river');
    setLeg(mode);
    openSheet('prestige:confirm');
  }

  if (duelId) {
    return <KarmaDuel id={duelId} onExit={() => { setDuelId(null); openSheet('prestige:karma'); }} />;
  }

  if (course === 'sky') {
    return <AscensionScene onReturn={() => { closeSheet(); setShore('river'); }}
      onRebirth={() => embark('review')} />;
  }

  return (
    <SceneFrame variant="prestige" title={pending ? '择先天命格' : '轮回渡口'}
      onInfo={() => openSheet(pending ? 'prestige:reading' : 'prestige:rules')}
      status={pending ? <span className="ink-tag">第 {state.reincarnationCount + 1} 世</span>
        : <>{(immortal || state.realmIndex === MAHAYANA_REALM_INDEX) &&
            <TitleBadge title={immortal ? 'true_immortal' : 'tribulation'} />}
            <FerryGuideTrigger revisit={coach === 'seen'} open={() => setCoach('open')} /></>}>
      {pending
        ? <DestinyStage doctrine={renderDoctrinePicker('本世道途', state.lifeDoctrine, state.selectLifeDoctrine)} />
        : state.grandTowerScale === 600 && !immortal ? (
          <div
            data-local-scroll
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              flex: '1 1 0',
              minHeight: 0,
              overflowY: 'auto',
              width: '100%',
              paddingBottom: 18,
            }}
          >
            <div style={{ padding: '4px 12px 0', maxWidth: 880, margin: '0 auto', width: '100%', flexShrink: 0 }}>
              <RebirthGateCard
                variant="full"
                gateStatus={evaluateReincarnationGate(state)}
                onJump={(target) => {
                  if (target === 'world_boss') openSheet('shell:world-boss');
                  else if (target === 'hub') returnToHub();
                  else navigateTo(target);
                }}
                onTriggerRebirth={() => embark('review')}
                onOpenArtifactHall={() => openSheet('shell:artifacts')}
              />
              {seals && <details className="im-teaser-box">
                <summary>轮回前后 · {seals.missing ? '信物还需 ' + seals.missing + ' 枚' : '本世信物已齐'}</summary>
                {seals.missing > 0 && <p>换齐需 {seals.reserve} 魂晶，现差 {seals.shortfall} 晶。
                  {seals.before && seals.shortfall > 0 && '按最高扫荡收益需 ' + seals.before.raids + ' 次，补令约 ' + seals.before.minutes + ' 分钟。'}</p>}
                <p>魂晶、神器、护道人与首破纪录保留。信物与真身斩杀进度重置。</p>
                <p>本世已过 {state.bestTowerWave} 关。选定神器和命格后，旧域可在第 15、30、45 关重修小境，域王仍要亲自打。前世最后一域照常修行。</p>
              </details>}
            </div>
            <div style={{ minHeight: 360, flexShrink: 0 }}>
              <FerryStage state={state} tier={tier} available={available} fruits={prestige.fruits}
                readyRealm={karmaRealms.find(r => !r.cleared && r.canEnter)?.name}
                onSail={embark} onSky={() => setShore('sky')} />
            </div>
          </div>
        ) : (
          <FerryStage state={state} tier={tier} available={available} fruits={prestige.fruits}
            readyRealm={karmaRealms.find(r => !r.cleared && r.canEnter)?.name}
            onSail={embark} onSky={() => setShore('sky')} />
        )}
      {coach === 'open' && !pending && <PrestigeSpotlight onClose={() => setCoach('seen')} />}
      {!pending && <UnripeGate />}
      {sheet === 'prestige:reading' && <InkSheet id="prestige:reading" title="命格三选一">
        <p>点开看每个命格的开局加成再选。不满意可以花道果重抽三张，或者直接从全部命格里指定一张。</p>
        <p>主修道途和命格互不冲突，选完命格前随时能改；注意花在命格上的道果不会退回给道果树。</p>
      </InkSheet>}
      {sheet === 'prestige:karma' && <InkSheet id="prestige:karma" title="因果秘境殿"
        eyebrow={'已通关 ' + state.clearedKarmaRealms.length + ' 座 · 破压值 ' + breakPower.toFixed(1)} wide>
        <p>每次轮回、首通秘境、完成试炼或首次飞升，都会提高破压值，打守关老祖更轻松；每通 2 座还多开 1 格极境副印席位。</p>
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
                <span className="karma-plaque-elder">守关 · {realm.opponent.name}</span>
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
      </InkSheet>}
      {sheet && selectedKarma && (
        <InkSheet
          id={sheet}
          title={selectedKarma.name}
          eyebrow={`守关 · ${selectedKarma.opponent.name}`} onClose={() => openSheet('prestige:karma')}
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
        <SheetItem glyph={{ kind: 'charm', tone: archetypeTones[destiny.archetype] }}><div><strong>{destinyAdvice(destiny.id).line}</strong>
          <p>{destinyAdvice(destiny.id).effect}</p></div></SheetItem>
        <div className="doctrine-note-strip">
          <strong>本世道途 · {LIFE_DOCTRINES[state.lifeDoctrine]}</strong>
          <p>{doctrineNote(state.lifeDoctrine)}</p>
        </div>
        {state.pendingDestinyChoices.includes(destiny.id) && <div className="sheet-actions">
          <button className="ink-primary" onClick={() => { closeSheet(); state.chooseDestiny(destiny.id); }}>择此命格</button>
        </div>}
      </InkSheet>}
      {sheet === 'prestige:designate' && pending && <InkSheet id="prestige:designate" title="钦定先天命格" eyebrow={`另选一签须 ${DESTINY_DESIGNATION_COST} 枚道果 · 尚有 ${state.daoFruits} 枚`} wide>
        <p>已在三签中的，不耗道果。择定后，其余星签便散了。</p>
        <ul className="sheet-list destiny-designate-list">
          {DESTINIES.map((option) => (
            <li key={option.id} className="destiny-designate-row">
              <div className="destiny-designate-copy">
                <div className="destiny-designate-head">
                  <strong>{option.name}</strong>
                  <span className="ink-tag">{ARCHETYPE_LABEL[option.archetype]}</span>
                </div>
                <p>{destinyAdvice(option.id).line}</p>
                <p>{destinyAdvice(option.id).effect}</p>
              </div>
              {state.pendingDestinyChoices.includes(option.id)
                ? <button type="button" className="ink-action" data-ferry-free={option.id}
                  onClick={() => { state.chooseDestiny(option.id); closeSheet(); }}>择此签 · 不费道果</button>
                : <button type="button" className="ink-primary" data-ferry-designate={option.id}
                  disabled={state.daoFruits < DESTINY_DESIGNATION_COST}
                  onClick={() => { if (state.designateDestiny(option.id)) closeSheet(); }}>
                  钦定 · {DESTINY_DESIGNATION_COST}
                </button>}
            </li>
          ))}
        </ul>
      </InkSheet>}
      {sheet === 'prestige:preview' && <FerryMirror state={state} available={available} onSail={() => embark('destinations')} />}
      {sheet === 'prestige:rules' && <FerryRules state={state} tier={tier} available={available} />}
      {sheet === 'prestige:sect-legacy' && <SectLegacySheet id={sheet} />}
      {sheet === 'prestige:inherit' && <InkSheet id="prestige:inherit" title="轮回行囊" eyebrow="法宝、星核、异火与奇珍" wide>
        <div className="ferry-legacy-bag"><RitualBag /></div>
        {available && <div className="sheet-actions">
          <button type="button" className="ink-primary" onClick={() => embark('destinations')}>临行托付</button>
        </div>}
      </InkSheet>}
      {sheet === 'prestige:trials' && <InkSheet id="prestige:trials" title="天道试炼">
        {currentTrial && progress && <div className="sheet-inscription">
          <strong>本世 · {currentTrial.name}</strong><p>{currentTrial.ruleText}</p>
          <p>{currentTrial.goalText} · {'tower' in currentTrial.target ? `${progress.progress} / ${progress.target} 层` : REALMS[state.realmIndex].name}</p>
          {state.trials.completed.includes(currentTrial.id) && <p>永久奖励已生效</p>}
        </div>}
        {!available && <p>{state.realmIndex < 5 ? '修至元婴，便能替来世择一场试炼。' : '此劫过后，再择来世试炼。'}</p>}
        {choices}
        {tier > 1 && calamityDial}
        {available && <button type="button" className="ink-action" onClick={() => embark('destinations')}>回到临行前</button>}
      </InkSheet>}
      {chronicle && (
        <InkSheet id="prestige:chronicle" title="历世长卷" eyebrow="渡口往事">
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
                    <div><dt>最高境界</dt><dd>{entry.peakRealmIndex === MAHAYANA_REALM_INDEX ? '大乘' : REALMS[entry.peakRealmIndex].name}</dd></div>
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
      {sheet === 'prestige:upgrades' && <Orchard state={state} />}
      {sheet && upgrade && <InkSheet id={sheet} title={upgrade.name} eyebrow={`已悟 ${level}/${upgrade.maxLevel} 阶 · 尚有 ${state.daoFruits} 枚道果`} onClose={() => openSheet('prestige:upgrades')}>
        <SheetItem glyph={{ kind: 'book', tone: 'gold' }}><OrchardNote state={state} id={upgrade.id} /></SheetItem>
        <div className="sheet-actions">
          <button className="ink-primary" disabled={level >= upgrade.maxLevel || state.daoFruits < cost}
            onClick={() => state.buyDaoUpgrade(upgrade.id)}>{level >= upgrade.maxLevel ? '已圆满' : `参悟 · ${cost} 道果`}</button>
          <button className="ink-action" onClick={() => openSheet('prestige:upgrades')}>道果树</button>
        </div>
      </InkSheet>}
      {sheet === 'prestige:confirm' && !pending && <FerryRitual
        available={available} label={rebirthLabel} initial={leg === 'destinations' ? 'destinations' : 'review'}
        quick={leg === 'quick'} trialId={selectedTrial} calamity={calamity}>
        <details className="ferry-trial-choice">
          <summary>来世试炼 · {selectedTrial ? PRACTICE_TRIAL_MAP[selectedTrial].name : '常规轮回'}</summary>
          {choices}
        </details>
        {tier > 1 && calamityDial}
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
      </FerryRitual>}
    </SceneFrame>
  );
}
