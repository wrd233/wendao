import { DaoGate } from '../layout/SingularityEntry';
import { daoTier } from '../../engine/daoLadderEngine';
import { Gem, Orbit } from 'lucide-react';
import { LAWS, LAW_MAP, LAW_SCHOOLS, LAW_WITNESSES, type LawConfig } from '../../data/laws';
import { activeLaws, canLearnLaw, lawSlots, nextWeavableLaw } from '../../engine/lawEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { InkGlyph, type InkTone } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';

const SLOTS = [[21, 27], [79, 27], [21, 75], [79, 75]] as const;
const TONE: Record<LawConfig['school'], InkTone> = {
  sword: 'gold', poison: 'violet', formation: 'jade', time: 'frost', sect: 'bone', chaos: 'red',
};
const lawGlyph = (law: LawConfig) => ({ kind: 'sigil' as const, tone: TONE[law.school] });

export function LawsPanel() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet, navigateTo } = useSceneUi();
  const equipped = activeLaws(state);
  const capacity = lawSlots(state);
  const chosen = sheet?.startsWith('laws:seal:') ? LAW_MAP[sheet.slice('laws:seal:'.length)] : undefined;
  const chosenEquipped = !!chosen && equipped.includes(chosen);
  const learned = !!chosen && state.learnedLaws.includes(chosen.id);
  const free = equipped.length < capacity;
  const next = nextWeavableLaw(state);
  const isTrueLaw = (id: string) => state.daoEvidence.verifiedLaws?.includes(id);

  return (
    <SceneFrame variant="laws" title="天道法则星盘" status={<span className="ink-tag ink-tag-gold">
      <Gem size={14} aria-hidden="true" />道韵 {formatNumber(state.daoEssence)}
    </span>} tools={
      <button className="ink-action" onClick={() => openSheet('laws:income')}><Orbit size={15} aria-hidden="true" />道韵来处</button>
    }>
      <div className="law-stage">
        <div className="law-orbit" aria-label="法则承载槽">
          <svg className="law-orbit-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <ellipse cx="50" cy="51" rx="32" ry="23" />
            <ellipse cx="50" cy="51" rx="44" ry="40" />
            {SLOTS.map(([x, y], index) => <path key={index} data-woven={!!equipped[index]} d={`M50 51 L${x} ${y}`} />)}
          </svg>
          <div className="law-orbit-core">
            <InkGlyph kind="sigil" tone="gold" />
            <span className="ink-tag ink-tag-gold num-tabular" aria-label={`已织入 ${equipped.length} 道，共 ${capacity} 槽`}>{equipped.length}/{capacity}</span>
          </div>
          {SLOTS.map(([x, y], index) => {
            const law = equipped[index];
            const openLaw = law ?? next;
            const gated = index >= capacity;
            return <ItemTile key={index} className="law-slot" style={{ left: `${x}%`, top: `${y}%` }}
              name={law ? law.name : gated ? (index === 2 ? '大乘开放第三槽' : '飞升开放第四槽') : `空承载槽 ${index + 1}`}
              short={law ? law.name : gated ? '未开' : '空槽'} disabled={gated}
              glyph={law ? lawGlyph(law) : { kind: 'sigil', tone: 'bone' }}
              badge={law ? isTrueLaw(law.id) ? '真法' : '初悟' : undefined} marked={law ? 'active' : gated ? 'locked' : undefined}
              onClick={() => openSheet(openLaw ? `laws:seal:${openLaw.id}` : 'laws:income')} />;
          })}
        </div>
        <div className="scene-library tile-grid law-library" data-local-scroll aria-label="天道符印图谱">
          {LAWS.map((law) => {
            const woven = equipped.includes(law);
            const known = state.learnedLaws.includes(law.id);
            return <ItemTile key={law.id} name={law.name} glyph={lawGlyph(law)}
              rank={woven ? 'mythic' : known ? 'epic' : 'rare'} marked={woven ? 'active' : canLearnLaw(state, law) ? 'ready' : undefined}
              badge={known ? isTrueLaw(law.id) ? '真法' : '初悟' : law.cost} onClick={() => openSheet(`laws:seal:${law.id}`)} />;
          })}
        </div>
      </div>
      {sheet && chosen && <InkSheet id={sheet} title={chosen.name} eyebrow={`${LAW_SCHOOLS[chosen.school]}${learned ? isTrueLaw(chosen.id) ? ' · 真法态' : ' · 初悟态' : ''}`}>
        <SheetItem glyph={lawGlyph(chosen)}><p><TermText text={chosen.effect} /></p></SheetItem>
        <p>{isTrueLaw(chosen.id) ? '已印证，织入后计入大乘与飞升门槛。' : `织入后，${LAW_WITNESSES[chosen.id]}，即可证成真法。`}</p>
        {isTrueLaw(chosen.id) && daoTier(state, 'talent_sovereign') < 3 && <DaoGate id="talent_sovereign" tier={3} />}
        {!learned && (state.daoEssence < chosen.cost
          ? <button className="ink-action" onClick={() => openSheet('laws:income')}>缺 {chosen.cost - state.daoEssence} 道韵 · 查看来处</button>
          : <p>道韵 {state.daoEssence} → {state.daoEssence - chosen.cost} · {free ? '自动织入空槽' : '先记入图谱，再选择替换'}</p>)}
        <div className="sheet-actions">
          {learned && !chosenEquipped && !free ? <>
            <p>选一道换下，已悟法则仍留在图谱中。</p>
            {equipped.map(law => <button key={law.id} className="ink-action"
              onClick={() => state.changeLaw(chosen.id, law.id)}>替换{law.name}</button>)}
          </> : <button data-guide={`law-weave-${chosen.id}`} className="ink-primary"
            disabled={!learned && !canLearnLaw(state, chosen)}
            onClick={() => {
              const changed = learned ? state.changeLaw(chosen.id) : state.comprehendLaw(chosen.id);
              if (changed && guide?.anchor === `law-weave-${chosen.id}`) closeSheet();
            }}>
            {learned ? chosenEquipped ? '卸下法则' : '织入星盘' : `${free ? '领悟并织入' : '领悟'} · ${chosen.cost} 道韵`}
          </button>}
        </div>
      </InkSheet>}
      {sheet === 'laws:income' && <InkSheet id="laws:income" title="道韵来处" eyebrow={`已蓄 ${formatNumber(state.daoEssence)}`}>
        <ul className="sheet-list">
          <li><strong>锁妖塔</strong><p><TermText text="清过第 50 层及以上，按每层结算道韵。" /></p></li>
          <li><strong>闭关拓印</strong><p><TermText text="拓印达第 50 层后，满效闭关按扫荡次数收道韵。" /></p></li>
          <li><strong>掌中洞天</strong><p><TermText text="每次封装掌中洞天获得道韵，升代时产出增加。" /></p></li>
          <li><strong>宗门香火</strong><p><TermText text="炼虚且香火达 6,000 后，新增香火每 550 点另炼一缕道韵。" /></p></li>
        </ul>
        <div className="sheet-actions">
          <button className="ink-primary" data-guide="law-essence" onClick={() => navigateTo('combat')}>前往锁妖塔</button>
          <button className="ink-action" onClick={() => navigateTo('cave')}>回洞府</button>
        </div>
      </InkSheet>}
    </SceneFrame>
  );
}
