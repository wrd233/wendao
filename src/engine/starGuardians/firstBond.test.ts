import { expect, it } from 'vitest';
import { seededRandom } from '../../utils/random';
import { createGrandInitialState, parseSave, serializeSave } from '../saveEngine';
import { carryStarGuardiansAcrossLife, createStarGuardiansState, grantGuardianCopy, performStarCall,
  resolveFirstBond, setFirstBond } from './engine';

const pair = ['bo_qing', 'lu_weiyin'] as const;
const base = { ...createGrandInitialState(1), realmIndex: 2, immortalSeekTokens: 346 };
it('双席只认实得，第二席先来照发，其他渠道同样锁席，历世不重选', () => {
  const initial = { ...base, ...setFirstBond(base, ['chen_yi', 'wu_yong']) };
  expect(setFirstBond(initial, ['bo_qing', 'bo_qing'])).toBeNull();
  expect(setFirstBond(initial, ['bo_qing', 'xing_su'])).toBeNull();
  const sg = setFirstBond(initial, pair)!.starGuardians!;
  expect(resolveFirstBond(sg, pair[1])).toBe(pair[1]);
  const first = grantGuardianCopy(sg, pair[1]).sg;
  const reloaded = parseSave(serializeSave({ ...base, starGuardians: first }))!;
  expect(setFirstBond(reloaded, ['chen_yi', 'wu_yong'])).toBeNull();
  expect(resolveFirstBond(first, pair[1])).toBe(pair[0]);
  const both = grantGuardianCopy(first, pair[0]).sg;
  const carried = carryStarGuardiansAcrossLife({ ...base, starGuardians: both });
  expect(carried.firstBond).toEqual(pair);
  expect(setFirstBond({ ...base, starGuardians: carried }, ['chen_yi', 'wu_yong'])).toBeNull();
  expect(resolveFirstBond(carried, 'chen_yi')).toBe('chen_yi');
  expect(parseSave(serializeSave({ ...base, starGuardians: { ...both, firstBond: ['xing_su', 'chen_yi'] } }))).toBeNull();
});

it('10,000 对同种子实池 · 逐抽同仓同保底，D30 常规中位 346 抽', () => {
  const seeds = seededRandom(0x14d400a1);
  const times: number[] = [];
  let loss = 0, cards = 0, venerables = 0;
  const sg = createStarGuardiansState();
  sg.wishlist.shadow = [pair[0]];
  sg.wishlist.domains = [pair[1]];
  for (let i = 0; i < 10000; i++) {
    const seed = Math.floor(seeds() * 2 ** 32);
    const a = { ...base, starGuardians: sg }, b = { ...a, ...setFirstBond(a, pair) };
    const r1 = seededRandom(seed), r2 = seededRandom(seed);
    let seats = 0;
    for (let draw = 0; draw < 346;) {
      const batch = draw < 340 ? 10 : 1;
      const old = performStarCall(a, 'standard', batch, r1)!;
      const next = performStarCall(b, 'standard', batch, r2)!;
      Object.assign(a, old.nextState);
      Object.assign(b, next.nextState);
      for (let j = 0; j < batch; j++) {
        const x = old.outcomes[j], y = next.outcomes[j];
        draw++;
        if (x.kind !== y.kind || x.isVenerable !== y.isVenerable ||
          x.isVenerable && x.guardianId !== y.guardianId || x.tracesAmount !== y.tracesAmount ||
          x.tracesFaction !== y.tracesFaction || seats === 2 && x.guardianId !== y.guardianId)
          throw Error('初缘改变了原池出货 ' + i + '/' + draw);
        if (x.kind === 'guardian') cards++;
        if (x.isVenerable) venerables++;
        if (seats < 2 && y.isNew && pair.some(id => id === y.guardianId) && ++seats === 2) times.push(draw);
      }
    }
    if (a.immortalSeekTokens || b.immortalSeekTokens || JSON.stringify(a.starGuardians.pity) !== JSON.stringify(b.starGuardians!.pity))
      throw Error('付款或保底不一致');
    loss += Object.keys(a.starGuardians.owned).length - Object.keys(b.starGuardians!.owned).length;
  }
  times.sort((a,b) => a-b);
  expect(times).toHaveLength(10000);
  console.info({ cards, venerables, p50: times[4999], p99: times[9899], breadthLoss: loss / 10000 });
  expect(Math.abs(times[4999] - 22)).toBeLessThanOrEqual(1);
  expect(times[9899]).toBeLessThanOrEqual(60);
  expect(loss / 10000).toBeLessThanOrEqual(.20);
}, 90000);
