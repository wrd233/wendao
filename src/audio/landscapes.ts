import { Score, type Room, type StringKind } from './acoustics';
import type { InkScene } from './inkTypes';

// Centre, resonance, independent tape speed, level. The beds are deliberately
// quiet: a gust changes the colour of air, not the apparent size of the room.
export const textures = {
  pine: [297, 1.6, .91, .054],
  snow: [1140, 1.4, 1.067, .021],
  rain: [1890, .91, 1.16, .025],
  water: [511, 1.1, .812, .036],
  charcoal: [191, .92, .732, .064],
  iron: [712, 17, 1.21, .086],
  vault: [123, 9, 1.04, .153],
} as const;

export type Texture = keyof typeof textures;
export type Grain = 'drop' | 'ember' | 'wake' | 'twig' | 'rust' | 'ice';
type Instrument = StringKind | 'bell' | 'none';
interface Landscape {
  room: Room;
  air: Partial<Record<Texture, number>>;
  grain: Grain;
  interval: number;
  voice: Instrument;
  key: 'shang' | 'yu' | 'zhi';
}

export const landscapes: Record<InkScene, Landscape> = {
  mountain: { room: 'mountain', air: { pine: 1, snow: .37 }, grain: 'twig', interval: 6, voice: 'qin', key: 'shang' },
  rain: { room: 'water', air: { rain: .93, water: .84, pine: .34 }, grain: 'drop', interval: 1.16, voice: 'zheng', key: 'yu' },
  snow: { room: 'mountain', air: { pine: .57, snow: .83 }, grain: 'ice', interval: 6, voice: 'harmonic', key: 'yu' },
  incense: { room: 'cave', air: { charcoal: .94, rain: .21 }, grain: 'ember', interval: 2.25, voice: 'qin', key: 'zhi' },
  mist: { room: 'mountain', air: { pine: .69, water: .47, snow: .29 }, grain: 'wake', interval: 4, voice: 'harmonic', key: 'shang' },
  lantern: { room: 'water', air: { water: .9, pine: .54 }, grain: 'wake', interval: 4.2, voice: 'bell', key: 'yu' },
  blade: { room: 'cave', air: { iron: .73, pine: .63, snow: .41 }, grain: 'rust', interval: 6, voice: 'qin', key: 'zhi' },
  pond: { room: 'mountain', air: { snow: .63, water: .39, pine: .56 }, grain: 'drop', interval: 3.4, voice: 'harmonic', key: 'yu' },
  tomb: { room: 'cave', air: { iron: .9, vault: .54, snow: .45 }, grain: 'rust', interval: 5.2, voice: 'zheng', key: 'zhi' },
  kiln: { room: 'cave', air: { charcoal: 1, rain: .24, vault: .35 }, grain: 'ember', interval: 1.21, voice: 'qin', key: 'shang' },
  ferry: { room: 'water', air: { rain: .77, water: 1, vault: .44 }, grain: 'drop', interval: 1.4, voice: 'zheng', key: 'yu' },
  stars: { room: 'cave', air: { vault: 1, iron: .36, pine: .46 }, grain: 'ice', interval: 5.4, voice: 'bell', key: 'zhi' },
  map: { room: 'mountain', air: { water: .69, pine: .84, snow: .32 }, grain: 'wake', interval: 3.8, voice: 'qin', key: 'zhi' },
  market: { room: 'water', air: { water: .91, rain: .29, pine: .33 }, grain: 'wake', interval: 2.8, voice: 'bell', key: 'yu' },
  alchemy: { room: 'cave', air: { charcoal: .81, rain: .18, pine: .39 }, grain: 'ember', interval: 1.83, voice: 'zheng', key: 'shang' },
  battle: { room: 'battle', air: { pine: .32, iron: .21 }, grain: 'rust', interval: 9, voice: 'none', key: 'zhi' },
};

export function particle(grain: Grain) {
  const s = new Score();
  switch (grain) {
    case 'drop': return s.air(0, 2360, 710, .051, .018, .07).bend(.008, 639, 1239, .117, .018)
      .air(.029, 630, 354, .123, .014);
    case 'ember': return s.air(0, 3790, 910, .048, .019, .08).air(.035, 1804, 490, .052, .013);
    case 'wake': return s.air(0, 320, 720, .73, .019, .57).air(.34, 1180, 327, .68, .014, .4);
    case 'twig': return s.air(0, 643, 1132, .5, .012, .61).air(.238, 1280, 412, .44, .011, .29);
    case 'rust': return s.air(0, 420, 1083, .67, .011, .55).ring('iron', .23, 413, .87, .006);
    case 'ice': return s.air(0, 1250, 381, .43, .012, .43).air(.17, 2760, 833, .24, .006);
  }
}

// The same five pitches, a different resting note. A breath can end without
// a reply. Neither the reply nor the length of the following rest is looped.
const tones = {
  shang: [146.83, 164.81, 196, 220, 261.63],
  yu: [110, 130.81, 146.83, 164.81, 196],
  zhi: [196, 220, 261.63, 293.66, 329.63],
};
export function phrase({ voice, key }: Landscape, degree: number, reply: boolean) {
  const s = new Score();
  const hz = tones[key][degree];
  if (voice === 'none') return s;
  if (voice === 'bell') return s.ring('bronze', 0, hz * 1.5, 3.41, .028);
  const pitch = voice === 'qin' ? hz : hz * 2;
  s.silk(0, pitch, 2.37, voice === 'zheng' ? .031 : .037, voice)
    .air(0, 762, 197, .076, .009);
  if (reply) s.silk(.69, 2 * tones[key][(degree + 2) % 5], 1.97, .021, 'harmonic');
  return s;
}
