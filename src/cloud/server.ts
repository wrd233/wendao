import { isCloudRecord, isCloudWrite, MAX_CLOUD_BYTES, type CloudRecord, type CloudWrite } from './protocol.ts';

export interface CloudStore {
  read(key: string): Promise<{ etag: string; data: unknown } | null>;
  /** Compare-and-swap at the store, never a read followed by unconditional set. */
  write(key: string, previous: string | null, record: CloudRecord): Promise<boolean>;
}

/** Bounded, instance-local request budget. Netlify's edge adds an IP limit. */
export function cloudBudget() {
  const buckets = new Map<string, { count: number; expires: number }>();
  return (id: string, limit: number, now: number) => {
    const entry = buckets.get(id);
    if (entry && now < entry.expires) {
      if (entry.count >= limit) return false;
      entry.count++;
      return true;
    }
    if (buckets.size >= 4096) {
      for (const [key, value] of buckets) if (now >= value.expires) buckets.delete(key);
      if (buckets.size >= 4096) return false;
    }
    buckets.set(id, { count: 1, expires: now + 60_000 });
    return true;
  };
}

const hex = /^[a-f0-9]{64}$/;

async function authorized(key: string, proof: string) {
  if (!hex.test(proof)) return false;
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(proof)));
  // The locator is public to the store, not sufficient for reading or writing.
  let difference = 0;
  for (let i = 0; i < bytes.length; i++) {
    difference |= bytes[i] ^ Number.parseInt(key.slice(i * 2, i * 2 + 2), 16);
  }
  return difference === 0;
}

async function readUpload(request: Request): Promise<CloudWrite | 400 | 413> {
  const declared = request.headers.get('content-length');
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_CLOUD_BYTES)) return 413;
  if (!request.body) return 400;
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  try {
    let bytes = 0;
    let text = '';
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.byteLength;
      if (bytes > MAX_CLOUD_BYTES) {
        void reader.cancel().catch(() => undefined);
        return 413;
      }
      text += decoder.decode(part.value, { stream: true });
    }
    // The wire uses decimal integer tokens. Inspect their spelling before a
    // subnormal or an almost-integer can silently become an existing revision.
    text += decoder.decode();
    const parsed: unknown = JSON.parse(text, (
      _name: string, value: unknown, context?: { source?: string },
    ) => {
      if (typeof value === 'number' && !/^(0|[1-9]\d*)$/.test(context?.source ?? '')) {
        throw new Error('Expected an unsigned decimal integer');
      }
      return value;
    });
    if (!isCloudWrite(parsed)) return 400;
    // JSON.parse keeps only the last duplicate. A validated upload has just
    // two objects: count member separators outside quoted text in the source.
    let fields = 0;
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
      if (quoted && text[i] === '\\') i++;
      else if (text[i] === '"') quoted = !quoted;
      else if (!quoted && text[i] === ':') fields++;
    }
    return fields === Object.keys(parsed).length + Object.keys(parsed.summary).length ? parsed : 400;
  } catch {
    void reader.cancel().catch(() => undefined);
    return 400;
  } finally {
    reader.releaseLock();
  }
}

async function checkedRead(store: CloudStore, key: string) {
  const entry = await store.read(key);
  if (!entry) return null;
  if (!entry.etag || !isCloudRecord(entry.data)) throw new Error('Unreadable record');
  return { etag: entry.etag, record: entry.data };
}

const head = ({ rev, updatedAt, summary }: CloudRecord) => ({ rev, updatedAt, summary });

export function cloudHandler(budget = cloudBudget(), now = Date.now) {
  return async (request: Request, ip: string, storage: () => CloudStore): Promise<Response> => {
    const { headers, method } = request;
    const reply = (status: number, data: unknown, extra: Record<string, string> = {}) =>
      new Response(method === 'HEAD' ? null : JSON.stringify(data), {
        status,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'private, no-store',
          'CDN-Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Cross-Origin-Resource-Policy': 'same-origin',
          ...extra,
        },
      });
    const limited = () => reply(429, { error: 'slow-down' }, { 'Retry-After': '60' });
    const unavailable = () => reply(503, { error: 'unavailable' });
    try {
      if (!budget('ip:' + ip, 60, now())) return limited();
      const url = new URL(request.url);
      const origin = headers.get('origin');
      const site = headers.get('sec-fetch-site');
      if ((origin !== null && origin !== url.origin) || (site && site !== 'same-origin' && site !== 'none')) {
        return reply(403, { error: 'origin' });
      }
      if (url.pathname !== '/api/cloud-save' || url.search) return reply(400, { error: 'path' });
      if (!['GET', 'HEAD', 'PUT'].includes(method)) {
        return reply(405, { error: 'method' }, { Allow: 'GET, HEAD, PUT' });
      }
      const key = headers.get('x-seal-key') ?? '';
      if (!hex.test(key)) return reply(400, { error: 'key' });
      if (!await authorized(key, headers.get('x-seal-proof') ?? '')) return reply(403, { error: 'proof' });
      if (!budget('seal:' + key, 24, now())) return limited();

      let upload: CloudWrite | undefined;
      if (method === 'PUT') {
        if (headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
          || (headers.get('content-encoding') ?? 'identity') !== 'identity') {
          return reply(415, { error: 'format' });
        }
        const body = await readUpload(request);
        if (typeof body === 'number') return reply(body, { error: body === 413 ? 'size' : 'payload' });
        upload = body;
      }
      const store = storage();
      const current = await checkedRead(store, key);
      if (!upload) {
        if (!current) return reply(404, { error: 'not-found' });
        return reply(200, current.record, { 'X-Cloud-Rev': String(current.record.rev) });
      }
      if (upload.expectedRev !== (current?.record.rev ?? 0)) {
        return reply(409, current ? head(current.record) : { error: 'missing-revision' });
      }

      const { expectedRev, summary, iv, ciphertext } = upload;
      const record = { rev: expectedRev + 1, updatedAt: now(), summary, iv, ciphertext };
      if (await store.write(key, current?.etag ?? null, record)) return reply(200, head(record));
      const winner = await checkedRead(store, key);
      return winner ? reply(409, head(winner.record)) : unavailable();
    } catch {
      // Internal errors may contain a storage key or credentials. Do not echo them.
      return unavailable();
    }
  };
}

/** Isolated to one local dev/preview server, never a production fallback. */
export function memoryCloudStore(): CloudStore {
  const records = new Map<string, CloudRecord>();
  return {
    async read(key) {
      const data = records.get(key);
      return data ? { data, etag: String(data.rev) } : null;
    },
    async write(key, previous, record) {
      const current = records.get(key);
      if ((current ? String(current.rev) : null) !== previous) return false;
      if (!current && records.size >= 128) throw new Error('Preview storage full');
      records.set(key, record);
      return true;
    },
  };
}
