import type { Scrolls } from './model';

// A torn optional leaf is not an unvisited realm. This checksum only catches
// storage damage on the cold path. It grants no authority: the lazy rules also
// replay the full chronology before presenting, exporting or extending it.
export function seal({ seen, memories }: Omit<Scrolls, 'seal'>): number {
  const text = JSON.stringify([seen, memories]);
  let hash = 2166136261;
  for (let i = 0; i < text.length; ++i) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash;
}

export function intact(paper: Scrolls | undefined) {
  return paper === undefined || !!paper && !!paper.seen && typeof paper.seen === 'object' &&
    !Array.isArray(paper.seen) && Object.keys(paper.seen).length <= 4 &&
    Array.isArray(paper.memories) && paper.memories.length <= 10 &&
    JSON.stringify(paper).length <= 8192 && paper.seal === seal(paper);
}
