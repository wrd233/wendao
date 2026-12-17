import { memoryCost, sampleFates, sampleFruits } from '../../data/prestige/guide';

type TryFate = typeof sampleFates[number];
interface Rehearsal {
  readonly step: 1 | 2 | 3 | 4;
  readonly looked: boolean;
  readonly packed: boolean;
  readonly fruits: number;
  readonly chosen?: TryFate;
}

// No world, clock or random stream participates. Closing discards this single
// paper exercise; stepping back deliberately preserves the player's examples.
export function startPractice(): Rehearsal {
  return { step: 1, looked: false, packed: false, fruits: sampleFruits };
}

export function practice(s: Rehearsal, action: 'next' | 'back' | 'try' | TryFate): Rehearsal {
  if (action === 'back') return s.step === 1 ? s : { ...s, step: s.step === 4 ? 3 : s.step === 3 ? 2 : 1 };
  if (action === 'next') return s.step === 4 ? s : { ...s, step: s.step === 1 ? 2 : s.step === 2 ? 3 : 4 };
  if (action !== 'try') return s.step === 4 && sampleFates.includes(action) ? { ...s, chosen: action } : s;
  switch (s.step) {
    case 1: return { ...s, looked: !s.looked };
    case 2: return { ...s, packed: !s.packed };
    case 3: return { ...s, fruits: s.fruits === sampleFruits ? sampleFruits - memoryCost : sampleFruits };
    case 4: return s;
  }
}
