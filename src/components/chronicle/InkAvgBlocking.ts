import type { TiandaoExpression, TiandaoPortrait } from '../../engine/chronicle/tiandaoSchema';
import type { GuardianPortraitId, StoryBeat, StoryPortrait } from '../../data/storyScript';
import { PORTRAIT_TITLES } from '../../engine/chronicle/tiandaoBeats';

type Mark = NonNullable<StoryBeat['side']>;
type Player = { id: StoryPortrait; mark: Mark; face: TiandaoExpression; visible: boolean; speaking: boolean };

const GUARDIAN_PORTRAITS: Record<GuardianPortraitId, { file: string; title: string }> = {
  'guardian:dongfang_changfan': { file: 'art/guardians/dongfang_changfan.webp', title: '智道星影' },
  'guardian:feng_jiuge': { file: 'art/guardians/feng_jiuge.webp', title: '音道星影' },
  'guardian:long_gong': { file: 'art/guardians/long_gong.webp', title: '气道星影' },
  'guardian:wu_yong': { file: 'art/guardians/wu_yong.webp', title: '风道星影' },
  'guardian:hong_lian': { file: 'art/guardians/hong_lian.webp', title: '宙道星影' },
  'guardian:xing_su': { file: 'art/guardians/xing_su.webp', title: '星道星影' },
};

// The painter's originals face either bank. Flip a print only when necessary
// for two people to meet one another's eyes, never on a change of speaker.
const facingLeft = new Set<StoryPortrait>(['keeper', 'lu-qinghe', 'ferryman-guest', 'asheng', 'zhiyao', 'xiaoman']);
export function mirrorInk(id: StoryPortrait, mark: Mark) {
  return mark !== 'center' && (mark === 'left') === facingLeft.has(id);
}

/** Portrait ids are authoring data, not filenames. Only approved local prints
 * can ever be requested. No fetch while a story is merely sitting on the shelf. */
export function portraitFile(id: StoryPortrait): string | undefined {
  if (Object.hasOwn(GUARDIAN_PORTRAITS, id)) return GUARDIAN_PORTRAITS[id as GuardianPortraitId].file;
  return Object.hasOwn(PORTRAIT_TITLES, id) ? 'art/portraits/' + id + '.webp' : undefined;
}

export function portraitRoleTitle(id: StoryPortrait): string | undefined {
  if (Object.hasOwn(GUARDIAN_PORTRAITS, id)) return GUARDIAN_PORTRAITS[id as GuardianPortraitId].title;
  return id !== 'traveler' && Object.hasOwn(PORTRAIT_TITLES, id) ? PORTRAIT_TITLES[id as TiandaoPortrait] : undefined;
}

/** A centre cut replaces the pair; a side entrance replaces only that side.
 * A line spoken from off stage does not erase the listeners. Departed actors
 * remain in the keyed cast with opacity zero until the scene changes. */
export function castAt(beats: readonly StoryBeat[], index: number) {
  const players = new Map<StoryPortrait, Player>();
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
