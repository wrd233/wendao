import { describe, it, expect } from 'vitest';
import { createOriginalTickets23, type OriginalTicket23 } from './tickets';

describe('original object transaction tickets', () => {
  it('cannot consume a copied, declined, cancelled, expired or cross-tab/epoch quote', () => {
    let time = 0;
    const t = createOriginalTickets23<number>(() => time, 13, 2);
    const a = t.issue(3, 11), b = t.issue(3, 12);
    expect(t.find(JSON.parse(JSON.stringify(a)) as OriginalTicket23, 3, true)).toEqual({ ok: false, reason: 'invalid-ticket' });
    expect(createOriginalTickets23().find(a, 3, true)).toEqual({ ok: false, reason: 'invalid-ticket' });
    expect(t.find(a, 3, false)).toEqual({ ok: false, reason: 'not-confirmed' });
    expect(t.find(a, 3, true)).toEqual({ ok: true, payload: 11, done: false });
    expect(t.find(b, 4, true)).toEqual({ ok: false, reason: 'save-changed' });
    expect(t.find(b, 3, true)).toEqual({ ok: false, reason: 'closed' });
    expect(t.cancel(a)).toBe(true);
    expect(t.find(a, 3, true)).toEqual({ ok: false, reason: 'closed' });
    const c = t.issue(4, 13);
    time = 13;
    expect(t.find(c, 4, true)).toEqual({ ok: false, reason: 'expired' });
  });
  it('conserves idempotence within a session and evicts dormant proposals', () => {
    const t = createOriginalTickets23(() => 0, 13, 2);
    const a = t.issue(3, 1), b = t.issue(3, 2), c = t.issue(3, 3);
    expect(t.find(a, 3, true)).toEqual({ ok: false, reason: 'closed' });
    t.finish(b);
    expect(t.cancel(b)).toBe(false);
    expect(t.find(b, 3, true)).toEqual({ ok: true, payload: 2, done: true });
    expect(t.cancel(c)).toBe(true);
  });
});
