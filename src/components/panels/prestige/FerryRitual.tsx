import { lazy, Suspense, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { inkSynth } from '../../../audio/inkSynth';
import { DAO_LADDER } from '../../../data/daoLadder';
import { departingScene } from '../../../data/prestige/farewell';
import { RELIC_MAP } from '../../../data/relicsAndTechniques';
import { LIFE_DOCTRINES } from '../../../data/singularities';
import { PRACTICE_TRIAL_MAP } from '../../../data/trials';
import { lifeLabel, numeral, yearLabel } from '../../../engine/chronicle/chronology';
import { actLives } from '../../../engine/chronicle/lives';
import { INTERVAL_YEARS, livesOf } from '../../../engine/chronicle/livesClock';
import { openMeridianPage } from '../../../engine/meridianDao/archive';
import { ferryCommit, ferryProjection, type FerryProjection } from '../../../engine/prestige/ferry';
import { useWorldStore } from '../../../store/worldStore';
import type { InkAvgProps } from '../../chronicle/InkAvgTheatre';
import { storySound } from '../../chronicle/StoryRite';
import { useSceneUi } from '../../layout/SceneUi';
import { InkDialog } from '../../modals/InkDialog';
import { RitualBag } from './FerryRitualBag';
import { NameLine, RitualDestinations, RitualGift, RitualTree, RitualWorld, type Destination } from './FerryRitualDestinations';
import './ferry-ritual.css';

interface Props {
  label: string;
  available: boolean;
  quick?: boolean;
  initial?: 'review' | 'destinations';
  trialId: string | null;
  calamity: number;
  children?: ReactNode;
}

type Page = 'review' | 'destinations' | Destination | 'road' | 'gift';

const headings: Record<Page, string> = {
  review: '本世回望', destinations: '临行托付', bag: '随身带走', world: '留于世间',
  gift: '临行赠别', tree: '来世道果树', road: '来世道途',
};

// Loss of the optional stage chunk must never make a real choice on behalf
// of the player or strand them on the bank. The same slips remain readable.
function StillFarewell({ beats, choices, title, onClose }: InkAvgProps) {
  return <div className="ferry-last-leaf">
    <h3>{title}</h3>
    {beats.map((b, i) => <p key={i}>{b.speaker && <b>{b.speaker}　</b>}{b.text}</p>)}
    <button type="button" className="ink-action" onClick={onClose}>回到托付</button>
    {choices}
  </div>;
}

const loadTheatre = () => import('../../chronicle/InkAvgTheatre')
  .then(m => ({ default: m.InkAvgTheatre })).catch(() => ({ default: StillFarewell }));
const Theatre = lazy(loadTheatre);

function Review({ view }: { view: FerryProjection }) {
  return <article className="ferry-scroll" data-ferry-review="">
    <aside aria-hidden="true">
      <b>来时路</b><em>{lifeLabel(view.life)}</em>
    </aside>
    <ol>
      {view.highlights.map((mark, i) => <li key={mark.key} data-ferry-mark={mark.key}
        style={{ animationDelay: 130 + i * 210 + 'ms' }}>
        <b>{mark.label}</b><span>{mark.text}</span>
      </li>)}
    </ol>
  </article>;
}

function crossingWord(hasGift: boolean) {
  return '一去' + numeral(INTERVAL_YEARS) + '年，' + (hasGift ? '所赠不能收回。' : '此身修为将散。');
}

function Passage({ view, road, hasGift }: { view: FerryProjection; road: string; hasGift: boolean }) {
  return <div className="ferry-passage" data-ferry-passage="" data-fruits={view.fruits} data-balance={view.balance}>
    <p>{lifeLabel(view.life + 1)} · {road}</p>
    <dl>
      <dt>随身</dt><dd>{view.carried.length ? <NameLine names={view.carried} /> : '行囊空着'}。道果添 {view.fruits} 枚，共 {view.balance} 枚。</dd>
      <dt>留世</dt><dd>{view.world.join('；') || '并无另嘱'}</dd>
      <dt>散去</dt><dd>{view.lost.join('，')}。</dd>
    </dl>
    <p>{crossingWord(hasGift)}</p>
  </div>;
}

export function FerryRitual({ available, label, quick, trialId, calamity, initial = 'review', children }: Props) {
  const s = useWorldStore();
  const { closeSheet } = useSceneUi();
  const [leaf] = useState(() => openMeridianPage(s)?.page);
  const view = ferryProjection(s, leaf);
  const [page, setPage] = useState<Page>(initial);
  const [pupil, setPupil] = useState('');
  const [notice, setNotice] = useState('');
  const paper = useRef<HTMLDivElement>(null);
  const road = [
    LIFE_DOCTRINES[s.nextLifeDoctrine], trialId ? PRACTICE_TRIAL_MAP[trialId]?.name : '常规轮回',
    calamity > 0 && numeral(calamity) + '重劫', s.nextProofId && DAO_LADDER[s.nextProofId].name + '真证',
  ].filter(Boolean).join(' · ');
  const ready = available && view.available && !view.stale;

  function prepare(direct: boolean) {
    const { students, plan } = livesOf(s);
    const gift = plan.gift;
    return {
      view, road, trialId, calamity, hasGift: !!gift,
      confirm: ferryCommit(useWorldStore.getState, trialId, calamity, s),
      scene: direct ? null : departingScene({
        sect: s.sect.name ?? '',
        students: students.filter(p => p.life === view.life),
        swordTier: s.daoTiers.gear_soul ?? 0,
        gift: gift && { id: gift.id, name: RELIC_MAP[gift.item].name },
      }),
    };
  }

  const [passage, setPassage] = useState(() => quick && view.canFast && ready ? prepare(true) : null);
  const scene = passage?.scene;
  const title = passage ? (scene ? '临行一别' : '熟路直渡') : headings[page];
  const eyebrow = lifeLabel(view.life) + ' · 天地' + yearLabel(view.year);

  useLayoutEffect(() => {
    const current = paper.current;
    const frame = current?.closest('.ink-dialog-scroll');
    if (frame) frame.scrollTop = 0;
    current?.focus({ preventScroll: true });
  }, [title]);

  function turn(next: Page) {
    setPage(next);
    setNotice('');
    setPassage(null);
    inkSynth.play({ kind: 'page' });
  }

  function begin(direct: boolean) {
    if (!ready || passage || (direct && !view.canFast)) return;
    setPassage(prepare(direct));
    setNotice('');
    if (!direct) storySound('farewell');
  }

  // Watching, skipping and a familiar crossing share this one button.
  // Esc, cancellation, navigation and unmounting never invoke the host.
  function sign() {
    if (!passage) return;
    if (passage.trialId === trialId && passage.calamity === calamity && passage.confirm()) {
      inkSynth.play({ kind: 'seal' });
      closeSheet();
      return;
    }
    turn('destinations');
    setNotice('尚未离岸。请再核一遍去留，确认后再渡。');
  }

  function dismiss() {
    if (passage) {
      if (scene) turn('destinations');
      else closeSheet();
    } else if (page === 'gift') turn('world');
    else if (page !== 'review' && page !== 'destinations') turn('destinations');
    else closeSheet();
  }

  const signature = passage && <button type="button" className="ink-primary" data-story="rebirth" onClick={sign}
    onKeyDown={event => { if (event.repeat) event.preventDefault(); }}>
    <b>确认{label}</b>{scene && <small>{lifeLabel(passage.view.life + 1)} · 道果添 {passage.view.fruits} 枚</small>}
  </button>;

  return <InkDialog sheetId="prestige:confirm" title={title} wide eyebrow={eyebrow} onClose={dismiss}>
    <div className="ferry-rite" data-ferry-page={passage ? 'parting' : page}
      role="region" aria-label={title} ref={paper} tabIndex={-1}>
      {passage ? <>
        <Passage view={passage.view} road={passage.road} hasGift={passage.hasGift} />
        {scene ? <Suspense fallback={<footer>
          <button type="button" className="ink-action" onClick={() => turn('destinations')}>回到托付</button>
          <p role="status">江上起雾，稍候片刻。</p>
        </footer>}>
          <Theatre volumeId="ferry-farewell" title={scene.title} subtitle={eyebrow + ' · 临行一别'}
            mood={scene.mood} beats={scene.beats} closeLabel="回渡口" skipLabel="跳过告别"
            onClose={() => turn('destinations')}
            choiceLabel={crossingWord(passage.hasGift)} choices={<>
              {/* Enter advances a line. Never hand that keystroke to an irreversible action. */}
              <button type="button" data-ferry-reconsider="" onClick={() => turn('destinations')}>重看托付</button>
              {signature}
            </>} />
        </Suspense> : <footer>
          <button type="button" className="ferry-soft" onClick={() => turn('destinations')}>重看托付</button>
          {signature}
        </footer>}
      </> : <>
        {page === 'review' && <>
          <Review view={view} />
          <footer>
            <p>《长生录》会记得。</p>
            <button type="button" className="ink-primary" data-ferry-next="" onClick={() => turn('destinations')}>去安排托付</button>
          </footer>
        </>}
        {page === 'destinations' && <>
          <RitualDestinations view={view} open={turn} />
          <button type="button" data-ferry-road="" className="ferry-choose-road" onClick={() => turn('road')}>
            <b>来世道途</b><span>{road}</span><em>改选</em>
          </button>
          {view.stale && <button type="button" className="ink-action" onClick={() => {
            const ok = s.chronicleAction(live => actLives(live, { type: 'plan', plan: {} }));
            setNotice(ok ? '已收回旧嘱，请重新安排。' : '旧嘱尚未收回，请稍后再试。');
          }}>原先的物件有变，收回旧嘱</button>}
          {notice && <p role="alert">{notice}</p>}
          {!available && <p>眼下不能离岸，仍可先看一看去留。</p>}
          <footer>
            <button type="button" className="ferry-soft" data-ferry-back="" onClick={() => turn('review')}>再看本世</button>
            {view.canFast && <button type="button" className="ferry-soft" data-ferry-direct="" disabled={!ready}
              onClick={() => begin(true)}>熟路直渡</button>}
            <button type="button" className="ink-primary" data-ferry-farewell="" data-story="next" disabled={!ready}
              onPointerEnter={() => void loadTheatre()} onFocus={() => void loadTheatre()}
              onClick={() => begin(false)}>听一折送行</button>
          </footer>
        </>}
        {page === 'bag' && <RitualBag />}
        {page === 'world' && <RitualWorld onGift={id => { setPupil(id); turn('gift'); }} />}
        {page === 'gift' && <RitualGift target={pupil} back={() => turn('world')} />}
        {page === 'tree' && <RitualTree view={view} />}
        {page === 'road' && <div className="ferry-roads">{children}</div>}
        {page !== 'review' && page !== 'destinations' && page !== 'gift' && <footer>
          {page === 'bag' && <p aria-live="polite">{view.carried.length ? <NameLine names={view.carried} /> : '行囊尚空'}</p>}
          <button type="button" className="ink-primary" data-ferry-return="" onClick={() => turn('destinations')}>回到托付</button>
        </footer>}
      </>}
    </div>
  </InkDialog>;
}
