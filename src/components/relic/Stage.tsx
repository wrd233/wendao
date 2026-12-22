import { isStock } from '../../data/natalCraft/lifetimeGrowth/templates';
import {ActionForgeButton,GameSlotGrid,JadeReading,JadeCard,JadePopover,StatDeltaRow} from '../gameUi';
import { relicCombatForm } from '../../engine/combat/combatForm';
import { gearRefiningUnlocked } from '../../engine/progressionUnlocks';
import { useVisitedAssets } from '../layout/useVisitedAssets';
import { BridgeView } from '../BridgeView';
import { available } from '../bridge28';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { inkSynth } from '../../audio/inkSynth';
import { qualityWays24, trainingPrice24 } from '../../engine/natalCraft/growth/training';
import { readFittedBuild } from '../../engine/natalCraft/combat/fitted';
import { originalGrade } from '../../engine/natalCraft/growth';
import { Annals, Horizon, Debit, type Moment } from './Annals';
import { Portrait } from './Portrait';
import { witness } from '../layout/lessonBridge';
import { CARRIERS } from '../../engine/natalCraft/combat/carriers';
import { useWorldStore } from '../../store/worldStore';
import * as api from '../../store/natalCraft';

import { ItemMark } from '../ItemMark';
import { useOpening, patchOpening } from '../opening';
import { Smith, bodyTrait } from './Smith';
import { Forge, describeShape } from './Forge';
import { Duel } from './Duel';
import { nameOf, mark as originalMark, stateOf, source, scenario, herbs, explain, type Match, type Piece } from './reading';
import { SpotlightCoach } from '../swordDeck/SpotlightCoach';
import { journey } from '../journeySession';
import { useSceneUi } from '../layout/SceneUi';
import './stage.css';
type Quote = Extract<ReturnType<typeof api.previewOriginalAction23>, { ok: true }>;
const ThreeWays=lazy(()=>import('./ThreeWays'));
const Routes=lazy(()=>import('./Routes'));
const Custody=lazy(()=>import('./Routes').then(m=>({default:m.Custody})));
type Page = '归鞘' | '温养' | '器传' | '自由炼器' | '立契' | '雷痕';
const labels = { 温养:'锋芒', 归鞘:'形态', 雷痕:'铭纹', 器传:'器传' };
type Root = keyof typeof labels;
const evolution = {
  flying_sword: ['御剑', '照水往返', '双锋折影', '万剑织阵', '回剑分出两道侧弧，同敌只受一击'],
  heavy_melee: ['斩岳', '重锋扫劈', '镇山护反', '山河镇域', '重劈命中后护身一秒，减伤 35%，反震一次'],
};
function Ladder({ species, ready }: { species: string; ready: boolean }) {
  const form = relicCombatForm(species);
  if (form !== 'flying_sword' && form !== 'heavy_melee') return null;
  const [name, first, second, third, skill] = evolution[form];
  return <div className="edge-card" aria-label="兵形进化">
    <small>{name} · 潮涌多波战</small>
    <ol><li aria-current={!ready}>一阶 · {first}</li>
      <li aria-current={ready}>二阶 · {second}<small>{ready ? '筑基已解' : '筑基解锁'}</small></li>
      <li>三阶 · {third}<small>待启</small></li></ol>
    <span>{skill}</span>
  </div>;
}
const grade = (x:Piece) => (['rare','epic','mythic','immortal'] as const)[originalGrade(x)];
const seal = (o: Piece) =>
  ['◈', '◇', '✧', '◉', '❖'][Array.from(o.id).reduce((h, v) => h + v.charCodeAt(0), 0) % 5];
const bamboo = 'relic_wooden_sword';
export default function Stage({ inspect, climb }: { inspect: (id: string) => void; climb: () => void }) {
  const { sheet, guide, memory, followGuide, openSheet } = useSceneUi();
  useVisitedAssets();
  const [hunting,hunt]=useState(false);
  const [coach, teach] = useState(false);
  useEffect(() => {
    if (!coach || sheet || guide) return;
    const skip = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        teach(false);
      }
    };
    window.addEventListener('keydown', skip, true);
    return () => window.removeEventListener('keydown', skip, true);
  }, [coach, sheet, guide]);
  const state = useWorldStore();
  const book = api.listOriginals23();
  const incoming = useOpening().inspectId;
  const [choice, pick] = useState<string|undefined>(()=>memory.current.get('exact-original') as string|undefined);
  useEffect(()=>{memory.current.delete('exact-original')},[memory]);
  useEffect(() => {
    if (incoming) {
      const options = book.items.filter((x) => x.species === incoming);
      pick(options.find((x) => Object.values(book.slots).includes(x.id))?.id ?? (options.length===1 ? options[0].id : undefined));
      if(options.length>1)say('同名器有多件，请按印记核对原件。');
      patchOpening({ inspectId: undefined });
    }
  }, [incoming]);
  const current = book.items.find((x) => x.id === book.slots.weapon);
  const o =
    book.items.find((x) => x.id === (choice ?? book.contract)) ??
    current ??
    book.items.find((x) => x.nativeSlot === 'weapon' && stateOf(x) === '真品') ??
    book.items[0];
  const [page, turn] = useState<Page>(incoming || choice ? '归鞘' : '温养'),
    [note, say] = useState(''),
    [title, write] = useState('');
  const [draft, keepDraft] = useState<Extract<api.OriginalAction23, { type: 'forge' }>>();
  const [deal, set] = useState<{ label: string; a: api.OriginalAction23; q: Quote }>();
  const [flash, shine] = useState('');
  const [pulse, bumpPulse] = useState(0);
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => shine(''), 1600);
    return () => clearTimeout(timer);
  }, [flash, pulse]);
  const [floor, chooseFloor] = useState<number>();
  const [match, show] = useState<Match>();
  const [bill, billFor] = useState<api.CraftDebit24 | null>(null);
  const [moment, replay] = useState<Moment>();
  const last = useRef({ id: o?.id, n: o?.scars.length ?? 0 });
  useEffect(() => {
    const n = o?.scars.length ?? 0;
    if (last.current.id === o?.id && n > last.current.n) replay('渡劫');
    last.current = { id: o?.id, n };
  }, [o?.id, o?.scars.length]);
  useEffect(() => {
    if (!moment) return;
    const t = setTimeout(() => replay(undefined), 2700);
    return () => clearTimeout(t);
  }, [moment]);
  const pane = useRef<HTMLElement>(null);
  const returnTo = useRef<string|undefined>(undefined);

  useLayoutEffect(() => {
    if (pane.current) pane.current.scrollTop = 0;
    if (!deal && returnTo.current) {
      const hall=pane.current?.parentElement;
      const trigger=hall?.querySelector<HTMLButtonElement>(returnTo.current);
      (trigger && !trigger.disabled ? trigger : hall?.querySelector<HTMLButtonElement>('nav [aria-pressed=true]'))?.focus({preventScroll:true});
      returnTo.current=undefined;
    }
  }, [page, deal, o?.id]);
  useEffect(
    () => () => {
      if (deal) api.cancelOriginalAction23(deal.q.ticket);
    },
    [deal],
  );
  useEffect(
    () => () => {
      if (match) api.cancelOriginalTrial23(match.trial);
    },
    [match],
  );
  useEffect(() => {
    if (!deal || sheet || guide) return;
    const cancelKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.repeat || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      set(undefined);
      show(undefined);
      say('');
    };
    window.addEventListener('keydown', cancelKey, true);
    pane.current?.parentElement?.querySelector<HTMLButtonElement>('button[data-cancel]')?.focus({ preventScroll: true });
    return () => window.removeEventListener('keydown', cancelKey, true);
  }, [deal, sheet, guide]);
  useEffect(() => {
    if (guide?.anchor === 'forge-trial') turn('自由炼器');
    else if (incoming || guide?.anchor === 'gear-inspect') turn('归鞘');
  }, [guide, incoming]);
  if (!o) return <p>阁中尚无藏品。</p>;
  const { id, species, scars } = o;
  const worn = Object.values(book.slots).includes(id),
    bound = book.contract === id,
    owned = stateOf(o) === '真品';
  const inBattle = o.installed && readFittedBuild(state)?.objectId === id;
  const distinct = book.items.filter((x) => x.species === species && stateOf(x) === '真品').length <= 1;
  const mark = (piece: Piece) => originalMark(piece) === '旧藏' && piece.species === bamboo &&
    state.realmIndex < 2 && !state.reincarnationCount && !state.ascensionCount && !piece.bonded && !piece.scars.length ? '初佩' : originalMark(piece);
  const identity = (x: Piece) => nameOf(x) + ' · ' + mark(x);
  const find = (k?: string | null) => {
    const x = book.items.find((y) => y.id === k);
    return x ? identity(x) : '空';
  };
  const open = (p: Page) => {
    teach(p==='立契' && !book.contract && !state.ascensionCount && !state.reincarnationCount &&
      state.realmIndex>=2 && state.realmIndex<=3 && o.used>0 && !o.bonded && !book.items.some(x=>x.bonded));
    replay(undefined);
    billFor(null);
    if (p !== '自由炼器') keepDraft(undefined);
    turn(p);
    set(undefined);
    show(undefined);
    say('');
  };
  function choose(x: Piece) {
    open('归鞘');
    shine('');
    hunt(false);
    pick(x.id);
    write('');
    inkSynth.play({ kind: 'draw' });
  }
  function quote(label: string, a: api.OriginalAction23) {
    const q = api.previewOriginalAction23(a);
    if (!q.ok) {
      say(explain(q.reason));
      return;
    }
    if (a.type === 'life' && a.action.kind === 'equip') journey.bind()({ type: 'compare', id: species });
    teach(false);
    say('');
    if (a.type === 'forge') keepDraft(a);
    replay(undefined);
    returnTo.current = a.type==='growth' && a.action.kind==='enhance' ? '[data-relic-grow]'
      : a.type==='life' && a.action.kind==='equip' ? '[data-try-equip]' : 'nav [aria-pressed=true]';
    set({ q, label, a });
  }
  const life = (
    label: string,
    kind:
      | 'bind'
      | 'switch'
      | 'release'
      | 'renew'
      | 'lock'
      | 'unlock'
      | 'carry'
      | 'uncarry'
      | 'epoch'
      | 'unepoch'
      | 'unwear'
      | 'return'
      | 'reshape'
      | 'equip',
  ) => quote(label, { type: 'life', action: { kind, id } });
  const v = deal?.q.preview;
  const view = v && 'prior' in v ? v : null;
  const cost = view?.receipt?.cost;
  const cancel = () => {
    if (deal?.a.type === 'life' && deal.a.action.kind === 'equip')
      journey.bind()({ type: 'decision', id: species, choice: 'kept' });
    open(page);
  };
  const trial = () => {
    if (!deal) return;
    const m = api.beginOriginalTrial23(scenario(floor), deal.q.ticket);
    if (m.ok) {
      show(m);
      say('');
    } else say(explain(m.reason));
  };
  function commit() {
    if (!deal) return;
    if (
      match &&
      (JSON.stringify(scenario(floor).plan) !== JSON.stringify(match.encounter.plan) ||
        !api.recheckOriginalTrial23(match.trial, 'before').ok)
    ) {
      open(page);
      say('开局已变，请重新试战。');
      return;
    }
    const { ticket } = deal.q;
    const r = witness(
      deal.a.type === 'growth' && deal.a.action.kind === 'enhance'
        ? 'grow'
        : deal.a.type === 'life' && ['bind', 'renew', 'switch'].includes(deal.a.action.kind)
          ? 'contract'
          : null,
      id,
      () => api.commitOriginalAction23(ticket, { deliberate: true }),
    );
    open(page === '立契' && r.ok ? '归鞘' : page);
    if (!r.ok || r.duplicate) {
      say(r.ok ? '已经办过了。' : explain(r.reason));
      return;
    }
    const paid = api.readOriginalDebit24(ticket);
    billFor(paid);
    if (paid?.action === 'enhance') {
      shine((worn?'':'佩戴后/')+(o.nativeSlot==='armor'?'守势':'攻势')+' +1.8% ▲');
      if (!o.enhance) replay('砺刃');
    }
    if (paid && ['bind', 'switch', 'renew'].includes(paid.action) && !o.bonded) replay('结契');
    if (deal.a.type === 'life' && deal.a.action.kind === 'equip') {
      journey.bind()({ type: 'decision', id: species, choice: 'equipped' });
      patchOpening({ gear: { id: species, comparison: 'equipped' } });
    }
    if (deal.a.type === 'forge') keepDraft(undefined);
    const changed = match && !api.recheckOriginalTrial23(match.trial, 'after').ok;
    inkSynth.play({ kind: 'draw' });
    if(deal.a.type==='study'){
      say(deal.a.action.kind==='unfit'?'已换回原招。学过的招式仍在。':'借招已入器。原件仍在，可换回原招。');
      return;
    }
    if (r.receipt?.action === 'smith') {
      say(
        r.receipt.target
          ? '新器入袋 · ' + bodyTrait(species,r.receipt.trait ?? 'ordinary',r.receipt.aspect27)
          : '新坯化为器魄 ' + r.receipt.essenceReturned,
      );
      return;
    }
    say(
      changed
        ? '已生效，开局有变，请重新推演。'
        : page === '立契' && deal.a.type === 'life' && deal.a.action.kind !== 'release'
          ? '契印已成。下一次过劫，带它同行。'
          : paid?.action === 'enhance' && r.receipt?.after
            ? '强化至 ' +
              r.receipt.after +
              ' 重 · ' +
              (o.nativeSlot === 'armor' ? '守势' : '攻势') +
              '再添 1.8%'
            : deal.label + ' · 已成',
    );
  }
  const primary = () => (!owned ? open('器传') : worn ? open('温养') : life('换上', 'equip'));
  const lives = state.lives;
  const pupil =
    lives &&
    [...lives.students, ...lives.history.flatMap((h) => h.students)].find(
      (p) =>
        (o.owner === 'pupil:' + p.id && (p.gift?.originalId === id || id === 'gift:' + p.gift?.uid)) ||
        (o.owner === 'self' && o.holder === 'pupil:' + p.id),
    );
  const fresh = owned && scars.some((s) => s.choice === 'open');
  const supports = Object.hasOwn(CARRIERS, species);
  const advanced = state.realmIndex >= 2 || !!book.contract ||
    book.items.some(x => x.bonded || x.scars.length || x.installed || x.forge || x.form !== x.species);
  const core = gearRefiningUnlocked(state);
  const etched = core || !!state.pendingRelicRoll || Object.keys(state.relicAffixes).length > 0 ||
    book.items.some(x => x.scars.length || x.affixes || x.lockedAffix !== undefined);
  const canShape = supports && owned && (core || state.realmIndex >= 2 || !!o.installed || !!o.forge || o.form !== species);
  const root = page === '自由炼器' ? '归鞘' : page === '立契' ? '器传' : page;
  const tabs: Root[] = ['温养', '归鞘'];
  if (etched) tabs.push('雷痕');
  if (advanced || !owned || root === '器传') tabs.push('器传');
  function quickEnhance() {
    const action: api.OriginalAction23 = { type: 'growth', action: { kind: 'enhance', objectId: id } };
    const q = api.previewOriginalAction23(action);
    if (!q.ok) {
      say(explain(q.reason));
      return;
    }
    teach(false);
    say('');
    const r = witness('grow', id, () => api.commitOriginalAction23(q.ticket, { deliberate: true }));
    if (!r.ok || r.duplicate) {
      say(r.ok ? '已经办过了。' : explain(r.reason));
      return;
    }
    const paid = api.readOriginalDebit24(q.ticket);
    billFor(paid);
    const nextLevel = r.receipt?.after ?? level + 1;
    shine((worn ? '' : '佩戴后/') + (o.nativeSlot === 'armor' ? '守势' : '攻势') + ' +1.8% ▲');
    bumpPulse((n) => n + 1);
    if (!o.enhance) replay('砺刃');
    inkSynth.play({ kind: 'draw' });
    say('强化至 ' + nextLevel + ' 重 · ' + (o.nativeSlot === 'armor' ? '守势' : '攻势') + '再添 1.8%');
  }
  const level = o.enhance ?? 0;
  const price=trainingPrice24('enhance',level+1).stones;
  const boost=level*1.8+(o.quality??0)*7;
  const trialFloor=deal && state.bestTowerWave>0 ? scenario().floor : 0;
  const actions=<div className="ui-bar">
    {deal ? <>
      <ActionForgeButton data-cancel tone="jade" onClick={cancel}>取消</ActionForgeButton>
      <ActionForgeButton className="ui-ready" data-relic-confirm data-confirm onClick={commit}>
        {deal.a.type==='growth' && deal.a.action.kind==='reclaim'?'确认永久化去':page==='立契'?'落印':'确认'}
      </ActionForgeButton>
    </> : <>
      <ActionForgeButton tone="jade" data-try-equip disabled={worn} onClick={primary}>{!owned?'查器传':worn?'已佩戴':o.nativeSlot==='weapon'?'换上此兵':'换上此物'}</ActionForgeButton>
      <ActionForgeButton className="main" data-quick-growth data-relic-grow disabled={!owned||level>=5||!book.canWrite}
        affordable={level>=5||state.spiritStones>=price}
        cost={level<5&&owned?(state.spiritStones<price?'缺 '+Math.ceil(price-state.spiritStones):<><ItemMark id="spiritStones" size={15}/>{price}</>):undefined}
        onClick={quickEnhance}>
        {level>=5?'强化已满':'强化'}
      </ActionForgeButton>
    </>}
  </div>;
  const quoteBody=deal&&v&&<>
            <h3>
              {deal.label} · {mark(o)==='旧藏'?nameOf(o):mark(o)}
            </h3>
            {view &&
              book.allowedSlots.map(
                (slot) =>
                  view.slotsBefore[slot] !== view.slotsAfter[slot] && (
                    <p key={slot}>
                      {find(view.slotsBefore[slot])} → {find(view.slotsAfter[slot])}
                    </p>
                  ),
              )}
            {view && view.contractBefore !== view.contractAfter && (
              <p>
                本命　{find(view.contractBefore)} → {find(view.contractAfter)}。
                {view.contractBefore && '旧契上的雷痕可能无法再反悔。'}
              </p>
            )}
            {view?.receipt?.after != null && (
              <p>
                {view.receipt.before} → {view.receipt.after}
              </p>
            )}
            {view?.forge && (
              <p>
                {describeShape(view.forge.shape)} ·{' '}
                {view.forge.sources.length
                  ? view.forge.sources
                      .map((k) => '第' + (scars.findIndex((s) => s.id === k) + 1) + '痕')
                      .join('、')
                  : '不引雷'}
              </p>
            )}
            {deal.a.type === 'growth' && deal.a.action.kind === 'inscribe' && (
              <p>开炉即付费。亲手护持，挺过九雷才可成铭，失败不退。</p>
            )}
            {view?.receipt?.forfeited && <em>永久失去 {find(view.receipt.forfeited.id)}，无法换回。</em>}
            <p
              className={
                v.wallet.stones > 0 || v.wallet.essence > 0
                  ? 'refund'
                  : v.wallet.stones ||
                      v.wallet.essence ||
                      v.wallet.spirit ||
                      v.wallet.herbs.length ||
                      cost?.karma ||
                      cost?.fragments
                    ? 'price'
                    : undefined
              }
            >
              {[
                v.wallet.stones && '灵石 ' + (v.wallet.stones > 0 ? '+' : '') + v.wallet.stones,
                v.wallet.essence && '器魄 ' + (v.wallet.essence > 0 ? '+' : '') + v.wallet.essence,
                v.wallet.spirit && '神识 ' + v.wallet.spirit,
                herbs(v.wallet.herbs),
                cost?.karma && '心魔 −' + cost.karma,
                cost?.fragments && '碎片 −' + cost.fragments,
              ]
                .filter(Boolean)
                .join(' · ') || '不耗材料'}
            </p>
            {match && <Duel match={match} />}
            {!match &&
              (deal.a.type === 'forge' ||
                (deal.a.type === 'life' && deal.a.action.kind === 'equip') ||
                (deal.a.type === 'growth' && !['smith', 'inscribe', 'reclaim'].includes(deal.a.action.kind))) && (
                <>
                  <button onClick={trial}>同敌试战</button>
                  {state.bestTowerWave > 0 && (
                    <JadePopover title="试战层数" trigger={<>试战层数 · 第 {floor ?? trialFloor} 层</>}>
                      <div className="ui-tiles">{Array.from({length:trialFloor},(_,i)=>
                        <button key={i} aria-pressed={(floor??trialFloor)===i+1} onClick={()=>chooseFloor(i+1)}>第 {i+1} 层</button>)}</div>
                      <p>沿用当前兵形和托管设置。选层只影响推演。</p>
                    </JadePopover>
                  )}
                </>
              )}
  </>;
  return (
    <div
      className="zz"
      data-relic-id={id}
      data-slot={o.nativeSlot}
      data-moment={moment}
      data-phase={o.phase}
      data-coach-scope=""
      data-page={page}
      data-deal={!!deal}
      data-quoted={deal?.a.type === 'forge' ? 'forge' : deal?.a.action.kind}
    >
      {coach && !sheet && !guide && !deal && (
        <SpotlightCoach
          passive
          onSkip={()=>teach(false)}
          step={page}
          title={page === '归鞘' ? '认印寻器' : page}
          selector={page === '自由炼器' ? '[data-forge-preset="1"]' : page==='温养'||page==='归鞘'?'.zz .ui-bar .ui-action:not(:disabled)':'.zz section .main'}
          hint={
            page === '立契'
              ? '查看将替下的旧契。落印才会生效。'
              : page === '自由炼器'
                ? '选出手时机，再点试演。落锤才会扣料。'
                : page === '温养'
                  ? '先看报价。原物、代价核对无误后再确认。'
                  : '点亮处查看。试穿期间，原装仍在。'
          }
        />
      )}
      <div className="alcove" data-grade={grade(o)} data-flash={!!flash} data-pulse={pulse}>
        <div className="worn-strip">
        {(['weapon','artifact','armor','ornament'] as const).map((slot,i)=>{
          const x=book.items.find(item=>item.id===book.slots[slot]);
          return <button key={slot} disabled={!x||!!deal} aria-pressed={x?.id===id} onClick={()=>x&&choose(x)}>
            {['主兵','法器','防具','饰品'][i]}
            <small>{x?nameOf(x):book.allowedSlots.includes(slot)?'未佩':'未启'}</small>
          </button>
        })}
        </div>
        <div className="portrait-wrap" key={pulse ? 'p-' + pulse : 'p-0'}>
        <JadePopover title={nameOf(o)+' · 器物玉简'} trigger="ⓘ">
          <p>{stateOf(o)} · {source(o)} · {bodyTrait(species,o.innate,o.aspect27)}</p>
          <p>{o.stars} 星 · 强化 {level} 重 · 同行 {o.used} 次</p>
          <p>强化每重为{ o.nativeSlot==='armor'?'守势':'攻势'}添 1.8%，佩戴后生效。</p>
        </JadePopover>
        {flash&&<span key={pulse} className="ui-float" role="status">{flash}</span>}
        <button
          disabled={!!deal}
          className="blade"
          data-sign={seal(o)}
          aria-label={'读' + identity(o) + '器传'}
          onClick={() => open('器传')}
        >
          <span className="moon" />
          <Portrait o={o} bound={bound} />
          {o.aspect27 && <span className="aspect-inscription">{bodyTrait(species,'ordinary',o.aspect27)}</span>}
          <span className="stamp">
            {'★'.repeat(o.stars)} +{level}
          </span>
          {bound && <span className="votive">本命契</span>}
        </button>
        {moment && (
          <button className="memory" onClick={() => replay(undefined)} aria-label="跳过旧影">
            {moment === '砺刃'
              ? '初砺 · 锋芒新生'
              : moment === '结契'
                ? '契成 · 同行此世'
                : '同渡 · 劫痕入器'}{' '}
            <small>跳过</small>
          </button>
        )}
        </div>
        <StatDeltaRow rows={[{label: o.nativeSlot==='armor'?'守势':'攻势',before:boost,after:boost+(level<5&&owned?1.8:0),unit:'%',format:n=>n.toFixed(1)},
          {label:'强化',before:level,after:level+Number(level<5&&owned)}]}/>
      </div>
      <section ref={pane} data-local-scroll aria-label="器物" tabIndex={0}>
        {!deal && page!=='自由炼器' && page!=='立契' && <div className="armory-box" data-local-scroll>
          <GameSlotGrid label="换一件器物" columns={Math.max(1, book.items.length)} selected={id} onPick={key=>choose(book.items.find(x=>x.id===key)!)}
            items={book.items.map(x=>({id:x.id,name:nameOf(x),label:identity(x)+' +'+(x.enhance??0)+' '+stateOf(x)+' '+source(x)+(x.locked?' 锁':'')+(Object.values(book.slots).includes(x.id)?' 已佩':''),
              icon:<ItemMark id={x.species} name={nameOf(x)} size={36}/>,rank:grade(x),badge:(x.locked?'锁 ':'')+'+'+(x.enhance??0),
              short:distinct||x.species!==species?undefined:nameOf(x).slice(0,3)+'·'+mark(x).replace(/第 (\d+) 印/,'$1'),
              dot:Object.values(book.slots).includes(x.id)?'worn':undefined,attrs:{'data-original':x.id,'data-weapon':x.species}}))}/>
        </div>}
        <div className="stage-head">
          <h2>
            {nameOf(o)}
            {!advanced && owned && !deal && <button className="read-annals" onClick={() => open('器传')}>器传</button>}
            {page === '自由炼器' && !deal && <small> · {mark(o)}</small>}
          </h2>
          <p className="stage-meta num-tabular">
            {[
              stateOf(o) + (o.form !== o.species ? ' · 炉形' : ''),
              worn ? '已佩' : owned ? '在囊中' : '',
              bound ? '本命' : '',
              o.locked ? '已锁' : '',
              `${o.stars} 星 · 强化 ${level} 重` + (o.stars >= 5 ? ` · 精炼 ${o.refine} 阶` : ''),
            ].filter(Boolean).join(' · ')}
          </p>
        </div>
        {fresh && page !== '雷痕' && page !== '归鞘' && !deal && (
          <button onClick={() => open('雷痕')}>新痕入器，回看此劫</button>
        )}
        {note && <p className="stage-note" role="status">{note}</p>}
        {bill && !deal && <JadeReading title="本次收支"><Debit bill={bill}/></JadeReading>}
        {!book.canWrite && <p>出战、抉择或存档未就绪时，只可查看。</p>}
        {deal && v ? (guide?.course
          ? <div className="guided-quote" role="dialog" aria-label={deal.label}>{quoteBody}{actions}</div>
          : <JadeCard title={deal.label} onClose={cancel}>{quoteBody}{actions}</JadeCard>
        ) : (
          <>
            {/* GuidedPractice locates the first control in its layout effect, before a passive page change. */}
            {(root === '器传' || guide?.course === 'contract') && owned && advanced && <button data-relic-tab={page === '立契' ? '履历' : '立契'}
              onClick={() => open(page === '立契' ? '器传' : '立契')}>{page === '立契' ? '返回履历' : '本命立契'}</button>}
            {page === '归鞘' && (
              <>
                <Ladder species={species} ready={state.realmIndex >= 2}/>
                <div className="stage-sub-actions">
                  {(page === '归鞘' || (guide?.course === 'forge' && page !== '自由炼器')) && canShape &&
                    <button data-relic-tab="自由炼器" onClick={() => open('自由炼器')}>自由炼器</button>}
                  <button onClick={() => followGuide({ system:'gear', anchor:'gear-techniques', hint:'选择功法设为主修' })}>功法主修</button>
                  {core && <button onClick={() => followGuide({ system:'gear', anchor:'gear-sets', hint:'查看套装羁绊' })}>套装羁绊</button>}
                  {state.unlockedSystems.includes('combat') && (
                    <button data-gear="climb" onClick={climb}>
                      {!worn?'去锁妖塔':o.nativeSlot==='weapon'?'入塔试剑':'入塔试招'}
                    </button>
                  )}
                </div>
                <p className="stage-lore-line">
                  {[
                    source(o),
                    o.used > 0 ? '同行 ' + o.used + ' 次' : advanced && owned && !bound ? '尚未立契' : '',
                    scars.length ? '留痕 ' + scars.length + ' 道' : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {o.phase==='projection' && <p>随你渡过轮回，尚是虚影。修为渐长，原身会醒来。</p>}
                {o.phase==='absent' && <button onClick={()=>{open('器传');hunt(true)}}>循旧印寻器</button>}
                <Horizon o={o} worn={worn} />
                {o.study26?.fitted && <button data-unfit onClick={()=>quote('换回原招，已付花费不退',{type:'study',action:{kind:'unfit',objectId:id}})}>换回原招</button>}
                {o.installed && (
                  <small>
                    {o.installed.shape.payload === 'native'
                      ? '守本招'
                      : '取雷 ' + o.installed.sources.length + ' 道'}{' '}
                    · 分枝 {o.installed.shape.branches}
                    {o.installed.shape.tether ? ' · 牵引' : ''}
                    {inBattle ? ' · 入塔生效' : ' · 未出战'}
                  </small>
                )}
                {fresh && <button onClick={() => open('雷痕')}>新添雷痕</button>}
              </>
            )}
            {page !== '归鞘' && guide?.course === 'forge' && page !== '自由炼器' && canShape &&
              <button data-relic-tab="自由炼器" onClick={() => open('自由炼器')}>自由炼器</button>}
            {page === '温养' && (
              <>
                {owned && <>
                    <div className="stage-wallet num-tabular">
                      <span><ItemMark id="spiritStones" size={14}/>灵石 {Math.floor(state.spiritStones)}</span>
                      <span><ItemMark id="relicEssence" size={14}/>器魄 {state.relicEssence}</span>
                      <span>器灵修为 {o.spirit}</span>
                    </div>
                    {o.phase==='projection' && <p>随你渡过轮回，尚是虚影。修为渐长，原身会醒来。</p>}
                {o.phase==='absent' && <button onClick={()=>{open('器传');hunt(true)}}>循旧印寻器</button>}
                <Horizon o={o} worn={worn} />
                {o.study26?.fitted && <button data-unfit onClick={()=>quote('换回原招，已付花费不退',{type:'study',action:{kind:'unfit',objectId:id}})}>换回原招</button>}
                    <div className="stage-sub-actions">
                    {(
                      [
                        'star',
                        'refine',
                        'quality',
                        'consecrate',
                        'allocate-star',
                        'allocate-refine',
                      ] as const
                    ).map((kind) => {
                      const label = {
                        enhance: '强化',
                        star: '升星',
                        refine: '精炼',
                        quality: '升品',
                        consecrate: '祭炼',
                        'allocate-star': '领取旧星',
                        'allocate-refine': '领取旧炼度',
                      }[kind];
                      if (
                        (kind === 'refine' && o.stars < 5) ||
                        (kind === 'quality' && (!qualityWays24(o).length || originalGrade(o) >= 3)) ||
                        (kind === 'star' && o.stars >= 5) ||
                        (kind === 'consecrate' && !bound) ||
                        (kind === 'allocate-star' && !book.legacyTraining.stars[species]) ||
                        (kind === 'allocate-refine' && !book.legacyTraining.refinement[species])
                      )
                        return null;
                      return (
                        <button
                          key={kind}
                          onClick={() => quote(label, { type: 'growth', action: { kind, objectId: id } })}
                        >
                          {label}
                        </button>
                      );
                    })}
                    {core && <button onClick={() => openSheet('gear:dissolve-idle')}>闲置炼魄</button>}
                    <button
                      onClick={() =>
                        quote('另铸青竹剑', {
                          type: 'growth',
                          action: { kind: 'smith', species: bamboo, method: 'plain', keep: 'all' },
                        })
                      }
                    >
                      另铸青竹剑
                    </button>
                    {worn && state.unlockedSystems.includes('combat') && <button data-gear="climb" onClick={climb}>入塔试剑</button>}
                    </div>
                    <div className="stage-jade-row">
                    {book.items.some((x) => x.species === species && x.id !== id) && (
                      <JadePopover title="化去同名器，少耗器魄">
                        {book.items
                          .filter((x) => x.species === species && x.id !== id)
                          .map((x) => (
                            <button
                              key={x.id}
                              onClick={() =>
                                quote(o.stars < 5 ? '升星' : '精炼', {
                                  type: 'growth',
                                  action: {
                                    kind: o.stars < 5 ? 'star' : 'refine',
                                    objectId: id,
                                    donor: x.id,
                                  },
                                })
                              }
                            >
                              化去 {identity(x)} · {stateOf(x)}
                            </button>
                          ))}
                      </JadePopover>
                    )}
                    <JadePopover title="养成花费与出处">
                      {o.stars < 5 ? (
                        <p>
                          升至 {o.stars + 1} 星需灵石 {12 * (o.stars + 1)}、器魄 {3 * (o.stars + 1)}。
                        </p>
                      ) : (
                        <p>
                          精炼下一阶需灵石 {5 + 4 * (o.refine + 1)}、器魄 {4 + 2 * (o.refine + 1)}。
                        </p>
                      )}
                      <p>
                        入塔可得灵石和灵草。闲置法宝可在换装与功法中炼为器魄。佩戴后出战，器灵修为随之增长。
                      </p>
                      <p>
                        筑基并携它实战后，满足任一条件可升品。四星、强化四重、器灵三阶，或三星且强化二重。每品为
                        {o.nativeSlot === 'armor' ? '守势' : '攻势'}添 7%。
                      </p>
                    </JadePopover>
                    <JadePopover title="铭文与器灵">
                      {(['silver', 'violet', 'karmic'] as const).map((tier) => (
                        <button
                          key={tier}
                          onClick={() =>
                            quote('开炉铭刻', {
                              type: 'growth',
                              action: {
                                kind: 'inscribe',
                                tier,
                                payment: tier === 'karmic' ? 'karma' : 'stones',
                                objectId: id,
                              },
                            })
                          }
                        >
                          {{ silver: '银', violet: '紫', karmic: '业' }[tier]}纹
                        </button>
                      ))}
                      {!etched && distinct ? (
                        <button onClick={() => inspect(species)}>器灵详情</button>
                      ) : !distinct && (
                        <p>同名多件，无法指定原物的洗练已暂停。</p>
                      )}
                    </JadePopover>
                    {isStock(species) && <JadeReading title="选材另铸"><Smith key={id} o={o} quote={quote}/></JadeReading>}
                    </div>
                  </>
                }
                {!owned && <div className="stage-sub-actions">
                  <button
                    onClick={() =>
                      quote('另铸青竹剑', {
                        type: 'growth',
                        action: { kind: 'smith', species: bamboo, method: 'plain', keep: 'all' },
                      })
                    }
                  >
                    另铸青竹剑
                  </button>
                </div>}
              </>
            )}
            {page === '立契' && (
              <>
                <div className="oath">以此身　伴此器</div>
                <p>{bound ? '契印相连。卸下可留契，解契则止。' : (state.realmIndex<2?'还需修至筑基。':!o.used?'还需携这件原物出战一次。':'已可请契。')+'日后可解契或改契，卸下仍留契。'} </p>
                <button
                  className="main"
                  data-relic-bind={!bound && !book.contract ? true : undefined}
                  onClick={() =>
                    life(
                      bound ? '解除本命' : book.contract ? '改契' : '立契',
                      bound ? 'release' : book.contract ? 'switch' : o.bonded ? 'renew' : 'bind',
                    )
                  }
                >
                  {bound ? '解除本命' : book.contract ? '改契' : '与此器立契'}
                </button>
              </>
            )}
            {page === '器传' && (
              <>
                <p>
                  {bodyTrait(species,o.innate,o.aspect27)} · {o.stars} 星 {o.quality ? ' · 升品 ' + o.quality + ' 次' : ''}
                </p>
                <p>
                  {mark(o)}
                  {o.used > 0 ? '，与你同行 ' + o.used + ' 次。' : ''}
                  {o.bonded && !bound ? '曾结本命契。' : ''}
                  {scars.length ? '留痕 ' + scars.length + ' 道。' : ''}
                </p>
                {available('B') && (['item','compare','vault','legacy'] as const).map(view=>
                  <JadeReading key={view} title={{item:'观器',compare:'试招',vault:'保管',legacy:'前尘'}[view]}><BridgeView q={{view,objectId:id}} onSelect={key=>{const x=book.items.find(i=>i.id===key);if(x)choose(x)}}/></JadeReading>)}
                <JadeReading key={moment} title="器身与旧影"><Annals key={id} o={o} replay={replay}/></JadeReading>
                <button onClick={()=>open('归鞘')}>回看{nameOf(o)} · {mark(o)}</button>
                <button aria-expanded={hunting} onClick={()=>hunt(!hunting)}>{hunting?'收起详录':'寻器与余位'}</button>
                <Suspense fallback={<p>正翻阅器谱…</p>}>
                  {hunting && available('A') && <JadeReading title="寻宝"><BridgeView q={{view:'hunt',objectId:id}}/></JadeReading>}
                  {hunting && <Routes piece={o}/>}
                  {owned && <JadeReading title="保管与化去"><Custody piece={o} quote={quote}/></JadeReading>}
                  {owned && !worn && current && <JadeReading title="同敌再试与借招"><ThreeWays floor={scenario().floor} keeper={current} source={o} quote={quote}/></JadeReading>}
                </Suspense>
                {pupil && (
                  <p>
                    {o.owner === 'self' ? '借给了' : '赠给了'}
                    {pupil.name}。{lives?.visits[pupil.id]?.met !== undefined && '后来，你们又见了一面。'}
                  </p>
                )}
                {owned && (
                  <>
                    <input
                      aria-label="题名"
                      placeholder="为它题名"
                      value={title}
                      onChange={(e) => write(e.target.value)}
                    />
                    <button
                      onClick={() =>
                        quote('题名为「' + title + '」', {
                          type: 'life',
                          action: { kind: 'rename', id, name: title },
                        })
                      }
                    >
                      题名
                    </button>
                    <button onClick={() => life(o.locked ? '解锁' : '锁定', o.locked ? 'unlock' : 'lock')}>
                      {o.locked ? '解锁' : '锁定'}
                    </button>
                    {worn && <button onClick={() => life('卸下', 'unwear')}>卸下</button>}
                    <JadePopover title="传承与师徒">
                      {(['carry', 'uncarry', 'epoch', 'unepoch', 'reshape'] as const).map((k) => {
                        const label = {
                          carry: '带入来世',
                          uncarry: '取消携带',
                          epoch: '传入下纪元',
                          unepoch: '取消纪元传承',
                          reshape: '改变形体，卸下并清除招式',
                        }[k];
                        return (
                          <button key={k} onClick={() => life(label, k)}>
                            {label}
                          </button>
                        );
                      })}
                      {state.lives?.students.map((s, i) => (
                        <p key={s.id}>
                          弟子 {i + 1} · {s.name}
                          {(['lend', 'gift'] as const).map((kind) => {
                            const label = kind === 'lend' ? '借出' : '赠予，失去所有权';
                            return (
                              <button
                                key={kind}
                                onClick={() =>
                                  quote(label + ' · ' + s.name, {
                                    type: 'life',
                                    action: { id, kind, to: s.id },
                                  })
                                }
                              >
                                {label}
                              </button>
                            );
                          })}
                        </p>
                      ))}
                    </JadePopover>
                  </>
                )}
                {o.holder?.startsWith('pupil:') && o.owner === 'self' && (
                  <button onClick={() => life('收回', 'return')}>收回</button>
                )}
              </>
            )}
            {page === '雷痕' && (
              <>
                {owned && distinct && <button className="main" onClick={() => inspect(species)}>词条洗练与锁魂</button>}
                {!distinct && <p>同名多件，无法指定原物的洗练已暂停。</p>}
                {state.pendingRelicRoll && <button onClick={() => inspect(state.pendingRelicRoll!.relicId)}>待定洗练</button>}
                {available('B') && <JadeReading title="炼雷"><BridgeView q={{view:"thunder",objectId:id}}/></JadeReading>}
                <p>同一真身跨世共九次机缘。暂缓占一次，舍弃不补。</p>
                {scars.length > 0 && (
                  <JadePopover title="何时还能反悔？">
                    <p>
                      新劫到来前，可以改主意。已入招的雷意要先卸下，改契也可能封存旧痕。反悔能退多少，看确认时的回账。
                    </p>
                  </JadePopover>
                )}
                {scars.map((s, i) => (
                  <article key={s.id}>
                    第 {s.life} 世 · 第 {i + 1} 痕 ·{' '}
                    {{ breakthrough: '破境', refinery: '炼器', ascension: '飞升' }[s.kind]} ·{' '}
                    {{ later: '暂缓', taken: '已取', open: '未决', declined: '已舍' }[s.choice]}
                    <div>
                      {(['take', 'defer', 'decline', 'undo'] as const).map((k) => {
                        if (
                          (s.choice === 'open' || s.choice === 'later') === (k === 'undo') ||
                          (k === 'defer' && s.choice === 'later')
                        )
                          return null;
                        const label = { take: '炼化', defer: '暂缓', decline: '舍弃', undo: '反悔' }[k];
                        return (
                          <button
                            key={k}
                            onClick={() =>
                              quote(label + '第' + (i + 1) + '痕', {
                                type: 'life',
                                action: { kind: k, id, rite: s.id },
                              })
                            }
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </article>
                ))}
              </>
            )}
            {page === '自由炼器' && supports && (
              <Forge key={id} o={o} draft={draft?.id === id ? draft : undefined} quote={quote} />
            )}
          </>
        )}
        {!deal && <div className="relic-help">
          {owned && page !== '器传' && page !== '雷痕' && (
            <button aria-label="重看本步指引" onClick={() => teach(!coach)}>
              {coach ? '跳过' : '问道'}
            </button>
          )}
          {owned && distinct && (
            <button
              data-guide="gear-inspect"
              onClick={() => (distinct && owned ? inspect(species) : open('器传'))}
            >
              详情
            </button>
          )}
        </div>}
      </section>
      {!deal && actions}
      {!deal && (
        <nav className="ui-tabs" data-local-scroll aria-label="器物页签">
          {tabs.map(t => (
            <button data-relic-tab={t} aria-pressed={root === t} key={t} onClick={() => open(t)}>
              {labels[t]}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
