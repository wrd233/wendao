/** Opt-in scene contract. Do not import from the startup store, save or app shell. */
import { nextAction, type NextDecision } from '../../engine/nextAction';
import { isBattleActive } from '../../engine/combat/battleActivity';
import { offlineReturnFacts } from '../../engine/offlineReturnEngine';
import { readTowerSettlement } from '../../engine/lootReceipt';
import { body23, readLifetime } from '../../engine/natalCraft/lifetime/core';
import { readOpening28 } from '../../engine/journeyGuidance/opening28';
import { readCoach28, prepareCoach28 } from '../../engine/journeyGuidance/coach28';
import type { OnboardingEvents } from '../../engine/onboardingProgress';
import type { useGameStore } from '../useGameStore';
import { hasIssuedTower23 } from '../towerActions';
import { readAcceptedTower28 } from './accepted28';
import { readHuntRoutes28, actHuntRoute28 } from './routes28';

export type View28 = 'next' | 'hunt' | 'after' | 'coach';
export type Query28 = { view: View28; objectId?: string; floor?: number; eventId?: string; cursor?: string };
export type Action28 = { id: string; kind: 'navigate' | 'track' | 'retry'; enabled: boolean; reason?: string; confirm?: boolean };
export type Facts28 = Record<string, string | number | boolean>;
export type Row28 = { id: string; kind: 'next' | 'source' | 'reward' | 'coach'; objectId?: string; itemId?: string; floor?: number; facts: Facts28; actions: Action28[] };
export type Read28 = { revision: string; rows: Row28[]; nextCursor?: string };
export type Command28 = { q: Query28; revision: string; rowId: string; actionId: string; confirmed?: boolean };
type Answer28 = { ok: boolean; reason?: string; target?: string; guide?: string; objectId?: string; floor?: number };
type Host = Pick<typeof useGameStore, 'getState' | 'subscribe'>;
type State = ReturnType<Host['getState']>;
type Accepted = NonNullable<ReturnType<typeof readAcceptedTower28>>;
type Page28 = { rows: Row28[]; scope?: string; nextCursor?: string };
const deny = (reason: string): Answer28 => ({ok:false, reason});
const actor = (s: State) => [s.saveEpoch,s.reincarnationCount,s.ascensionCount].join(':');

function queryOK(q: Query28) {
  return q && ['next', 'hunt', 'after', 'coach'].includes(q.view) &&
    (['objectId','eventId','cursor'] as const).every(k => q[k] === undefined || (typeof q[k] === 'string' && q[k]!.length > 0 && q[k]!.length <= 240)) &&
    (q.floor === undefined || (Number.isSafeInteger(q.floor) && q.floor > 0));
}

function blocked(s: State, allowReturn = false): string | null {
  if (s.saveStatus !== 'ready') return 'save-not-ready';
  if (isBattleActive() || hasIssuedTower23(s)) return 'battle-in-progress';
  if (s.pendingDestinyChoices.length || s.tribulation || s.tribulationResult ||
      s.refiningTrial || s.refiningResult || s.ascensionTrial || s.ascensionResult ||
      s.realmCelebration || (!allowReturn && s.pendingOfflineSummary)) return 'local-owner';
  return null;
}

function availableAction(id: string, kind: Action28['kind'], reason: string | null = null): Action28 {
  return { id,kind,enabled:!reason,...reason&&{reason} };
}

function nextRow(d: NextDecision, other: Facts28 = {}, item?: {itemId?: string;objectId?: string}): Row28 {
  const entity = d.entityId ?? ('id' in d.target ? d.target.id : undefined);
  const objectId = item?.itemId ? item.objectId : entity;
  const id = ['next', d.target.kind, 'id' in d.target ? d.target.id : 'primary', objectId ?? entity ?? '-'].join(':');
  const target = d.system ?? (d.sheet || d.status === 'wait' ? 'shell:story' : null);
  const guide = d.anchor ?? (d.sheet==='combat:prepare'&&d.entityId?'kit-compare-'+d.entityId:null);
  const facts: Facts28 = { ...other, reason:d.reason, status:d.status,
    available:d.status !== 'complete' && target !== null,
    needsInspection:d.needsInspection, needsConfirmation:d.needsConfirmation,
    ...(target && {target}), ...(guide && {guide}), ...(d.sheet && {sheet:d.sheet}),
    ...(d.progress && {count:d.progress.current, required:d.progress.required, gap:d.progress.gap}),
    ...(d.requirement && {requirement:d.requirement.id}),
    ...(d.control && {controlAttribute:d.control.attribute,
      controlValue:d.control.value,...'forRelic' in d.control && {controlFor:d.control.forRelic}})
  };
  return {id,kind:'next',...(objectId && {objectId}),...(item?.itemId&&{itemId:item.itemId}),facts,
    actions:target ? [availableAction(id+':navigate','navigate',d.status==='complete'?'already-settled':null)] : []};
}

function towerAfter(s: State, a: Accepted, q: Query28): Row28[] {
  const floor = a.setup.floor;
  if ((q.eventId && q.eventId!==a.eventId) || (q.floor && q.floor!==floor)) return [];
  const receipt = readTowerSettlement(a.before,a.after,{floor,won:a.result.won});
  if (!receipt) return [];
  const previous = new Map(readLifetime(a.before).items.map(o=>[o.id,o]));
  const current = new Map(readLifetime(s).items.map(o=>[o.id,o]));
  const rows: Row28[] = [];
  for (const o of readLifetime(a.after).items) {
    if (!body23(o) || (previous.has(o.id) && body23(previous.get(o.id)!)) ||
        (q.objectId && q.objectId!==o.id && q.objectId!==o.species)) continue;
    const owned = current.get(o.id), present = !!owned && body23(owned) && owned.owner==='self' && owned.holder==='self';
    const id = a.eventId+':original:'+o.id;
    const gear = s.unlockedSystems.includes('gear'), combat = s.unlockedSystems.includes('combat');
    const reason = !present?'original-not-held':gear||combat?null:'system-locked';
    rows.push({id,kind:'reward',objectId:o.id,itemId:o.species,floor,
      facts:{source:o.source,available:present,count:1,observed:previous.has(o.id)?'restored-original':'new-original',
        eventId:a.eventId,paid:true,...(gear?{target:'gear',guide:'gear-inspect'}:{target:'combat',sheet:'combat:prepare',guide:'kit-compare-'+o.species,
          controlAttribute:'data-kit-relic',controlValue:o.species}),...reason&&{reason}},
      actions:[availableAction(id+':navigate','navigate',reason)]});
  }
  if (q.objectId) return rows;
  return [
    {id:a.eventId,kind:'reward',floor,facts:{eventId:a.eventId,source:'tower',available:true,
      observed:a.result.won?'accepted-victory':'accepted-defeat',settled:true,ticks:a.result.ticks,hp:a.result.hp,
      target:'combat',guide:'tower-enter'},actions:[]},
    ...rows,
    ...receipt.leg.totals.filter(x=>Number.isFinite(x.delta) && x.delta!==0).map<Row28>(x=>({
      id:a.eventId+':'+x.kind+':'+x.id,kind:'reward',floor,facts:{source:'tower',observed:'settled-net',available:true,
        eventId:a.eventId,count:x.delta,unit:x.id,category:x.kind},actions:[]
    }))
  ];
}

function offlineAfter(s: State, q: Query28, opening: ReturnType<typeof readOpening28> | null): Page28 {
  if (q.eventId || q.floor || q.objectId || !s.pendingOfflineSummary) return {rows:[]};
  const report = offlineReturnFacts(s);
  if (!report.ledger) return {rows:[]};
  // This is the retained report, not a new action or a duplicate payout.
  const rows: Row28[] = report.ledger.net.map(x=>({id:'return:'+x.field,kind:'reward',facts:{
    source:'offline',available:true,observed:'recorded-net',count:x.delta,unit:x.field},actions:[]}));
  for (const x of report.events ?? []) {
    if (x.kind === 'tower-record') rows.push({id:'return:tower-record',kind:'reward',floor:x.to,
      facts:{source:x.origin,observed:x.kind,available:true,count:x.to-x.from,from:x.from,to:x.to},actions:[]});
  }
  // During the opening use precisely the same decision as the mountain after
  // the receipt closes; a claimable old step must not displace the current lesson.
  const sameOpening = opening?.decision?.target.kind==='opening' ? opening.decision : null;
  const d = sameOpening ?? nextAction(s,{source:'offline'}).primary;
  if (d && d.status!=='complete') rows.unshift(nextRow(d,{source:'offline',afterDismiss:true},sameOpening?opening??undefined:undefined));
  return {rows};
}

/** The second argument is an optional live observation from the existing tower
 * scene, not proposed save data. Without it, only authoritative facts are used.
 * All navigation is a handoff; it cannot launch a battle, pay, or grant an item. */
export function create28(host: Host, observation?: () => OnboardingEvents | undefined) {
  // A new browser page/importer must not accept a previous adapter's action
  // even if both stores began at epoch zero with identical persisted fields.
  const instance = globalThis.crypto.getRandomValues(new Uint32Array(4)).join('-');
  const get = () => host.getState();
  let inspecting = false;
  function project(s: State, q: Query28): Page28 {
    if (q.view==='hunt') {
      const p = readHuntRoutes28(s,q.objectId);
      return {rows:q.floor?p.rows.filter(r=>r.floor===q.floor):p.rows,scope:p.revision};
    }
    if (q.view==='after') {
      if (s.pendingOfflineSummary && !q.eventId) return offlineAfter(s,q,
        readOpening28({...s,pendingOfflineSummary:null},observation?.(),host.getState));
      const a = readAcceptedTower28(s);
      return {rows:a?towerAfter(s,a,q):[],scope:a?.eventId};
    }
    if (q.view==='coach') {
      const a = readAcceptedTower28(s);
      if (!a || a.result.won || (q.eventId && q.eventId!==a.eventId) || (q.floor && q.floor!==a.setup.floor)) return {rows:[]};
      const c = readCoach28(s,a);
      if (!c || q.objectId&&q.objectId!==c.objectId) return {rows:[]};
      const facts = {...c.facts,eventId:c.eventId,available:!!c.action};
      return {scope:c.eventId,rows:[{id:c.eventId,kind:'coach',floor:c.floor,...c.objectId&&{objectId:c.objectId},facts,actions:c.action ?
        [availableAction(c.eventId+':'+c.action,c.action==='retry'?'retry':'navigate')] : []}]};
    }
    const opening = readOpening28(s,observation?.(),host.getState);
    const d = opening.decision;
    if (!d || d.status==='complete') return {rows:[]};
    const r = nextRow(d,{phase:opening.phase,practiced:opening.practiced,...opening.surfaces},opening);
    return {rows:!q.objectId||q.objectId===r.objectId||q.objectId===r.itemId?[r]:[]};
  }
  function snapshot(s: State, q: Query28): Read28 {
    if (!queryOK(q)) return {revision:'invalid-query',rows:[]};
    const hold = blocked(s,q.view==='after'&&!!s.pendingOfflineSummary) ?? (q.view==='coach'&&inspecting?'busy':null);
    const page = project(s,q);
    const rows = page.rows.map(r => hold ? {...r,actions:r.actions.map(a=>({...a,enabled:false,reason:hold}))} : r);
    // Exact encoding avoids collisions. Bind the whole exposed offer set and
    // its hidden gate stamp without pings, writes or forcing a refresh on idle qi.
    const revision = JSON.stringify([instance,actor(s),q.view,q.objectId,q.floor,q.eventId,q.cursor,
      s.relicLifetime?.rev,hold,page.scope,rows]);
    return {revision,rows,...page.nextCursor&&{nextCursor:page.nextCursor}};
  }
  function read(q: Query28) {
    return snapshot(get(),q);
  }
  async function act(request: Command28): Promise<Answer28> {
    if (!request || !queryOK(request.q)) return deny('invalid-query');
    const {q,rowId,actionId,confirmed} = request;
    const s = get();
    if (q.view==='coach' && inspecting) return deny('busy');
    const hold = blocked(s,q.view==='after'&&!!s.pendingOfflineSummary);
    if (hold) return deny(hold);
    const now = snapshot(s,q);
    if (request.revision !== now.revision) return deny('stale-revision');
    const row = now.rows.find(r=>r.id===rowId);
    const action = row?.actions.find(a=>a.id===actionId);
    if (!row || !action) return deny('unknown-action');
    if (!action.enabled) return deny(action.reason??'not-available');
    if (action.confirm && confirmed!==true) return deny('confirmation-required');
    if (q.view==='hunt') {
      try { return await actHuntRoute28(host,rowId,actionId,confirmed); }
      catch { return deny('unavailable'); }
    }
    if (q.view==='coach' && action.id===row.id+':inspect') {
      inspecting = true;
      try {
        const prepared = await prepareCoach28(get,readAcceptedTower28,row.id,{available:()=>!blocked(get())});
        if (!prepared.ok) return deny(prepared.reason??'not-available');
        const live = get(), r = readAcceptedTower28(live);
        if (blocked(live) || actor(s)!==actor(live) || r?.eventId!==row.id) return deny('stale-revision');
        // Inspect is a request for evidence. The freshly read row, not this
        // pre-analysis click, decides whether navigation should ever be offered.
        return {ok:true};
      } catch { return deny('unavailable'); }
      finally { inspecting = false; }
    }
    return {ok:true, ...typeof row.facts.target==='string'&&{target:row.facts.target},
      ...typeof row.facts.guide==='string'&&{guide:row.facts.guide}, ...row.objectId&&{objectId:row.objectId}, ...row.floor&&{floor:row.floor}};
  }
  return { read,act };
}
