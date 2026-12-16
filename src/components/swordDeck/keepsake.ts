import { SAVE_KEY } from '../../saveKey';
import { saveSession } from '../../store/saveSession';
import type { GameState } from '../../types/game';
import { swordRecords } from '../../engine/gearMechanisms';
import { stamp } from './swordOwner';

const { gloryKey, readArchive } = swordRecords;
type Page = NonNullable<ReturnType<typeof readArchive>>['page'];

// Only a saved, matching ordinary loss mints a spark. After a browser restart
// the result modal may already be gone. A successful strike *always* installs
// the predetermined inscription. If that inscription was already present and
// no result survived, the outcome is ambiguous, so fail closed.
function resolve(s: GameState, page: Page) {
  if ('saveStatus' in s && s.saveStatus !== 'ready') return;
  const forge = page.pending;
  if (!forge || s.refiningTrial || s.lastSavedAt < forge.began) return;
  const result = s.refiningResult ?? s.pendingOfflineSummary?.refining;
  const etch = s.relicInscriptions[forge.relic];
  const lost = result ? result.relicId === forge.relic && result.daoProof === undefined && !result.inscription :
    !etch || etch.id !== forge.affix || etch.tierId !== forge.tier;
  if (lost) page.embers = Math.min(2, page.embers + 1);
  delete page.pending;
}

export function readEmbers(s: GameState) {
  const page = readArchive(s)?.page;
  if (!page) return 0;
  resolve(s, page);
  return page.embers;
}

export function updateArchive(s: GameState, edit: (page: Page) => void) {
  const opened = readArchive(s);
  if (!opened) return false;
  const { page, raw } = opened;
  try {
    resolve(s, page);
    edit(page);
    const packed = JSON.stringify({ ...page, check: stamp(JSON.stringify(page)) });
    if (packed.length > 32768 || localStorage.getItem(SAVE_KEY) !== saveSession.original() ||
        localStorage.getItem(gloryKey) !== raw) return false;
    if (raw !== packed) localStorage.setItem(gloryKey, packed);
    return localStorage.getItem(gloryKey) === packed;
  } catch { return false; }
}
