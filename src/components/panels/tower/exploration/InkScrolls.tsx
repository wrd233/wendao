import { useLayoutEffect, useRef, useState } from 'react';
import { BookOpen, Eye, Lock } from 'lucide-react';
import { inkSynth, type InkScene } from '../../../../audio/inkSynth';
import { useInkScene } from '../../../../audio/useInkScene';
import { HERB_MAP } from '../../../../data/herbs';
import { inscription, loadScene, scrolls } from '../../../../data/exploration';
import { numeral } from '../../../../engine/chronicle/chronology';
import {
  applyExploration, explorationKey, explorationViews, SCROLLS, type ScrollView as View, type ScrollId, type Spot,
} from '../../../../engine/exploration';
import { earlierReading, poolWitness, POOL_READINGS, type TowerClue } from '../../../../engine/towerClues';
import { useWorldStore } from '../../../../store/worldStore';
import { useViewSelection } from '../../../layout/SceneUi';
import { herbGlyph, InkGlyph } from '../../../visuals/InkGlyph';
import type { Play } from './Encounter';
import { Painting } from './Painting';
import { Journal, type Bookmark, type Recall } from './Journal';
import './exploration.css';

const echoes = { pool: 'pond', tomb: 'tomb', kiln: 'kiln', ferry: 'ferry', star: 'stars' } as const satisfies Record<ScrollId, InkScene>;

type Focus = { spot: Spot; clue?: TowerClue; taken?: boolean };
type Stage = { Theatre: typeof import('./Encounter')['Encounter']; play: Play };
const gates = {pool:'青冥寒崖',tomb:'玄铁焦土',kiln:'净世琉璃',ferry:'幽溟水界',star:'太古残星'};

function Closed({ id, climb }: { id: ScrollId; climb: () => void }) {
  const page = scrolls[id];
  return <div className="xe-gate" data-locked={page.floor}>
    <svg viewBox="0 0 960 310" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 71L32 91 57 82 61 86 70 81 109 108 116 118 135 124 140 136 175 150
        190 121 201 128 225 92 265 124 272 117 317 138 324 135 368 171 394 166 408 181
        429 184 460 214 519 195 535 182 564 193 607 146 611 150 629 141 655 151 681 119
        688 120 712 93 721 109 730 103 744 138 770 134 826 92 839 102 880 72 913 81 960 30V310H0Z" />
      <path d="M0 40L46 73 52 86 64 88 83 119 107 147 119 139 126 152 154 160 182 152
        224 181 234 181 239 191 283 204 307 201 363 239 402 243 431 268 565 260
        662 208 734 201 761 172 776 169 843 130 854 131 911 93 927 100 960 82V310H0Z" />
      <path d="M0 125Q27 164 124 190L136 197 184 215 204 211 264 256 279 255 359 289 425 301
        561 295 673 266 710 250 759 231 770 217 802 221 872 188 887 187 940 152 960 120V310H0Z" />
    </svg>
    <div data-local-scroll>
      <small>塔壁旧谣 ·《{page.echoKing}》</small>
      <p>{page.verse}</p>
      <span>第{numeral(page.floor)}层，越过{page.king}{id === 'star' ? '，或至化神' : ''}</span>
      <button className="xe-action" type="button" onClick={climb}>前往登塔</button>
    </div>
  </div>;
}

function whisper(id: ScrollId, view: View, sense: boolean) {
  const page = scrolls[id];
  if (!view.active) return '旧游犹在。今生过第' + numeral(page.floor) + '层' + (id === 'star' ? '，或至化神' : '') + '，再来续访。';
  if (id === 'pool' && !view.complete && !sense) {
    const { history } = view;
    if (history.includes('pool') && !history.includes('plum')) return '水里那朵梅，是从哪一枝上落下来的？';
    if (history.includes('plum') && !history.includes('stele')) return '顺水向北，崖上有三痕不留雪。';
    if (history.includes('stele') && !history.includes('pool')) return '一道细流没入潭心，花影轻轻一颤。';
  }
  if (id === 'pool' && view.spots[1].clue === 'echo' && view.spots[1].ready)
    return '三处暖意相合。再去潭心，看那一朵水中梅。';
  if (view.ready === 'deep') return page.revisit;
  if (view.ready === 'core') return page.summons;
  if (id === 'pool' && view.spots.some(x => x.ready && x.again)) {
    if (view.spots[1].ready && view.spots[1].again) return '丹火方歇，潭心新苞上多了一层细霜。';
    if (view.spots[0].again) return '碑下流水，竟有吐纳之声。';
    return '故地风动。梅枝起落，似曾相识。';
  }
  const last = view.deep ?? view.core;
  if (last) return sense && !view.deep ? page.rumor : inscription(id,last.act,last.choice).text;
  const names = page.spots.filter((_, i) => !view.spots[i].seen).map(x => x.name);
  if (names.length === 1) return names[0] + '那边，似有回应。';
  return sense ? names.join('、') + '，微光未散。' : page.whisper;
}

export default function InkScrolls({ onClimb }: { onClimb: () => void }) {
  useWorldStore(explorationKey);
  const [id, select] = useViewSelection<ScrollId>('ink-exploration', 'pool');
  const state = useWorldStore.getState();
  const [epoch] = useState(state.saveEpoch);
  const [focus, focusOn] = useState<Focus>();
  const [sense, senseOn] = useState(false);
  const [journal, browse] = useState<Bookmark>();
  const [stage, present] = useState<Stage>();
  const [notice, tell] = useState('');
  const request = useRef(0);
  const origin = useRef<Spot>(1);
  const surface = useRef<HTMLElement>(null);
  const returnTo = useRef('');
  const slip = useRef<HTMLDivElement>(null);
  const page = scrolls[id];
  const explore = explorationViews(state);
  const view = explore(id);
  useInkScene(view.unlocked ? echoes[id] : null);
  const { clue, spot } = focus ?? {};
  const reading = spot === undefined ? undefined : clue ? POOL_READINGS[clue] : page.spots[spot];
  const known = spot !== undefined && (clue ? view.history.includes(clue) : view.spots[spot].seen);
  const memory = clue && earlierReading(poolWitness(state),clue);
  const herb = clue && POOL_READINGS[clue].herb;
  const canAct = view.active && !known && spot !== undefined && view.spots[spot].ready;
  const meeting = view.ready && (spot === undefined || (!canAct && (view.readySpot === spot || focus?.taken)));

  // A slow score cannot follow the player into another scroll or another life.
  useLayoutEffect(() => () => { request.current++; }, []);
  useLayoutEffect(() => {
    if (stage || journal) return;
    const selector = returnTo.current;
    if (selector) {
      const button = surface.current?.querySelector<HTMLButtonElement>(selector);
      button?.focus({ preventScroll: true });
      returnTo.current = '';
    }
  }, [focus, id, journal, stage]);
  useLayoutEffect(() => {
    if (slip.current) slip.current.scrollTop = 0;
  }, [focus]);

  function clear() {
    request.current++;
    tell('');
  }
  function back() {
    clear();
    returnTo.current = '[data-spot="' + spot + '"]';
    focusOn(undefined);
  }
  function turn(next: ScrollId) {
    if (next !== id) inkSynth.play({ kind: 'page' });
    clear();
    focusOn(undefined);
    senseOn(false);
    select(next);
  }
  function examine(i: Spot) {
    inkSynth.play({ kind: 'landmark' });
    clear();
    const current = view.spots[i];
    returnTo.current = current.ready ? '[data-clue-act]' : '[data-clue-back]';
    focusOn({ spot:i, clue:current.clue });
  }
  function take() {
    if (!canAct || spot === undefined) return;
    const now = useWorldStore.getState();
    if (now.saveEpoch !== epoch || !now.chronicleAction(s => applyExploration(s, { type:'see', id, spot, clue }))) {
      tell('山中起雾，且退一步再看。');
      return;
    }
    // Compare with the committed view: revisiting the old pool or its
    // later clues must not ring the three-landmark chord a second time.
    if (!view.complete && explorationViews(useWorldStore.getState())(id).complete) {
      inkSynth.play({ kind: 'confluence' });
    } else {
      inkSynth.play({ kind: 'page' });
    }
    clear();
    returnTo.current = '[data-clue-back]';
    focusOn({spot, clue, taken:true});
  }

  async function perform(recall?: Recall, top?: number, opened?: string[]) {
    const key = ++request.current;
    const act = recall?.act ?? view.ready;
    if (!act) return;
    const chosen = recall?.id ?? id;
    const witness = recall?.witness ?? view.witness;
    if (recall) browse({id:chosen, act, top, opened});
    else origin.current = spot ?? view.readySpot ?? 1;
    tell('风入画中…');
    try {
      const [scene, {Encounter}] = await Promise.all([loadScene(chosen,act,witness), import('./Encounter')]);
      if (request.current !== key || epoch !== useWorldStore.getState().saveEpoch) return;
      present({Theatre:Encounter, play:{id:chosen, name:scrolls[chosen].name, epoch, witness, scene, act, recall:recall?.choice}});
      tell('');
    } catch {
      if (request.current === key) tell('风声散了。且翻别卷，稍后再来。');
    }
  }

  function leave(changed: boolean) {
    if (changed) {
      returnTo.current = '[data-spot="' + origin.current + '"]';
      focusOn(undefined);
      senseOn(false);
    } else if (!journal) returnTo.current = '[data-encounter]';
    present(undefined);
  }

  const meet = meeting && <button type="button" className="xe-action" data-encounter={view.ready}
    onClick={() => perform()}>{view.ready === 'deep' ? '入画再悟' : '循声入画'}</button>;

  return <section ref={surface} className="tj-scene xe" data-journey="explore" data-realm={id}
    data-discoveries={view.history.join(',')} aria-label={page.name}
    onKeyDown={e => {
      if (e.key === 'Escape' && focus && !stage && !journal) {
        e.preventDefault();
        e.stopPropagation();
        back();
      }
    }}>
    <nav className="xe-tabs" aria-label="五境卷签">
      {SCROLLS.map(key => {
        const target = key === id ? view : explore(key);
        const highlight = target.ready === 'deep' || target.spots.some(p => p.again) ? '再悟' :
          target.ready ? '奇遇' : key === id && target.active && !target.spots.some(p => p.seen) ? '初探' : '';
        return <button key={key} type="button" data-scroll-tab={scrolls[key].floor} aria-pressed={id === key}
          data-cloud={!target.unlocked} onClick={() => turn(key)}>
          <span>{scrolls[key].name}</span>
          {!target.unlocked ? <Lock size={12} aria-label="未开"/> : highlight && <small>{highlight}</small>}
        </button>;
      })}
    </nav>
    <div key={id} className="xe-page">
      <div className="xe-caption"><span>{gates[id]}</span><h3>{page.name}</h3></div>
      <button type="button" className="xe-bookmark" data-journal="open" onClick={() => { clear(); inkSynth.play({ kind: 'unroll' }); browse({id}); }}>
        <BookOpen size={17} aria-hidden="true" />奇遇因果录
      </button>
      {!view.unlocked ? <Closed id={id} climb={onClimb} /> : <>
        <Painting id={id} view={view} sense={sense} focus={spot} inspect={examine} />
        {!reading ? <footer className="xe-coda">
          <p role="status">{notice || whisper(id,view,sense)}</p>
          <div className="xe-tools">
            <button type="button" data-clue-sense aria-pressed={sense} onClick={() => {
              clear();
              if (!sense) inkSynth.play({ kind: 'scan' });
              senseOn(!sense);
            }}>
              <Eye size={17} aria-hidden="true" />{sense ? '收敛神识' : '神识一扫'}
            </button>
            {meet}
            {!view.active && <button type="button" className="xe-action" onClick={onClimb}>前往登塔</button>}
          </div>
        </footer> : <div className="xe-slip" ref={slip} data-local-scroll>
          <div aria-live="polite" data-clue-note>
            <h4>{!view.active && !known && spot !== undefined ? page.spots[spot].name : reading.title}
              {focus?.taken && herb && <small><InkGlyph {...herbGlyph(HERB_MAP[herb])} />{HERB_MAP[herb].name} × 1</small>}
              {known && !focus?.taken && <small>旧迹</small>}
            </h4>
            <p>{notice || (known ? reading.result : view.active ? reading.hint : '今生重过此关，方可近看。')}</p>
          </div>
          <div className="xe-tools">
            <button type="button" data-clue-back onClick={back}>{id === 'pool' ? '回望全潭' : '回望全景'}</button>
            {memory && <button type="button" data-clue-remember onClick={() => {
              clear();
              returnTo.current = '[data-clue-remember]';
              focusOn({spot:focus!.spot, clue:memory});
            }}>再看 · {POOL_READINGS[memory].title}</button>}
            {canAct && <button type="button" className="xe-action" data-clue-act onClick={take}>{reading.action}</button>}
            {meet}
            {!view.active && <button type="button" className="xe-action" onClick={onClimb}>前往登塔</button>}
          </div>
        </div>}
      </>}
    </div>
    {journal && !stage && <Journal bookmark={journal} view={explore(journal.id)} warning={notice}
      turn={next => { clear(); browse(next); }} recall={perform}
      close={() => { clear(); returnTo.current = '[data-journal=open]'; browse(undefined); }} />}
    {stage && <stage.Theatre play={stage.play} leave={leave}/>}
  </section>;
}
