/** Wire format shared by the lazy cloud client and the two HTTP adapters. */
export const MAX_CLOUD_BYTES = 384 * 1024;

export interface CloudSummary {
  realmName: string;
  lifeNumber: number;
  bestWave: number;
  deviceLabel: string;
  hasMeridianJournal: boolean;
}

export interface CloudPayload {
  summary: CloudSummary;
  iv: string;
  ciphertext: string;
}

export interface CloudWrite extends CloudPayload { expectedRev: number }
export interface CloudRecord extends CloudPayload { rev: number; updatedAt: number }
export type CloudHead = Pick<CloudRecord, 'rev' | 'updatedAt' | 'summary'>;

function exact(value: unknown, keys: string[]): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

const count = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const label = (v: unknown) => typeof v === 'string' && v.trim() === v
  && v.length > 0 && v.length <= 64 && [...v].length <= 32 && !/[\p{C}<>]/u.test(v);

export function isCloudSummary(value: unknown): value is CloudSummary {
  return exact(value, ['realmName', 'lifeNumber', 'bestWave', 'deviceLabel', 'hasMeridianJournal'])
    && label(value.realmName) && count(value.lifeNumber) && count(value.bestWave)
    && label(value.deviceLabel) && typeof value.hasMeridianJournal === 'boolean';
}

function hasHead(v: Record<string, unknown>) {
  return count(v.rev) && v.rev > 0 && count(v.updatedAt) && v.updatedAt <= 8.64e15
    && isCloudSummary(v.summary);
}

function hasCipher(v: Record<string, unknown>) {
  if (typeof v.iv !== 'string' || !/^[A-Za-z0-9+/]{16}$/.test(v.iv)
      || typeof v.ciphertext !== 'string' || v.ciphertext.length < 24 || v.ciphertext.length > MAX_CLOUD_BYTES
      || v.ciphertext.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(v.ciphertext)) return false;
  try {
    const bytes = atob(v.ciphertext);
    // A non-empty envelope plus a full-length GCM authentication tag.
    return bytes.length > 16 && btoa(bytes) === v.ciphertext;
  } catch {
    return false;
  }
}

export function isCloudHead(value: unknown): value is CloudHead {
  return exact(value, ['rev', 'updatedAt', 'summary']) && hasHead(value);
}

export function isCloudRecord(value: unknown): value is CloudRecord {
  return exact(value, ['rev', 'updatedAt', 'summary', 'iv', 'ciphertext']) && hasHead(value) && hasCipher(value);
}

export function isCloudWrite(value: unknown): value is CloudWrite {
  return exact(value, ['expectedRev', 'summary', 'iv', 'ciphertext']) && count(value.expectedRev)
    && value.expectedRev < Number.MAX_SAFE_INTEGER && isCloudSummary(value.summary) && hasCipher(value);
}
