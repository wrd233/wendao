import {JadePopover} from '../../gameUi';
import { useState } from 'react';
import { ChevronDown, ChevronRight, Lock } from 'lucide-react';
import { TECHNIQUE_COMBOS } from '../../../data/gearDepth';
import { INSCRIPTION_MAP } from '../../../data/refining';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../../data/relicsAndTechniques';
import {
  comboMechanism, compareMechanisms, inscriptionMechanism, mechanismSummary, relicKey, relicMechanism,
  relicTrainingLine, type MechanismKey, type MechanismStamp,
} from '../../../engine/gearMechanisms';
import { equipRelicSlot } from '../../../engine/gearSetEngine';
import { activeRelicInscription } from '../../../engine/phantomEngine';
import { gearCombosUnlocked } from '../../../engine/progressionUnlocks';
import { techniqueSlots } from '../../../engine/trialEngine';
import type { GameState } from '../../../types/game';
import '../gearFlow.css';

type Summary = { stamps: readonly MechanismStamp[]; reactions: readonly string[] };
type Subject = { state: GameState; id: string };

// Each seal has its own silhouette. Colour is only a secondary cue.
const strokes: Record<MechanismKey, string> = {
  split: 'M12 21V3l-2 5 2 7 2-7-2-5M9 17 4 6l1 6 4 5Zm6 0 5-11-1 6-4 5Z',
  storm: 'm15 2-9 12 6-1-3 9 10-13-7 2 3-9ZM3 6l4 2M17 16l4 2',
  venom: 'M13 3C9 9 5 11 5 15a7 7 0 0 0 14 0c0-4-6-6-6-12ZM9 14c-1 2 0 4 3 4M5 4l2 3m11 0 2-2',
  bell: 'M5 15c2-2 0-10 7-10s5 8 7 10l2 2H3l2-2Zm5 5h4M12 5V2M8 14h8M2 8v4M22 8v4',
  orbit: 'M12 2l1 8 8 2-8 2-1 8-1-8-8-2 8-2 1-8ZM6 14c-6 9 3 6 10 0S24 2 15 7',
  reflux: 'M12 3 4 6c0 8 3 12 8 15 5-3 8-7 8-15l-8-3Zm0 4v9m-4-5h8',
};

function Mark({ kind }: {kind: MechanismKey}) {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={strokes[kind]}/></svg>;
}

function Seal({ stamp }: {stamp: MechanismStamp}) {
  return <span className="gf-seal" data-seal={stamp.key} data-strength={stamp.rank}>
    <Mark kind={stamp.key}/>
    {stamp.name}
  </span>;
}

// Called only for an empty ribbon. Suggest the first *equippable* discovery
// whose real preview would awaken a seal; never spend or equip it here.
export function firstTry(state: GameState) {
  for (const id of state.ownedRelics) {
    if (state.equippedRelics.includes(id)) continue;
    const item = RELIC_MAP[id];
    const patch = item && equipRelicSlot(state, item.slot, id);
    if (!patch) continue;
    const next = mechanismSummary({ ...state, ...patch }).stamps[0];
    if (next) return { id, line: '试佩' + item.name + ' · ' + next.name };
  }
}

type Attire = { form: string; set?: string; combo?: string; next?: { name: string; unlock: string } };

/** One place for the *current* outfit. A rack selection is only a preview;
 * changing it must not switch the form or the seals shown up here. */
function HallRibbon({ summary: { stamps }, attire, onRead }: {
  summary: Summary; attire?: Attire; onRead: () => void;
}) {
  const count = stamps.length;
  return <div className="gf-band">
    <button type="button" className="gf-attire" data-gear="seals" aria-haspopup="dialog" onClick={onRead}>
      {attire && <strong>{attire.form}</strong>}
      {stamps[0] && <Seal stamp={stamps[0]}/>}
      {attire?.set && <span className="gf-outfit-set">{attire.set}</span>}
      {attire?.combo && <span className="gf-outfit-combo">合击<span> · {attire.combo}</span></span>}
      {attire?.next && <span className="gf-outfit-next" title={attire.next.unlock} aria-label={attire.next.unlock}>
        <Lock size={12} aria-hidden="true"/><span>{attire.next.name}</span>
      </span>}
      <span className="gf-count">{count ? count + '印' : '战印'}<ChevronRight size={15}/></span>
    </button>
  </div>;
}

/** The gear hall opens its existing sheet. The tower already is a sheet,
 * so its own ribbon unfolds locally instead of stacking a second modal. */
export function BuildRibbon({ summary, onRead, hint, attire }: {
  summary: Summary; onRead?: () => void; hint?: string; attire?: Attire;
}) {
  const [open, toggle] = useState(false);
  if (onRead) return <HallRibbon summary={summary} attire={attire} onRead={onRead}/>;
  const { stamps, reactions } = summary;
  const count = stamps.length;
  const line = reactions[0] ?? stamps[0]?.line ?? hint;
  return <div className="gf-band">
    <button type="button" className="gf-ribbon" data-gear="seals"
      aria-expanded={open}
      onClick={() => toggle(!open)}>
      <span className="gf-seals">
        {stamps.slice(0, 5).map(stamp => <Seal key={stamp.key} stamp={stamp}/>)}
        {!count && <span>初试锋芒</span>}
      </span>
      {line && <span className="gf-spark" key={line}>{line}</span>}
      <span className="gf-count">{count ? count + '印' : '看战印'}
        <ChevronDown size={15}/>
      </span>
    </button>
    {open && <MechanismDetails summary={{ stamps, reactions: reactions.slice(1) }}/>}
  </div>;
}

export function MechanismDetails({ summary: { stamps, reactions }, cards }: {summary: Summary; cards?: boolean}) {
  if (cards) return <>
    {stamps.map(stamp => <article key={stamp.key} className="gb-effect">
      <Mark kind={stamp.key}/><div><strong>{stamp.name}{stamp.rank === 2 && ' · 加强'}</strong>
      <small>{stamp.sources.join('、')}</small><p>{stamp.line}</p></div>
    </article>)}
    {reactions.map(line => <div key={line} className="gb-resonance">{line}</div>)}
  </>;
  return <div className="gf-origin">
    {!!reactions.length && <ul className="gf-links" aria-label="招式相合">
      {reactions.map(line => <li key={line}>{line}</li>)}
    </ul>}
    {stamps.map(stamp => <section key={stamp.key}>
      <Seal stamp={stamp}/>
      <div><strong>{stamp.line}</strong>
        <small>{stamp.rank === 2 && '已加强 · '}{stamp.sources.join('、')}</small></div>
    </section>)}
    {!stamps.length && <p>装上能落雷的装备再配一把分剑武器，分出来的剑也能一起落雷。</p>}
    <p>进塔时，同部位装备能共享包里最高那件的星级、淬锋和器灵（铭文只跟原装备走）。</p>
  </div>;
}

export function MechanismChange({ state, patch, brief }: {
  state: GameState; patch: Partial<GameState>; brief?: boolean;
}) {
  const { gained, lost } = compareMechanisms(state, { ...state, ...patch });
  if (!gained.length && !lost.length) return <small className="gf-same">战印不变</small>;
  function side(label: '得' | '失', list: string[]) {
    if (!list.length) return null;
    const shown = brief ? 1 : 2;
    const first = list.slice(0, shown).join('、');
    const more = list.length - shown;
    const lead = <><b>{label}</b><span>{first}</span>{more > 0 && <small>另{more}项</small>}</>;
    const tone = label === '得' ? 'gf-gain' : 'gf-loss';
    return more > 0 && !brief
      ? <JadePopover staticReading className={tone} key={list.join()} title={label+' · 战印变化'} trigger={lead}>
        <ul>{list.slice(shown).map(line => <li key={line}>{line}</li>)}</ul>
      </JadePopover>
      : <div className={tone}>{lead}</div>;
  }
  return <div className="gf-forecast">{side('得', gained)}{side('失', lost)}</div>;
}

export function InscriptionSignature({ state, id, alongside }: Subject & { alongside?: string }) {
  const mark = state.relicInscriptions[id];
  if (!mark) return null;
  const sealed = !activeRelicInscription(state, id) || state.starterReplicaIds.includes(id);
  const effect = inscriptionMechanism(mark.id, state, id);
  return <span className="gf-etch">
    <b>{INSCRIPTION_MAP[mark.id].name}</b> · {sealed && '真身方可用 · '}
    {effect && effect === alongside && !sealed ? '此铭与本招相合' : effect}
  </span>;
}

export function RelicSignature({ state, id, where = 'tower' }: Subject & { where?: 'hall' | 'detail' | 'tower' }) {
  const line = relicMechanism(state, id);
  const kind = relicKey(id);
  const borrowing = where === 'hall' ? '' : relicTrainingLine(state, id, where === 'detail' ? 'worn' : 'preview');
  return <div className="gf-line" key={id}>
    {line && <strong>{kind && <Mark kind={kind}/>}{line}</strong>}
    {where !== 'hall' && <InscriptionSignature state={state} id={id} alongside={line}/>}
    {borrowing && (where === 'detail' ? (
      <JadePopover staticReading className="gf-loan" title="共修借灵">
        <p>{borrowing}</p>
        <small>只在登塔时，借同位闲置真器最高的星阶、淬锋与器灵。铭文各随原器；赠予、炼魄仍看本身。</small>
      </JadePopover>
    ) : <small>{!state.equippedRelics.includes(id) && '试换后 · '}{borrowing}</small>)}
  </div>;
}

export function TechniqueSignature({ state, id, compare }: Subject & { compare?: boolean }) {
  const pairs = TECHNIQUE_COMBOS.filter(({ pair }) => pair.some(art => art === id));
  if (!pairs.length) return null;
  const unlocked = gearCombosUnlocked(state);
  const equipped = [...new Set(state.equippedTechniques)]
    .filter(art => state.unlockedTechniques.includes(art)).slice(0, techniqueSlots(state));
  const running = state.equippedTechniques.includes(id);
  const next = running ? state.equippedTechniques.filter(x => x !== id) : [...state.equippedTechniques, id];
  const canChange = unlocked && state.unlockedTechniques.includes(id) && next.length <= techniqueSlots(state);
  return <div className="gf-tech">
    {pairs.map(combo => {
      const other = combo.pair.find(art => art !== id)!;
      const active = unlocked && combo.pair.every(art => equipped.includes(art));
      return <div key={combo.id}>
        <small>{active ? '正在合击' : '同运'} · {TECHNIQUE_MAP[other].name} → {combo.name}</small>
        <strong>{comboMechanism(combo.id)}</strong>
      </div>;
    })}
    {!unlocked && <small>筑基且剑道一重后方可合击</small>}
    {compare && canChange && <MechanismChange state={state} patch={{ equippedTechniques: next }}/>}
  </div>;
}
