import { lazy, Suspense, useLayoutEffect, useState, type ReactNode } from 'react';
import { HERB_MAP } from '../../data/herbs';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { actLives, readLives, type Farewell } from '../../engine/chronicle/lives';
import type { Student } from '../../engine/chronicle/livesTypes';
import { validFarewell } from '../../engine/chronicle/livesCarry';
import { INTERVAL_YEARS } from '../../engine/chronicle/livesClock';
import { lifeLabel, numeral, yearLabel } from '../../engine/chronicle/chronology';
import { useWorldStore } from '../../store/worldStore';
import { InkDialog } from '../modals/InkDialog';
import { useSceneUi } from '../layout/SceneUi';
import { StoryGifts } from './StoryGifts';
import { stillPaper, StoryPage, StoryRite, storySound, type Scene } from './StoryRite';
import type { PartingProps } from './StoryParting';

// If a slow connection drops after a real rebirth, the old closing tableau
// still gives the player a way through to the destiny choices.
function QuietParting({ scene, close }: PartingProps) {
  return <InkDialog title="辞山" onClose={close}>
    <StoryPage mark="parting"><p>{scene.line}</p><p>{scene.title}。</p>
      <button type="button" className="ink-primary" onClick={close}>入世</button>
    </StoryPage>
  </InkDialog>;
}
const loadParting = () => import('./StoryParting').catch(() => ({ default: QuietParting }));
const StoryParting = lazy(loadParting);

const decor = { pine: '松石', tea: '茶席', sword: '剑架' };
const interval = numeral(INTERVAL_YEARS) + '年';

// The main stage remounts on a successful change of life. Only this one
// ephemeral cue crosses that boundary, never a callback or a second transfer.
let crossing: {
  epoch: number;
  scene: Scene;
  speaker?: Pick<Student, 'persona' | 'name'>;
  bequest?: string;
} | undefined;

export function StoryArrival() {
  const epoch = useWorldStore(s => s.saveEpoch);
  const [cue, show] = useState(() => crossing?.epoch === epoch ? crossing : undefined);
  useLayoutEffect(() => { crossing = undefined; }, []);
  if (!cue || cue.epoch !== epoch) return null;
  const { scene, speaker, bequest } = cue;
  const close = () => show(undefined);
  if (speaker) return <Suspense fallback={<InkDialog title="辞山" onClose={close}>
    <StoryPage mark="parting"><p>{scene.line}</p></StoryPage>
  </InkDialog>}>
    <StoryParting scene={scene} speaker={speaker} bequest={bequest} interval={interval} close={close} />
  </Suspense>;
  if (stillPaper()) return <p role="status" className="st-still">{scene.title}。{scene.line}</p>;
  return <InkDialog title="人间又一春" onClose={() => show(undefined)} sheetId="prestige:arrival">
    <StoryPage mark="arrival"><StoryRite scene={scene} dismiss={() => show(undefined)} /></StoryPage>
  </InkDialog>;
}

export default function StoryFarewell({ carried, fruits, label, available, onRebirth, children }: {
  carried: string[];
  fruits: number;
  label: string;
  available: boolean;
  onRebirth: () => boolean;
  children: ReactNode;
}) {
  const state = useWorldStore();
  const { openSheet, closeSheet } = useSceneUi();
  const { year, life, students, gifts, recipes, garden, plan } = readLives(state);
  const [review, setReview] = useState(false);
  const [target, setTarget] = useState('');
  const [notice, setNotice] = useState('');
  const pupil = students.find(p => p.id === target);
  const planted = [...garden.herbs.map(h => HERB_MAP[h.id]?.name), ...garden.decor.map(id => decor[id])].join('、');
  const hasHome = !!(state.sect.name || students.length);
  const owner = students.find(p => p.id === plan.gift?.id);
  const bequest = plan.gift && owner ? RELIC_MAP[plan.gift.item].name + '留给' + owner.name : '';
  const signature = (id: string) => '《' + state.alchemy.signatures?.[id]?.name + '》';
  const oldGifts = students.flatMap(p => {
    const gifts = [p.gift?.name, p.recipe && '《' + p.recipe.name + '》'].filter(Boolean);
    return gifts.length ? [p.name + '已收下' + gifts.join('与')] : [];
  }).join('，');
  const custody = [plan.cave && planted, plan.sect && state.sect.name].filter(Boolean).join('、');
  const formula = plan.recipe;
  const copy = formula && (students.some(p => p.recipe?.id === formula &&
    p.recipe.name === state.alchemy.signatures?.[formula]?.name) ? '门下另留一纸抄方' : '给门下留一纸' + signature(formula));
  const remains = [oldGifts, bequest, custody && '托门人照看' + custody, copy].filter(Boolean).join('。');
  const stale = !!state.lives && !validFarewell(state, state.lives.plan);

  function arrange(next: Farewell) {
    const ok = state.chronicleAction(s => actLives(s, { type: 'plan', plan: next }));
    if (ok) setTarget('');
    setNotice(ok ? '' : '那件东西已不在原处，请重新选过。');
  }

  function leave() {
    if (stale || !available) return;
    const line = owner && plan.gift ? '临行那日，你把' + RELIC_MAP[plan.gift.item].name + '留给了' + owner.name + '。' :
      students.length ? '犹记得临行时，石阶下那一揖。' : '风又过了一回山门。';
    const last = owner ?? students[0];
    crossing = {
      epoch: state.saveEpoch + 1, scene: { kind: 'farewell', title: '人间已过' + interval, line },
      speaker: last && { name: last.name, persona: last.persona },
      bequest: owner && plan.gift ? RELIC_MAP[plan.gift.item].name : undefined,
    };
    if (onRebirth()) {
      storySound('farewell');
      closeSheet();
    } else {
      crossing = undefined;
      setNotice('这一步还不能走。你仍在山上。');
    }
  }

  const bag = carried.join('、') || '空手入世';
  const ashes = '境界、灵石、星印与洞府，从头修起。' + (recipes.length ?
    '旧丹方还记得，火候须再悟。未携的法宝须重新寻回。' : '未携的法宝须重新寻回。');
  return <InkDialog sheetId="prestige:confirm" eyebrow={lifeLabel(life) + ' · 天地' + yearLabel(year)}
    title={pupil ? '临行赠别' : review ? '辞山' : '临行托付'} onClose={closeSheet}>
    {pupil ? <StoryGifts state={state} student={pupil} kind="gift" items={gifts} plan
      onBack={() => setTarget('')} onGive={item => arrange({ ...plan, gift: { id: pupil.id, item } })} /> :
      review ? <StoryPage mark="parting">
        <button data-story="back" className="st-quiet" type="button" onClick={() => setReview(false)}>‹ 再想一想</button>
        <div className="st-vow">
          <h3>{lifeLabel(life + 1)} · {yearLabel(year + INTERVAL_YEARS)}再入人间</h3>
          <p>随身　{bag}。</p>
          <p>留世　{remains || '并无另嘱'}。</p>
          <p>散去　{ashes}</p>
          <small>历世塔峰、器谱、仙录与试炼勋章仍在。来世共有 {state.daoFruits + fruits} 枚道果。</small>
        </div>
        <details className="st-choices">
          <summary>来世道途、试炼与劫数</summary>
          {children}
          <button type="button" className="ink-action" onClick={() => openSheet('prestige:trials')}>选择试炼</button>
        </details>
        <p className="st-muted">尚未辞山，去留都能改。一去{interval}，赠出的便不再收回。</p>
        <button type="button" data-story="rebirth" className="ink-primary" disabled={!available || stale}
          onClick={leave}>确认{label}</button>
      </StoryPage> : <StoryPage mark="farewell">
        <div data-story="farewell" className="st-farewell">
          <section>
            <h3>随身带走</h3>
            <button type="button" className="st-entry" onClick={() => openSheet('prestige:inherit')}>
              <span>{bag}<small>道果添 {fruits} 枚 · 法宝虚影随境界复苏</small></span><em>理行囊</em>
            </button>
          </section>
          <section>
            <h3>留于世间</h3>
            {oldGifts && <p>{oldGifts}。</p>}
            {!hasHome && <p>山门尚无人照看。若有挂念，可回仙山，去信灯下见一见来客。</p>}
            {hasHome && <small>点选要留下的，再点可改。辞山时才交到门下。</small>}
            {!!planted && hasHome && <button type="button" className="st-entry" data-story="leave-cave" aria-pressed={!!plan.cave}
              onClick={() => arrange({ ...plan, cave: !plan.cave })}><span>{planted}</span><em>{plan.cave ? '托付照看' : '托看洞府'}</em></button>}
            {state.sect.name && <button type="button" className="st-entry" data-story="leave-sect" aria-pressed={!!plan.sect}
              onClick={() => arrange({ ...plan, sect: !plan.sect })}><span>{state.sect.name}</span><em>{plan.sect ? '托守山门' : '留守山门'}</em></button>}
            {hasHome && recipes.map(id => <button type="button" key={id} data-story="leave-recipe" data-key={id} className="st-entry"
              aria-pressed={plan.recipe === id} onClick={() => arrange({ ...plan, recipe: plan.recipe === id ? undefined : id })}>
              <span>{signature(id)}</span><em>{plan.recipe === id ? '留份抄方' : '留一方'}</em>
            </button>)}
            {plan.gift ? <button type="button" className="st-entry" data-story="take-back" onClick={() => arrange({ ...plan, gift: undefined })}>
              <span>{bequest}</span><em>改主意</em>
            </button> : !!gifts.length && students.filter(p => !p.gift).map(p => <button type="button" className="st-entry"
              data-story="leave-gift" data-key={p.id} key={p.id} onClick={() => setTarget(p.id)}>
              <span>{p.name}</span><em>留一件旧物</em>
            </button>)}
          </section>
          <section><h3>归于天地</h3><p>{ashes}</p></section>
        </div>
        {stale && <button type="button" className="ink-action" onClick={() => arrange({})}>原先的物件有变，重新安排</button>}
        <button type="button" className="ink-primary" data-story="next" disabled={!available || stale}
          onClick={() => {
            if (students.length) void loadParting();
            setReview(true);
          }}>再看一遍去留</button>
      </StoryPage>}
    {notice && <p className="st-warning" role="alert">{notice}</p>}
  </InkDialog>;
}
