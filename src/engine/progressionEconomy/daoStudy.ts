import type { DaoStudy } from '../../data/playerLoopContract';
import type { SingularityId as Dao } from '../../types/game';
import { FIRST_PROOFS, STUDY_DAY, STUDY_RULES } from '../../data/progressionEconomy/study';

export { FIRST_PROOFS, STUDY_DAY };
const { opening, refill, capacity, perMinute, dailyMax, fullCredit, tailDivisor, perHour, perTrip, maxTrips } = STUDY_RULES;
const secondsPerPoint = 3600 / perHour;
const secondsPerTrip = STUDY_DAY / maxTrips;
const maxSeconds = dailyMax * 60 / perMinute;
const paths = Object.keys(FIRST_PROOFS) as Dao[];
export function openStudy(): DaoStudy {
  return { opening, daySeconds: 0, practiceSeconds: 0, demand: {}, paid: {},
    caveSeconds: 0, travelSeconds: 0, travelReceipt: false, trips: 0, first: {}, practiced: [] };
}

type Amounts = DaoStudy['demand'];
const earned = (book: DaoStudy) => Math.floor(book.practiceSeconds * perMinute / 60);
export function recordDemand(book: DaoStudy, id: Dao, xp: number, seconds: number, key?: string): DaoStudy {
  if (key && book.practiced.includes(key)) return book;
  const demand = { ...book.demand, [id]: (book.demand[id] ?? 0) + xp };
  return { ...book, practiceSeconds: Math.min(maxSeconds, book.practiceSeconds + seconds), demand,
    practiced: key ? [...book.practiced, key] : book.practiced };
}

// 日内只先付七道各自有保障的部分。日终按需求从小到大均分剩余，
// 小户没用完的份额自动转给其他道，永不回扣已经生效的经验。
export function allocateStudy(book: DaoStudy, close = false) {
  let left = book.opening + earned(book);
  const floor = Math.floor(left / paths.length);
  const order = paths.filter(id => book.demand[id]).sort((a,b) =>
    book.demand[a]! - book.demand[b]! || paths.indexOf(a) - paths.indexOf(b));
  const paid: Amounts = {}, gains: Amounts = {};
  for (const [i,id] of order.entries()) {
    const amount = Math.min(book.demand[id]!, close ? Math.floor(left / (order.length - i)) : floor);
    left -= amount;
    paid[id] = amount;
    const gain = amount - (book.paid[id] ?? 0);
    if (gain) gains[id] = gain;
  }
  const study = close ? { ...book, opening: Math.min(capacity, Math.min(book.opening, left) + refill),
    daySeconds: 0, demand: {}, paid: {}, practiceSeconds: 0 } : { ...book, paid };
  return { study, gains };
}

export function settleStudyTime(book: DaoStudy, seconds: number) {
  const elapsed = book.daySeconds + seconds;
  if (elapsed < STUDY_DAY - 1e-7) return { study: { ...book, daySeconds: elapsed }, gains: {} };
  const { study, gains } = allocateStudy(book, true);
  const days = Math.floor((elapsed + 1e-7) / STUDY_DAY);
  study.opening = Math.min(capacity, study.opening + refill * (days - 1));
  study.daySeconds = Math.max(0, elapsed - days * STUDY_DAY);
  return { study, gains };
}

function passive(raw: number) {
  return Math.floor(Math.min(fullCredit, raw) + Math.max(0, raw - fullCredit) / tailDivisor + 1e-8);
}
export function passiveStudy(book: DaoStudy, seconds: number, trips?: number) {
  if (trips === undefined) {
    const caveSeconds = book.caveSeconds + seconds;
    return { study: { ...book, caveSeconds }, gains: {
      cave_world: passive(caveSeconds / secondsPerPoint) - passive(book.caveSeconds / secondsPerPoint),
    } };
  }
  // 只开放一条学习时钟，一次最多记入已经真实结算的趟数。保留不足一趟的余量。
  const elapsed = book.travelSeconds + seconds;
  const slots = Math.floor((elapsed + 1e-7) / secondsPerTrip);
  // 加速出趟可能早于 720 秒边界。一个未满槽至多保留一份实绩，不能预存三席的额外趟数。
  const available = trips + Number(book.travelReceipt);
  const count = Math.min(available, slots);
  const travelSeconds = Math.max(0, elapsed - slots * secondsPerTrip);
  const travelReceipt = travelSeconds > 1e-7 && available > count;
  return { study: { ...book, trips: book.trips + count, travelSeconds, travelReceipt },
    gains: { sect_court: passive((book.trips + count) * perTrip) - passive(book.trips * perTrip) } };
}

export function validStudy(b: DaoStudy): boolean {
  const nat = (x: number) => Number.isSafeInteger(x) && x >= 0;
  const seconds = (x: number) => Number.isFinite(x) && x >= 0 && x <= Number.MAX_SAFE_INTEGER;
  const group = (x: object) => !!x && typeof x === 'object' && !Array.isArray(x) &&
    Object.keys(x).every(id => Object.hasOwn(FIRST_PROOFS, id));
  const ids = (x: string[], max: number) => Array.isArray(x) && x.length <= max && new Set(x).size === x.length &&
    x.every(id => typeof id === 'string' && id.length > 0 && id.length <= 128);
  if (!b || !nat(b.opening) || b.opening > capacity || !seconds(b.daySeconds) || b.daySeconds >= STUDY_DAY ||
    !seconds(b.practiceSeconds) || b.practiceSeconds > maxSeconds || !seconds(b.caveSeconds) ||
    typeof b.travelReceipt !== 'boolean' || !seconds(b.travelSeconds) || b.travelSeconds >= secondsPerTrip || !nat(b.trips) || !group(b.first) || !ids(b.practiced, 128) ||
    !group(b.paid) || !group(b.demand) || !Object.values(b.demand).every(nat)) return false;
  const { paid } = allocateStudy(b).study;
  return paths.every(id => paid[id] === b.paid[id] &&
    (b.first[id] === undefined || ids(b.first[id]!, FIRST_PROOFS[id][0])));
}
