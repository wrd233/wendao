import { Score } from './acoustics';
import type { InkCue, InkNote } from './inkTypes';

type Form = Extract<InkCue, { kind: 'stroke' }>['form'];
const forms = { sword: 'sword', body: 'heavy', poison: 'poison', thunder: 'thunder', formation: 'star' } as const;
const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];

function stroke(form: Form, skill = false) {
  const s = new Score();
  switch (form) {
    case 'sword':
      if (skill) s.ring('jade', .086, 986, .39, .038).ring('jade', .13, 1318, .35, .021);
      return s.air(0, 2290, 530, .15, .047, .33).ring('iron', .033, 752, .34, .088);
    case 'heavy':
      if (skill) s.air(.11, 740, 90, .31, .058).ring('iron', .11, 137, .53, .061);
      return s.air(0, 830, 140, .21, .071, .35).bend(.058, 172, 62, .24, .14)
        .ring('wood', .059, 301, .16, .058);
    case 'poison':
      if (skill) s.air(.09, 310, 1750, .34, .049, .43).bend(.16, 340, 196, .34, .038);
      return s.air(0, 1020, 260, .32, .058, .26).air(.04, 1980, 420, .19, .026)
        .bend(.051, 458, 173, .21, .042);
    case 'thunder':
      if (skill) s.air(.103, 2250, 260, .16, .053).bend(.123, 129, 45, .54, .102);
      return s.air(0, 2480, 370, .12, .045, .04).air(.045, 1810, 120, .18, .067)
        .bend(.013, 225, 63, .27, .114);
    case 'star':
      if (skill) s.ring('bronze', 0, 196, .91, .038).ring('jade', .114, 880, .62, .027);
      return s.ring('jade', 0, 392, .53, .067).ring('jade', .059, 587.33, .48, .044)
        .air(0, 370, 2430, .24, .015, .56);
  }
}

function oldInk(name: string, notes: readonly InkNote[]) {
  const s = new Score();
  // Keep the tower's pentatonic kill / pickup counts and octave separation.
  // A shell cracking open precedes the short, hollow jade answer.
  const hz = notes[0]?.[2];
  if (hz > 15 && hz < 4000) {
    if (name === '连斩') return s.ring('wood', 0, hz, .121, .056).ring('jade', .012, hz, .226, .023);
    if (name === '拾珠') return s.bend(0, hz * .67, hz, .067, .017)
      .ring('wood', 0, hz * .5, .077, .014).ring('jade', .012, hz, hz > 1200 ? .119 : .149, .018);
    if (name === '金钟') return s.ring('bronze', 0, hz, .81, .077).air(0, 1100, 596, .076, .018);
    if (name === 'old-chime') return s.ring('bronze', 0, hz, 2.13, .062);
  }
  if (name === 'red-wax') return cueScore({ kind: 'seal' });
  for (const [tone, from, to, seconds, peak, at = 0] of notes.slice(0, 12)) {
    if (!(from >= 15 && from <= 15000 && to >= 15 && to <= 15000 &&
        at >= 0 && at <= 3 && seconds >= .003 && seconds <= 4 && peak > 0)) continue;
    const gain = Math.min(.13, peak);
    if (tone === 'brush') s.air(at, from, to, seconds, gain);
    else if (Math.abs(from - to) >= from * .1) s.bend(at, from, to, seconds, gain);
    else s.ring(tone === 'triangle' ? 'stone' : 'jade', at, to, seconds, gain);
  }
  return s;
}

export function cueScore(cue: InkCue): Score {
  const s = new Score();
  switch (cue.kind) {
    case 'ink': return oldInk(cue.name, cue.notes);
    case 'preview':
      switch (cue.track) {
        case 'music': return s.silk(0, 220, 1.86, .138, 'qin').air(0, 2150, 420, .041, .029);
        case 'ambient': return s.air(0, 395, 918, .69, .044, .36).bend(.14, 524, 879, .171, .041);
        case 'effects': return s.ring('wood', 0, 350, .14, .078).ring('jade', .042, 784, .31, .034);
      }
      break;
    case 'tap-wood': return s.ring('wood', 0, 383, .068, .046).air(0, 1190, 420, .033, .008);
    case 'tap-jade': return s.ring('jade', 0, 852, .115, .038).ring('stone', 0, 492, .045, .012);
    case 'sheet-open': return s.air(0, 520, 2050, .126, .021, .42).air(.03, 917, 460, .085, .012);
    case 'sheet-close': return s.air(0, 1710, 370, .092, .023).ring('wood', .061, 302, .055, .014);
    case 'deny': return s.ring('wood', 0, 202, .059, .058).ring('wood', .065, 159, .063, .043);
    case 'breath': return s.air(0, 1750, 610, .137, .014, .25).air(.027, 540, 986, .14, .008);
    case 'page': return s.air(0, 880, 2410, .147, .026, .53).air(.076, 2040, 530, .183, .031, .23);
    case 'unroll':
      return s.ring('wood', 0, 266, .13, .039).air(0, 427, 2210, .41, .053, .54)
        .air(.21, 1670, 573, .34, .052, .31).ring('wood', .434, 313, .18, .029);
    case 'seal':
      return s.air(0, 780, 261, .113, .056, .08).bend(.006, 169, 79, .207, .131)
        .ring('wood', .005, 292, .13, .055).ring('bronze', .076, 523.25, .91, .043);
    case 'inspect':
      return s.air(0, 452, 1200, .181, .038, .36).ring('stone', .107, 659, .39, .064);
    case 'haggle': return s.ring('wood', 0, 464, .104, .072).ring('wood', .077, 387, .139, .061);
    case 'gavel':
      return s.ring('wood', 0, 182, .28, .146).air(0, 1870, 172, .138, .036, .05)
        .ring('wood', .059, 346, .16, .034);
    case 'draw':
      return s.air(0, 439, 2820, .216, .077, .67).ring('iron', .094, 696, .78, .085)
        .ring('iron', .118, 701, .52, .021);
    case 'heat': return s.air(0, 244, 830, .33, .048, .55).air(.153, 1443, 250, .094, .039);
    case 'golden': return s.ring('jade', 0, 880, .94, .071).ring('jade', .027, 1320, .47, .019);
    case 'pill':
      return s.ring('wood', 0, 247, .23, .077).ring('stone', .071, 392, .76, .072)
        .ring('jade', .148, 587.33, .83, .046);
    case 'landmark': return s.ring('stone', 0, 681, .253, .058).air(0, 2641, 740, .054, .016);
    case 'scan':
      return s.air(0, 412, 1930, .49, .032, .32).bend(.021, 318, 552, .28, .055)
        .ring('jade', .113, 587.33, .893, .046).ring('jade', .286, 880, .79, .025);
    case 'confluence':
      return s.ring('bronze', 0, 261.63, 2.51, .095).ring('stone', .15, 392, 1.88, .047)
        .ring('jade', .362, 523.25, 1.32, .029);
    case 'charge':
      return s.air(0, 98, 472, .73, .078, .79).ring('bronze', .053, 98, 1.26, .072);
    case 'chime': return s.ring('jade', 0, scale[Math.abs(Math.trunc(cue.step)) % scale.length] ?? 523, .32, .045)
      .ring('wood', 0, 338, .081, .017);
    case 'breakthrough':
    case 'awakening': {
      const root = cue.kind === 'awakening' ? 146.83 : 130.81;
      s.ring('bronze', 0, root, 1.83, .071).air(0, 198, 1720, .49, .043, .63);
      for (const [index, ratio] of [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3].entries()) {
        s.ring(index < 2 ? 'stone' : 'jade', .159 + index * .143, root * 3 * ratio, 1 + index * .17, .051);
      }
      if (cue.kind === 'awakening') s.silk(.983, 587.33, 1.71, .066, 'harmonic');
      return s;
    }
    case 'style': return stroke(forms[cue.style], true);
    case 'stroke': return stroke(cue.form);
    case 'swing': return stroke('sword');
    case 'clash': return s.ring('iron', 0, 1084, .15, .044).air(0, 1310, 510, .11, .034);
    case 'thunder':
      return s.air(0, 2400, 570, .12, .061, .09).air(.045, 518, 123, .52, .089)
        .bend(.03, 168, 46, .51, .147).air(.277, 810, 81, .48, .049);
    case 'crit': return s.ring('iron', 0, 736, .292, .081).ring('iron', .014, 751, .21, .036)
      .air(0, 1705, 570, .113, .036);
    case 'parry': return s.ring('bronze', 0, 287, .86, .092).ring('iron', 0, 849, .191, .051)
      .air(0, 1680, 458, .084, .046);
    case 'poise': return s.bend(0, 163, 53, .386, .148).air(0, 697, 105, .272, .077)
      .ring('stone', .018, 361, .372, .062);
    case 'dodge': return s.air(0, 1660, 319, .264, .053, .28)
      .air(.09, 643, 1470, .187, .027, .63).ring('stone', .083, 330, .24, .023)
      .ring('jade', .12, 493, .58, .047);
    case 'forge': return s.ring('iron', 0, 734, .547, .092).ring('wood', 0, 231, .208, .072)
      .air(0, 2440, 490, .19, .046).ring('iron', .094, 1467, .296, .023);
    case 'event': return s.air(0, 620, 1280, .188, .049, .44).ring('wood', .107, 327, .21, .049);
  }
}
