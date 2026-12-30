import type { TiandaoBeat, TiandaoExpression, TiandaoMood, TiandaoPortrait } from '../../engine/chronicle/tiandaoSchema';
import type { Act, ScrollId, Witness } from '../../engine/exploration';
import { inscription, type Inscription } from './inscriptions';

interface Ticket extends Inscription {
  hint: string;
  consequence: string;
}

export interface InkEncounter {
  title: string;
  mood: TiandaoMood;
  beats: TiandaoBeat[];
  prompt: string;
  choices: [Ticket, Ticket];
}

export type Play = (act: Act, witness: Witness) => InkEncounter;

export const rest = (text: string, pause = 460): TiandaoBeat => ({ text, pause });

// Keep names in their own scroll. Importing the theatre's runtime catalogue
// here would split the opening prologue into an extra request; tests verify the casting.
export function cast(portrait: TiandaoPortrait, side: 'left' | 'right', speaker: string) {
  return (text: string, mood: TiandaoExpression = 'still', pause = 340): TiandaoBeat =>
    ({ text, speaker, portrait, mood, side, pause });
}

export const you = cast('traveler', 'right', '你');

export function scene(
  id: ScrollId, act: Act, title: string, mood: TiandaoMood, beats: TiandaoBeat[], prompt: string,
  left: [hint: string, consequence: string], right: [hint: string, consequence: string],
): InkEncounter {
  return {
    title, mood, beats, prompt,
    choices: [
      { ...inscription(id, act, 0), hint: left[0], consequence: left[1] },
      { ...inscription(id, act, 1), hint: right[0], consequence: right[1] },
    ],
  };
}
