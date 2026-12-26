import { practicedGear } from '../../opening';
import {lessons,mountLesson} from '../../layout/lessonProof';
import {witnessTowerDefeat,type DefeatWitness} from '../../../engine/firstJourney/diagnosis';
import {journey as session} from '../../journeySession';
import { getItemIdentity } from '../../../engine/itemCatalog';
import { towerMilestoneAt } from '../../../engine/towerProgress';
import { readTowerSettlement, type TowerLegReceipt } from '../../../engine/lootReceipt';
import { holdTowerFrontier, setBattleActive } from '../../../engine/combat/battleActivity';
import { towerWorldLimit } from '../../../engine/combat/runRules';
import { inkMedicine, type InkResult, type InkSetup, type TowerPlan } from '../../../engine/towerFusion';
import type { useWorldStore as useGameStore } from '../../../store/worldStore';
import { describeHaul, opposite, type Haul, type spoils } from './approach';

function displayLoot(entries: TowerLegReceipt['totals'], ids: string[]): Haul {
  const amounts: Record<string, number> = {};
  for (const entry of entries) {
    const item = getItemIdentity(entry.kind, entry.id);
    if (item?.name && entry.delta > 0) amounts[item.name] = entry.delta;
  }
  return { amounts, treasures: ids.map(id => getItemIdentity('relic', id)?.name ?? '法宝') };
}

type Session = ReturnType<typeof useGameStore.getState>;
type Leg = { first: number; bouts: number; ticks: number; doses: number; loot?: Haul; receipt?: TowerLegReceipt };
type Control = { auto: boolean; hold: boolean };
type Scene = Control & { setup: InkSetup; leg: Leg };
export type Rematch = Extract<ReturnType<typeof import('../../../store/natalCraft').prepareOriginalRematch24>,{ok:true}>;
type Running = Scene & { phase: 'running'; actual?: Rematch };
type Comparison = Extract<ReturnType<Rematch['settle']>,{ok:true}>['comparison'];
export type Stopped = Scene & {
  phase: 'passing' | 'boss' | 'defeat';
  result: InkResult; defeat?: DefeatWitness|null; comparison?: Comparison;
  reward: ReturnType<typeof spoils>;
};
type Blocked = Scene & { phase: 'blocked'; detail: string };
export type TowerStep = Running | Stopped | Blocked;
export type Decision = 'pass' | 'next' | 'retry' | 'adapt' | 'prepared';
const firstLeg = (floor: number): Leg => ({ first: floor, bouts: 0, ticks: 0, doses: 0 });

/** No section-wide transaction: each step owns one real duel. Object identity
 * fences delayed animation frames, duplicate taps and retired React closures.
 * Only the current controls and a recap survive the walk to the next wave. */
export class TowerRun {
  private step: TowerStep | null = null;
  private readonly epoch: number;

  constructor(private readonly read: () => Session) {
    this.epoch = read().saveEpoch;
  }

  private issue(plan: TowerPlan, floor: number, leg: Leg, hold: boolean, flowing: boolean, actual?: Rematch) {
    const s = this.read();
    if (s.saveEpoch !== this.epoch || s.saveStatus !== 'ready') return null;
    const setup = actual?.setup ?? s.beginInk(plan, floor, flowing ? 'flow' : this.step ? 'carry' : 'chosen');
    if (!setup) return null;
    const doses = flowing ? 0 : inkMedicine(s, floor).spent.length;
    holdTowerFrontier(this, true);
    setBattleActive(this, true);
    const step: Running = {
      phase: 'running', setup, actual, auto: plan.auto, hold, leg: { ...leg, doses: leg.doses + doses },
    };
    this.step = step;
    return step;
  }

  enter(plan: TowerPlan, floor: number, actual?: Rematch) {
    return this.step ? null : this.issue(plan, floor, firstLeg(floor), false, false, actual);
  }

  launch(step: Running) {
    const ok = this.step === step && this.read().saveEpoch === this.epoch && (step.actual ? step.actual.launch() : this.read().launchInk(step.setup));
    if (ok) session.bind()({type:'bout-start',bout:this.read().towerInk.bouts,floor:step.setup.floor,mode:step.auto?'auto':'manual'});
    return ok;
  }

  private block(step: TowerStep, detail: string): Blocked {
    if (this.read().saveEpoch===this.epoch) session.bind()({type:'bout-left',bout:this.read().towerInk.bouts});
    if(step.phase==='running' && step.actual) step.actual.cancel();
    else this.read().leaveInk(step.setup);
    setBattleActive(this, false);
    return this.step = { ...step, phase: 'blocked', detail };
  }

  settle(step: Running, result: InkResult, mode: Control): Stopped | Blocked | null {
    if (step !== this.step) return null;
    const before = this.read();
    const { setup, leg } = step;
    if (before.saveEpoch !== this.epoch) return this.block(step, '此战已散，未改战绩。');
    const ticket=leg.bouts===0&&!step.actual?mountLesson('combat'):undefined;
    const practiced=practicedGear();
    const commit=()=>before.settleInk(setup,result,practiced);
    let accepted=false;
    if(ticket)lessons.observe(ticket,{verb:ticket.verb,floor:setup.floor,won:result.won},()=>accepted=commit());
    const checked = step.actual?.settle(result,practiced);
    if (!(checked ? checked.ok : ticket?accepted:commit())) {
      return this.block(step, '此战已散，未改战绩。');
    }
    const after = this.read();
    if (after.saveStatus !== 'ready' || after.saveEpoch !== this.epoch) {
      return this.block(step, '战果尚未存妥，先别离开。请到存档处查看。');
    }
    setBattleActive(this, false);
    const settled = readTowerSettlement(before, after, {floor: setup.floor, won: result.won}, leg.receipt);
    if (!settled) return this.block(step, '未能核实本场所得，请回塔前查看战绩。');
    const { receipt, leg: journey } = settled;
    const comparison=step.actual&&session.read().evidence.opening.comparison;
    const replay=comparison?mountLesson('gear',comparison.id,'combat'):undefined;
    const finish=()=>session.bind()({type:'bout-end',leg:journey});
    if(replay&&comparison)lessons.observe(replay,{verb:replay.verb,entity:comparison.id},finish);
    else finish();
    const frontier = receipt.frontier;
    const limit = towerWorldLimit(after.ascensionCount > 0, after.immortalRank);
    const end = setup.enemy.boss || setup.floor >= limit;
    return this.step = {
      setup, auto: mode.auto, hold: mode.hold, phase: !result.won ? 'defeat' : end ? 'boss' : 'passing',
      result, defeat:witnessTowerDefeat(after,this.epoch,setup,result,true), comparison: checked?.ok ? checked.comparison : undefined, reward: {
        gains: describeHaul(displayLoot(receipt.amounts, receipt.newRelicIds)),
        newlyCleared: frontier.after > frontier.before,
        milestone: frontier.paidThroughAfter > frontier.paidThroughBefore ? towerMilestoneAt(frontier.paidThroughAfter) : undefined,
      },
      leg: { ...leg, bouts: leg.bouts + 1, ticks: leg.ticks + result.ticks, loot: displayLoot(journey.totals, journey.newRelicIds),
        receipt: journey },
    };
  }

  advance(step: Stopped, choice: Decision): Running | Blocked | null {
    if (step !== this.step || step.phase === 'passing' && choice !== 'pass' ||
        step.phase === 'boss' && choice !== 'next' ||
        step.phase === 'defeat' && (choice === 'pass' || choice === 'next')) return null;
    const { setup, auto, hold } = step;
    const eco = setup.ecologyV2 ? { ecology: true as const } : {};
    const current: TowerPlan = { form: setup.form, stance: setup.stance, auto, ...eco };
    const plan = choice === 'prepared' ? { ...this.read().towerInk, ...eco } :
      choice === 'adapt' ? { ...opposite(current), ...eco } : current;
    const floor = step.phase === 'defeat' ? setup.floor : setup.floor + 1;
    const leg = choice === 'next' ? firstLeg(floor) : step.leg;
    return this.issue(plan, floor, leg, hold, choice === 'pass') ??
      this.block(step, '前路有变，先回塔前整备。');
  }

  leave(step: TowerStep | null = this.step) {
    if (!step || step !== this.step) return false;
    this.step = null;
    if (this.read().saveEpoch===this.epoch) session.bind()({type:'bout-left',bout:this.read().towerInk.bouts});
    if(step.phase==='running' && step.actual) step.actual.cancel();
    else this.read().leaveInk(step.setup);
    setBattleActive(this, false);
    holdTowerFrontier(this, false);
    return true;
  }
}

export const PASS_MS = 920;
export const BLITZ_PASS_MS = 320;

/** A suspended tab contributes zero time. A slow foreground paint, however,
 * is still time the player spent looking at the same page. Only this crossing
 * can end; excess time never enters the next duel's simulation. */
export class PassageClock {
  private last: number | null = null;
  private owner: number | 'space' | null = null;
  elapsed = 0;

  constructor(private readonly duration = PASS_MS) {}

  // The thumb that ran the previous fight can still be down. Accept the
  // first contact *on the stop button*, not necessarily the primary pointer.
  get held() { return this.owner !== null; }

  press(id: number | 'space') {
    if (this.held) return false;
    this.owner = id;
    this.freeze();
    return true;
  }

  release(id?: number | 'space') {
    if (!this.held || (id !== undefined && id !== this.owner)) return false;
    this.owner = null;
    return true;
  }

  freeze() { this.last = null; }

  frame(now: number) {
    if (this.held) return false;
    if (this.last !== null) {
      this.elapsed = Math.min(this.duration, this.elapsed + Math.max(0, now - this.last));
    }
    this.last = now;
    return this.elapsed >= this.duration;
  }
}
