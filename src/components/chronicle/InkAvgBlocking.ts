import type { TiandaoBeat, TiandaoExpression, TiandaoPortrait } from '../../engine/chronicle/tiandaoSchema';
import { PORTRAIT_TITLES } from '../../engine/chronicle/tiandaoBeats';

type Mark = NonNullable<TiandaoBeat['side']>;
type Player = { id: TiandaoPortrait; mark: Mark; face: TiandaoExpression; visible: boolean; speaking: boolean };

// The painter's originals face either bank. Flip a print only when necessary
// for two people to meet one another's eyes, never on a change of speaker.
const facingLeft = new Set<TiandaoPortrait>(['keeper', 'lu-qinghe', 'ferryman-guest', 'asheng', 'zhiyao', 'xiaoman']);
export function mirrorInk(id: TiandaoPortrait, mark: Mark) {
  return mark !== 'center' && (mark === 'left') === facingLeft.has(id);
}

/** Portrait ids are authoring data, not filenames. Only approved local prints
 * can ever be requested. No fetch while a story is merely sitting on the shelf. */
export function portraitFile(id: TiandaoPortrait) {
  return Object.hasOwn(PORTRAIT_TITLES, id) ? 'art/portraits/' + id + '.webp' : undefined;
}

/** A centre cut replaces the pair; a side entrance replaces only that side.
 * A line spoken from off stage does not erase the listeners. Departed actors
 * remain in the keyed cast with opacity zero until the scene changes. */
export function castAt(beats: readonly TiandaoBeat[], index: number) {
  const players = new Map<TiandaoPortrait, Player>();
  for (let i = 0; i <= index; i++) {
    const beat = beats[i];
    const id = beat?.portrait;
    if (!id || !portraitFile(id)) continue;
    const mark = beat.side ?? 'center';
    for (const actor of players.values()) {
      if (mark === 'center' || actor.mark === 'center' || actor.mark === mark) actor.visible = false;
    }
    players.set(id, { id, mark, face: beat.mood ?? 'still', visible: true, speaking: i === index });
  }
  return [...players.values()];
}
