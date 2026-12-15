import { Crown, Gem, Mountain, RotateCcw, Zap } from 'lucide-react';
import { IMMORTAL_RANKS, immortalRankName, rankGateWave } from '../../data/heartDemon';
import { IMMORTAL_TALENTS, IMMORTAL_TALENT_MAP, immortalTalentRank } from '../../data/ascension';
import { IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX } from '../../data/realms';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { ABYSS_START } from '../../data/abyss';
import { CORE_RETENTION, keepsAscendedSect, UPPER_START_STONES, ascensionReward, canStartAscension, immortalTalentCost, inheritanceLabel,
  validEpochInheritance } from '../../engine/ascensionEngine';
import { breakthroughGates } from '../../engine/tribulationEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { EpochInheritance } from '../../types/longLife';
import { formatNumber } from '../../utils/format';
import { GateProgress } from '../layout/GoalCompass';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { InkGlyph, relicGlyph } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';

const heaven = { kind: 'heavenGate', tone: 'frost' } as const;
const cosmos = { kind: 'cosmos', tone: 'violet' } as const;
const talentGlyph = { kind: 'sigil', tone: 'gold' } as const;
const START = 'prestige:ascension:start';
const HERITAGE = 'prestige:ascension:inherit';
const TALENTS = 'prestige:ascension:talents';
const RANKS = 'prestige:ascension:ranks';

export function AscensionScene({ onReturn, onRebirth }: { onReturn: () => void; onRebirth: () => void }) {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet } = useSceneUi();
  const ascended = state.ascensionCount > 0;
  const immortal = state.realmIndex === IMMORTAL_REALM_INDEX;
  const ready = canStartAscension(state);
  const nextRank = IMMORTAL_RANKS[state.immortalRank];
  const mayAscend = state.realmIndex === MAHAYANA_REALM_INDEX;
  const choice = validEpochInheritance(state, state.epochInheritance);
  const core = choice?.kind === 'core' && state.pocketCores.find(c => c.id === choice.id);
  const picked = inheritanceLabel(state, choice);
  const chosenTalent = sheet?.startsWith('prestige:ascension:talent:')
    ? IMMORTAL_TALENT_MAP[sheet.slice('prestige:ascension:talent:'.length)] : undefined;
  const rank = chosenTalent ? immortalTalentRank(state, chosenTalent.id) : 0;
  const price = chosenTalent ? immortalTalentCost(chosenTalent, rank) : 0;

  function choose(next: EpochInheritance) {
    state.chooseEpochInheritance(choice?.kind === next.kind && choice.id === next.id ? null : next);
  }

  return (
    <SceneFrame variant="ascension" title={immortal ? '太初仙门' : '飞升上界'} status={
      <span className="ink-tag ink-tag-violet">{ascended ? `第 ${formatNumber(state.ascensionCount)} 纪元` : '大乘圆满'}</span>
    } tools={<>
      <button className="ink-action" onClick={onReturn}><RotateCcw size={15} aria-hidden="true" />轮回台</button>
      {(mayAscend || immortal) && <button className="ink-action" onClick={() => openSheet(HERITAGE)}><Gem size={15} aria-hidden="true" />传承</button>}
      {ascended && <button className="ink-action" onClick={() => openSheet(TALENTS)}><Crown size={15} aria-hidden="true" />仙源天赋</button>}
      {immortal && nextRank && state.abyssBestWave >= rankGateWave(state.immortalRank + 1) &&
        <button className="ink-primary" onClick={() => openSheet('shell:rank-duel')}>叩仙阶</button>}
      {immortal && <button className="ink-action" onClick={onRebirth} title="整点轮回行囊、择历世劫数并重选先天命格"><Mountain size={15} aria-hidden="true" />重入凡尘</button>}
      {mayAscend && <button className="ink-primary" onClick={() => openSheet(START)}><Zap size={15} aria-hidden="true" />叩仙门</button>}
    </>}>
      <div className="relic-altar ascension-altar">
        <svg className="altar-orbit" viewBox="0 0 320 250" aria-hidden="true">
          <ellipse cx="160" cy="154" rx="138" ry="56" stroke="#ad9bd565" strokeDasharray="2 5" fill="#a185c319" />
          <path d="M19 164l41-40 22 14 33-48m186 74-41-40-22 14-33-48M53 193q107 42 214 0"
            fill="none" stroke="#adc7d390" strokeWidth=".9" />
        </svg>
        <button className="altar-relic" onClick={() => openSheet(immortal ? RANKS : mayAscend ? START : TALENTS)} aria-label={immortal ? '查看上界仙阶' : mayAscend ? '查看飞升仪式' : '查看上界天赋'}>
          <InkGlyph {...heaven} />
          <strong>{immortal ? immortalRankName(state.immortalRank) : mayAscend ? '九霄仙门' : '上界纪元'}</strong>
          <span className="ink-tag ink-tag-gold">{ascended ? `仙源 ${formatNumber(state.immortalSource)}` : ready ? '仙门待启' : '待蓄底蕴'}</span>
          {immortal && nextRank && <span className="ink-tag">{nextRank[0]} · 深渊 {rankGateWave(state.immortalRank + 1)} 层</span>}
        </button>
      </div>

      {sheet === RANKS && <InkSheet id={RANKS} title="上界五重仙阶" eyebrow={immortalRankName(state.immortalRank)}>
        <ul className="sheet-list" data-guide="ascend-ranks">
          {IMMORTAL_RANKS.map(([name, title, keeper], index) => (
            <li key={name}><strong>{name} · {title}</strong><span>
              {state.immortalRank > index ? '已受封' : state.immortalRank === index ? `深渊 ${rankGateWave(index + 1)} 层 · ${keeper}` : '云遮仙山'}
            </span></li>
          ))}
        </ul>
        <p>每一阶皆赐六维道果，法则与仙源随之增强。</p>
        {nextRank && state.abyssBestWave >= rankGateWave(state.immortalRank + 1) &&
          <button className="ink-primary" onClick={() => openSheet('shell:rank-duel')}>叩仙阶</button>}
      </InkSheet>}
      {sheet === START && <InkSheet id={START} title="飞升上界" eyebrow="九霄飞升仙劫">
        <SheetItem glyph={heaven}><p>九雷共三重。可用神识、法宝与已织法则护法。</p></SheetItem>
        <dl className="sheet-metrics">
          <div><dt>飞升仙源</dt><dd>至少 {formatNumber(ascensionReward(state))}</dd></div>
          <div><dt>纪元传承</dt><dd>{picked ?? '尚未选择'}</dd></div>
        </dl>
        {state.realmSubStage < 2 && <p>先回丹田冲关至圆满。</p>}
        {!ready && <ul className="sheet-list" aria-label="未达飞升门槛">
          {breakthroughGates(state).filter((gate) => gate.current < gate.required).map((gate) => <li key={gate.id}><GateProgress gate={gate} /></li>)}
        </ul>}
        <div className="epoch-record">
          <strong>当世通塔 {state.bestTowerWave} 层 · 已悟 {state.learnedLaws.length} 道法则</strong>
          <p>留存 · 仙录、法则、试炼勋章、星核、火种、奇珍{state.sect.name && keepsAscendedSect(state) && '、宗门'}。</p>
          <p>重开 · 阵盘、星印{state.sect.name && !keepsAscendedSect(state) && '、宗门'}与普通物资。未传承的洞天核与非初始法宝不随身。</p>
          {core && <p>一代雏形 · 聚灵 {formatNumber(core.qiPerSec)} → {formatNumber(core.qiPerSec * CORE_RETENTION)}/秒</p>}
          <p>太初真仙 · 携 {formatNumber(UPPER_START_STONES)} 灵石，以仙源悟天赋，挑战深渊第 {ABYSS_START} 层。</p>
        </div>
        <div className="sheet-actions">
          <button className="ink-action" onClick={() => openSheet(HERITAGE)}>选择纪元传承</button>
          <button className="ink-primary" data-guide="ascend-start" disabled={!ready}
            onClick={() => {
              if (!state.ascensionMirrorCleared) openSheet('shell:mirror-duel');
              else if (state.beginAscension()) closeSheet();
            }}><Zap size={16} aria-hidden="true" />{state.ascensionMirrorCleared ? '引九霄仙劫' : '先斩心魔'}</button>
        </div>
      </InkSheet>}
      {sheet === HERITAGE && <InkSheet id={HERITAGE} title="上界纪元传承" eyebrow={`${choice ? 1 : 0}/1 席`}>
        <p>择一件玄品以上淬铭法宝，或将一枚洞天核带作雏形。洞天雏形保留 {CORE_RETENTION * 100}% 产出。</p>
        <div className="tile-grid">
          {state.ownedRelics.filter((id) => validEpochInheritance(state, { kind: 'relic', id })).map((id) => {
            const item = RELIC_MAP[id];
            const selected = choice?.kind === 'relic' && choice.id === id;
            return <ItemTile key={id} name={item.name} glyph={relicGlyph(item)} rank={item.rarity} aria-pressed={selected}
              badge={selected ? '✓' : '淬铭'} onClick={() => choose({ kind: 'relic', id })} />;
          })}
          {state.pocketCores.map((core) => {
            const selected = choice?.kind === 'core' && choice.id === core.id;
            return <ItemTile key={`core-${core.id}`} name={`第 ${core.id} 槽洞天核，第 ${core.generation} 代`} short={`洞天 ${core.id}`}
              glyph={cosmos} rank="epic" aria-pressed={selected} badge={selected ? '✓' : `${core.generation}代`}
              onClick={() => choose({ kind: 'core', id: core.id })} />;
          })}
        </div>
        {mayAscend && <button className="ink-action justify-self-start" onClick={() => openSheet(START)}>返回仙门</button>}
      </InkSheet>}
      {sheet === TALENTS && <InkSheet id={TALENTS} title="仙源天赋" eyebrow={`仙源 ${formatNumber(state.immortalSource)}`}>
        <div className="tile-grid">
          {IMMORTAL_TALENTS.map((talent) => {
            const level = immortalTalentRank(state, talent.id);
            return <ItemTile key={talent.id} name={talent.name} glyph={talentGlyph} rank={level ? 'mythic' : 'epic'} badge={`${level}/${talent.maxRank}`}
              marked={level < talent.maxRank && state.immortalSource >= immortalTalentCost(talent, level) ? 'ready' : undefined}
              onClick={() => openSheet(`prestige:ascension:talent:${talent.id}`)} />;
          })}
        </div>
      </InkSheet>}
      {sheet && chosenTalent && <InkSheet id={sheet} title={chosenTalent.name} eyebrow={`第 ${rank}/${chosenTalent.maxRank} 阶`}>
        <SheetItem glyph={talentGlyph}><p><TermText text={chosenTalent.description} /></p></SheetItem>
        <div className="sheet-actions">
          <button className="ink-primary" data-guide={`immortal-talent-${chosenTalent.id}`}
            disabled={!ascended || rank >= chosenTalent.maxRank || price > state.immortalSource}
            onClick={() => {
              if (state.learnImmortalTalent(chosenTalent.id) && guide?.anchor === `immortal-talent-${chosenTalent.id}`) closeSheet();
            }}>{rank < chosenTalent.maxRank ? `铭刻 · ${price} 仙源` : '天赋圆满'}</button>
          <button className="ink-action" onClick={() => openSheet(TALENTS)}>回天赋图</button>
        </div>
      </InkSheet>}
    </SceneFrame>
  );
}
