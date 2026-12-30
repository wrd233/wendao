/** Opaque, in-session quotes. Their serializable view is never consent. */
declare const quoteBrand: unique symbol;
export type OriginalTicket23 = Readonly<{ [quoteBrand]: true }>;

export type TicketFailure23 = 'invalid-ticket' | 'closed' | 'expired' | 'save-changed' | 'not-confirmed';
type TicketStatus = 'open' | 'done' | 'closed';
type Entry<T> = { at: number; epoch: number; payload: T; status: TicketStatus };

/** Issuance order is bounded per facade; this stores no permanent content. */
export function createOriginalTickets23<T>(now = () => performance.now(), ttl = 120_000, limit = 24) {
  const entries = new WeakMap<object, Entry<T>>();
  const open = new Set<object>();
  const close = (ticket: object) => {
    const entry = entries.get(ticket);
    if (entry && entry.status === 'open') entry.status = 'closed';
    open.delete(ticket);
  };
  return {
    issue(epoch: number, payload: T): OriginalTicket23 {
      while (open.size >= limit) close(open.values().next().value!);
      const ticket = Object.freeze({}) as OriginalTicket23;
      entries.set(ticket, { at: now(), epoch, payload, status: 'open' });
      open.add(ticket);
      return ticket;
    },
    find(ticket: OriginalTicket23, epoch: number, deliberate: boolean):
        { ok: true; payload: T; done: boolean } | { ok: false; reason: TicketFailure23 } {
      const entry = entries.get(ticket);
      if (!entry) return { ok: false, reason: 'invalid-ticket' };
      if (entry.epoch !== epoch) {
        close(ticket);
        return { ok: false, reason: 'save-changed' };
      }
      if (!deliberate) return { ok: false, reason: 'not-confirmed' };
      if (entry.status === 'closed') return { ok: false, reason: 'closed' };
      if (now() - entry.at >= ttl) {
        close(ticket);
        return { ok: false, reason: 'expired' };
      }
      return { ok: true, payload: entry.payload, done: entry.status === 'done' };
    },
    finish(ticket: OriginalTicket23) {
      const entry = entries.get(ticket);
      if (entry?.status === 'open') entry.status = 'done';
      open.delete(ticket);
    },
    cancel(ticket: OriginalTicket23) {
      if (!open.has(ticket)) return false;
      close(ticket);
      return true;
    },
  };
}
