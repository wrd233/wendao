import { parseSave } from './saveEngine';

// Read-only for both local and cloud imports. Never rewrite unrecognized bytes.
export function readGameBackup(code: string, now = Date.now()) {
  try {
    const raw = code.trimStart().startsWith('{') ? code :
      new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(code.trim()), c => c.charCodeAt(0)));
    const state = parseSave(raw, now);
    return state ? { state } : null;
  } catch {
    return null;
  }
}
