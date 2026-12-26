import type { Ally, MonsterKind, Tower } from '../../../engine/caveDao/defenseTypes';
import { gradient, oval, shape, trigrams, wash, line, type Brush, JADE, GILT } from './formationInk';

const ink = '#051319', silk = '#ffedb8', red = '#ed6240', jade = '#74fad0', ice = '#b1f8ff';
const tint = { camp: '#85f2a5', sword: '#ffdf83', cannon: '#ff8854', rune: '#7cdafc', array: '#dfb4ff' };
type Miniature = MonsterKind | 'hare' | 'guardian' | 'hero' | 'clone' | 'array_elder' | 'iron_warden';

// The roof is inked from the eaves inward. Each higher tier exposes a band
// of light at the windows; the fourth changes silhouette rather than size.
function eaves(c: Brush, y: number, w: number, color: string) {
  c.save();
  c.translate(0, y);
  c.scale(w / 25, w / 25);
  shape(c, 'M-25 -4Q-17 2 -6 -10H6Q15 1 25 -4Q23 4 0 6Q-19 5 -25 -4Z',
    gradient(c, -10, 6, color, '#194144', ink), ink, 3);
  shape(c, 'M-25 -4Q-13 8 0 4Q17 6 25 -4M-11 -12Q-8 -9 0 -10Q9 -9 11 -12', undefined, GILT, 1.56);
  for (const x of [-7, -4, 0, 4, 7]) line(c, { x: x * .79, y: -8 }, { x: x * 1.92, y: 3 }, color + '84', 1.14);
  c.restore();
}

function sword(c: Brush, x: number, y: number, rotation: number, size: number, color: string) {
  c.save();
  c.translate(x, y);
  c.rotate(rotation);
  c.scale(size, size);
  shape(c, 'M-1.9 0L-2.8 -16L0 -27L2.8 -16L1.9 0Z', color, ink, 1.5);
  shape(c, 'M0 -25V-1H2L2.2 -16Z', silk);
  shape(c, 'M-6 -3L0 -1L6 -3L3 1H-3Z M-1 0H1V6H-1Z', GILT, '#884b20', .8);
  c.restore();
}

function tower(c: Brush, t: Tower) {
  const { kind, level, branch } = t;
  const color = tint[kind];
  const upper = Math.min(3, level) - 1;
  const height = 12 + upper * 5;
  const plated = level === 4;
  wash(c, 0, -4, 33, 16, color + '90');
  if (plated) {
    wash(c, 0, -23, 42, 38, color + '79');
    oval(c, 0, -22, 24, 24, undefined, GILT + '89', 1.2);
  }
  if (kind === 'array') {
    const tone = branch === 1 ? GILT : branch === 0 ? jade : color;
    for (let i = 0; i < level; i++) {
      const y = -i * 5;
      oval(c, 0, y, 25 - 2 * i, 9, ink, tone, 1.7);
      trigrams(c, 0, y, 22 - 2 * i, 7, tone);
    }
    const y = -height - 10;
    wash(c, 0, y, 24, 27, tone + 'ad');
    oval(c, 0, y, 10, 10, ink, tone, 2);
    trigrams(c, 0, y, 16, 16, tone);
    if (branch === 1) shape(c, 'M-4 -36H4V-28H-4Z', GILT);
    else if (branch === 0) shape(c, 'M5 -48L-10 -28H0L-4 -16L11 -36H1Z', silk);
    else oval(c, 0, y, 4, 4, silk);
  } else if (kind === 'cannon') {
    // Bronze tripod, handles and a compressed pearl of liquid fire.
    const tone = branch === 0 ? '#7cecfa' : '#ff7439';
    const brass = gradient(c, -29, 9, '#f4dc88', '#4a3126', '#ac7235', '#1d1e1c');
    c.save();
    c.scale(.83 + upper * .112, .83 + upper * .112);
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(sign, 1);
      shape(c, 'M7 -9L14 4H8L2 -8Z', brass, GILT);
      shape(c, 'M14 -18Q19 -29 24 -19Q25 -11 16 -12', undefined, GILT, 2.6);
      if (level >= 2) shape(c, 'M16 -8Q12 -17 27 -28Q23 -18 25 -15Z', brass, tone, 1.6);
      c.restore();
    }
    shape(c, 'M-19 -20Q-19 1 0 -1Q19 0 19 -20Z', brass, ink, 2);
    shape(c, 'M-16 -13Q0 -6 16 -13M-7 -8L0 -16L7 -8L0 -3Z', undefined, GILT, 1.47);
    oval(c, 0, -20, 20, 6, ink, GILT, 1.88);
    oval(c, 0, -20, 15, 4, tone);
    wash(c, 0, -24, 26, 25, tone + 'de');
    if (branch === 0) {
      shape(c, 'M3 -48L-11 -30L-1 -32L-6 -19L11 -37H2Z', ice, '#117085', 1.14);
    } else {
      shape(c, 'M-12 -20Q-15 -26 -10 -31L-7 -25Q1 -32 -2 -44Q11 -36 8 -28L12 -33Q18 -23 9 -20Z', tone, GILT, 1.2);
      shape(c, 'M-6 -20Q2 -25 2 -35Q10 -27 6 -20Z', '#fff6bd');
      if (branch === 1) for (const side of [-1, 1]) {
        shape(c, 'M' + side * 13 + ' -22q' + side * 12 + ' -9 ' + side * 5 + ' -20q0 7 ' + side * -7 + ' 13Z', '#ffb43d', silk);
      }
    }
    c.restore();
  } else if (kind === 'rune') {
    const shade = branch === 0 ? '#d9a4ff' : ice;
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      shape(c, 'M8 2L17 -14L22 -8L20 -1Z M15 -9L12 -18L21 -31L23 -20Z', '#172b40', shade, 1.43);
      if (level >= 2) shape(c, 'M5 -2L9 -25L7 -37L13 -27L10 -12Z', '#5f97b2', '#d1faff');
      c.restore();
    }
    oval(c, 0, -5, 22, 7, '#143545', shade, 1.8);
    oval(c, 0, -6, 14, 4, '#46bdd2', ice);
    wash(c, 0, -height - 5, 27, 27, shade + 'cf');
    c.translate(0, -height - 8);
    if (branch === 0) {
      oval(c, 0, 0, 15, 15, '#312541', shade, 1.8);
      trigrams(c, 0, 0, 14, 14, shade);
      shape(c, 'M0 -9A9 9 0 0 0 0 9A4.5 4.5 0 0 0 0 0A4.5 4.5 0 0 1 0 -9Z', '#fff3db');
      oval(c, 0, -4, 1.5, 1.5, '#312541');
      oval(c, 0, 4, 1.5, 1.5, '#fff3db');
    } else {
      oval(c, 0, 0, 11 + upper * 1.5, 11 + upper * 1.5, undefined, shade, 1.35);
      shape(c, 'M0 -15L9 -1L0 13L-9 -1Z', '#115376', ice, 1.7);
      shape(c, 'M0 -12L6 -1L0 9L-2 -2Z', silk);
      if (branch === 1) shape(c, 'M-12 -2Q-23 -12 -13 -21L-7 -7M12 -2Q23 -12 13 -21L7 -7', GILT, ink, 1.2);
    }
  } else {
    c.fillStyle = '#1b2925';
    c.fillRect(-16, -height, 32, height + 4);
    for (const x of [-14, -7, 0, 7, 14]) {
      c.fillStyle = x % 2 ? '#f3b04f' : '#b77539'; c.fillRect(x - 2, -height, 4, height);
      c.fillStyle = x % 2 ? silk : GILT; c.fillRect(x - 1.5, -height + 2, 1.4, height - 4);
    }
    if (kind === 'camp') {
      for (const side of [-1, 1]) {
        c.save(); c.scale(side, 1);
        shape(c, 'M17 2V-22L27 -28L27 -2Z', '#0a312c', color, 1.27);
        shape(c, 'M18 -3L25 -8M18 -8L25 -13M18 -13L25 -18', undefined, GILT, 1.2);
        c.restore();
      }
      shape(c, 'M-5 4V-8L0 -12L5 -8V4Z', ink, color, 1.3);
      eaves(c, -height, 27, color);
      if (level >= 2) eaves(c, -height - 7, 16, color);
      if (branch === 0) {
        shape(c, 'M-11 -36L0 -41L11 -36L9 -25L0 -19L-9 -25Z', '#175449', GILT, 2);
        shape(c, 'M-7 -31L0 -37L7 -31L0 -26Z', jade);
      } else if (branch === 1) {
        sword(c, 5, -20, -.65, 1.05, jade);
        sword(c, -5, -20, .65, 1.05, silk);
      } else {
        c.translate(0, -height);
        shape(c, 'M-3 -8V-23L13 -19L7 -16L12 -13L-3 -13Z', '#48b083', GILT, 1.35);
      }
    } else {
      eaves(c, -10, 24, color);
      for (let i = 0; i < upper; i++) eaves(c, -17 - i * 6, 19 - i * 4, color);
      if (branch === 1) {
        oval(c, 0, -29, 14, 14, '#ffe7a8', '#fff9bf');
        oval(c, -4, -33, 12, 12, '#1c3a43');
        sword(c, -7, -21, .65, 1.31, '#fff8cd');
      } else {
        const n = branch === 0 ? 3 : upper;
        for (let k = -n; k <= n; k++) sword(c, k * 4, -height - 1, k * .27, 1.1 - Math.abs(k) * .12, branch === 0 ? jade : silk);
        if (branch === 0) for (const sign of [-1, 1]) {
          c.save(); c.scale(sign, 1);
          shape(c, 'M7 -6C27 -8 11 -20 23 -27Q33 -33 22 -37', undefined, '#91f790', 2.7);
          c.restore();
        }
      }
    }
  }
  const first = -(level - 1) * 3.4;
  oval(c, 0, 10.5, 6 + (level - 1) * 3.6, 4.5, ink, color, .98);
  for (let i = 0; i < level; i++) oval(c, first + 6.8 * i, 10.5, 1.95, 1.95, plated ? GILT : color);
}

function adept(c: Brush, who: 'hero' | 'guardian' | 'clone') {
  const main = who === 'hero';
  const tone = main ? silk : who === 'clone' ? '#8eeaff' : JADE;
  const shade = main ? '#ebecda' : who === 'clone' ? '#419cc4' : '#2e8572';
  if (main) {
    wash(c, 0, -15, 22, 30, '#ffcd7199');
    shape(c, 'M-4 -20Q-12 -27 -19 -21Q-16 -24 -10 -17L-21 -15Q-12 -10 1 -18Z', '#d74428', GILT, .86);
    sword(c, 4, -8, .78, .88, '#d3fef0');
  } else sword(c, 4, -7, .92, .72, tone);
  shape(c, 'M-6 -18L-13 -8L-8 -9L-13 -1L-3 -4L0 0L10 -2L7 -10L13 -9L6 -18Z',
    gradient(c, -17, 0, shade, shade, '#155055'), ink, 2.6);
  shape(c, 'M-4 -18L-1 -10L-5 -2L1 -6L7 -2L2 -15L6 -19Z', tone);
  shape(c, 'M-6 -13H6M-6 -11H5', undefined, '#653f2c', 1.4);
  shape(c, 'M-5 -19L-7 -25L-3 -31H4L7 -25L5 -19L0 -17Z', '#17262c', ink, 2);
  shape(c, 'M-4 -24L5 -25L4 -20L1 -18L-3 -20Z', '#ffd1a3');
  if (main) {
    oval(c, -1, -31, 3.8, 3.9, '#152331', ink, 1.2);
    shape(c, 'M-8 -29L6 -31M-8 -28Q-11 -21 -15 -21', undefined, GILT, 1.51);
  } else {
    shape(c, 'M-9 -25L0 -33L9 -25L0 -23Z', '#345a57', tone, 1.1);
    shape(c, 'M-4 -21H4', undefined, jade, 1.45);
  }
}

function monster(c: Brush, kind: MonsterKind | 'hare') {
  if (kind === 'thunder_hawk') {
    monster(c, 'crow');
    shape(c, 'M-25 -31L-8 -23L-15 -22L-4 -12M25 -31L8 -23L15 -22L4 -12', ice, jade, 2);
  } else if (kind === 'splitter' || kind === 'mite' || kind === 'boss_venom') {
    const n = kind === 'mite' ? 3 : 6;
    for (let i = 0; i < n; i++)
      oval(c, 12 - i * 5, -7 - Math.sin(i) * 3, 7, 7, '#355d37', jade, 1.3);
    shape(c, 'M-15 -9L-20 -19L-8 -12L-3 -19L-3 -9Z', jade, ink, 1);
    if (kind === 'boss_venom') trigrams(c, 0, -14, 23, 22, '#caff64');
  } else if (kind === 'burrower' || kind === 'armored_rhino') {
    monster(c, 'golem');
    shape(c, 'M-2 -14L-23 -27L-14 -10Z', silk, ink, 1.5);
    if (kind === 'armored_rhino') shape(c, 'M-12 -16L2 -31L16 -16L3 -6Z', '#648595', ice, 2);
  } else if (kind === 'venom_toad') {
    oval(c, 0, -8, 17, 10, '#557028', jade, 1.6);
    for (const x of [-9, 9]) oval(c, x, -17, 5, 5, red, silk, 2);
    shape(c, 'M-12 -6Q0 -12 12 -6', undefined, ink, 2);
  } else if (kind === 'thief' || kind === 'boss_wolf') {
    monster(c, 'wolf');
    if (kind === 'thief') oval(c, 4, -16, 7, 7, '#8b5151', GILT, 1.5);
    else shape(c, 'M-17 -18L-21 -34L-9 -25L0 -38L11 -24L18 -33L14 -18Z', '#22464c', jade, 2);
  } else if (kind === 'boss_frost' || kind === 'boss_ember') {
    monster(c, 'lord');
    const tone = kind === 'boss_frost' ? ice : '#ff6c29';
    for (const x of [-16, 0, 16]) shape(c, 'M' + x + ' -15l-6 -19l6 -11l6 11Z', tone, ink, 1.5);
    wash(c, 0, -20, 34, 33, tone + 'ae');
  } else if (kind === 'shaman' || kind === 'frost_wraith') {
    monster(c, kind === 'shaman' ? 'summoner' : 'mist');
    const tone = kind === 'shaman' ? jade : ice;
    trigrams(c, 0, -18, 18, 18, tone);
    shape(c, 'M0 -28V-13M-7 -20H7', undefined, tone, 3);
  } else if (kind === 'banner_demon' || kind === 'bulwark' || kind === 'mirror_fiend') {
    monster(c, 'guard');
    if (kind === 'banner_demon') shape(c, 'M11 0V-40L-15 -32L11 -22', red, GILT, 2);
    else if (kind === 'bulwark') shape(c, 'M-14 -17L-4 -22L5 -17V-6L-4 1L-14 -6Z', '#57392a', silk, 2);
    else oval(c, -4, -13, 12, 13, '#6bb8d4', ice, 2);
  } else if (kind === 'crow') {
    for (const sign of [1, -1]) {
      c.save(); c.scale(sign, 1);
      shape(c, 'M0 -8Q8 -26 25 -26L18 -20L25 -21L15 -15L20 -16L8 -6L2 -4Z',
        gradient(c, -25, -6, '#ff994f', '#c62723', '#390d20'), '#190e1d', 3);
      shape(c, 'M2 -10Q12 -27 26 -26L17 -20L22 -20', undefined, '#e7ffff', 2.34);
      shape(c, 'M2 -8L13 -20L8 -10Z', '#ffcb68');
      c.restore();
    }
    shape(c, 'M-3 -1L-6 -12L-2 -19L5 -18L10 -13L5 -12L3 -1L-3 5Z', ink, red, 1.2);
    oval(c, 2, -15, 2.1, 1.3, '#ffde77');
    shape(c, 'M-3 -3L0 6L4 -5', undefined, '#bdefff', 1.63);
  } else if (kind === 'wolf') {
    shape(c, 'M-9 -12L-11 -4L-18 -1L-11 -2L-6 -7L4 -5L12 1L10 -6L20 -10L14 -15L12 -22L7 -16L-3 -15L-11 -10Q-18 -9 -21 -17Q-23 -6 -12 -7Z',
      '#4d3651', ink, 2.9);
    shape(c, 'M-14 -10L0 -18L-4 -13L12 -19L10 -12L4 -8L2 -12Z', '#ca8486');
    oval(c, 12, -13, 2.7, 1.4, '#ffef9c');
  } else if (kind === 'hare') {
    oval(c, -2, -6, 8, 6, '#b9b7c2', ink, 1.68);
    oval(c, 4, -11, 5, 5, '#ddd6cf', ink);
    oval(c, 2, -17, 1.8, 6, '#ddd6cf', ink, .83, -.39);
    oval(c, 6, -17, 1.8, 6, '#ddd6cf', ink, .83, .23);
    oval(c, 6, -11, 1.4, 1.4, '#a54c49');
  } else if (kind === 'golem') {
    shape(c, 'M-13 -1L-10 -8L-18 -11L-14 -23L-7 -24L0 -30L10 -25L16 -23L19 -13L13 -9L15 -1L6 0L1 -5L-2 0Z',
      gradient(c, -30, 2, '#dfb690', '#6a6559', '#353342'), ink, 2.88);
    shape(c, 'M-11 -22L-5 -14L5 -16L11 -23M-8 -14L-13 -9M8 -16L12 -10', undefined, ink, 2.1);
    shape(c, 'M-4 -21L1 -26L6 -21L1 -17Z', '#ff6d2d', GILT, 1.5);
  } else if (kind === 'lord' || kind === 'chief') {
    const lord = kind === 'lord';
    const tone = lord ? '#ea8851' : '#ce5139';
    if (lord) {
      wash(c, 0, -15, 32, 33, '#c52b61b9');
      oval(c, 0, -16, 20, 20, '#490f29', '#ffac57', 1);
      trigrams(c, 0, -16, 18, 18, '#e58c70');
    }
    for (const sign of [-1, 1]) {
      c.save(); c.scale(sign, 1);
      shape(c, 'M0 -3L11 1L10 -6L19 -2L15 -12L23 -19L13 -22L8 -30L0 -26Z', '#311422', ink, 2);
      shape(c, 'M1 -6L8 -16L18 -17L10 -13L15 -9L9 -9Z', tone);
      shape(c, 'M5 -23Q19 -24 20 -37Q18 -33 13 -31L15 -36Q11 -31 4 -30Z', GILT, ink, 1.5);
      if (lord) shape(c, 'M8 -11Q25 -12 29 -31Q30 -4 21 -8L26 -4L15 -6Z', '#a72e4a', '#ffc174', 1.33);
      c.restore();
    }
    shape(c, 'M-10 -24L-4 -30L0 -37L5 -29L11 -24L8 -16L0 -10L-7 -15Z', '#842b43', '#ffcc80', 1.25);
    shape(c, 'M-9 -24L0 -20L9 -24L6 -16L0 -13L-6 -17Z', ink);
    shape(c, 'M-8 -21L-2 -19M8 -21L2 -19', undefined, silk, 1.95);
    shape(c, 'M-4 -16L0 -6L4 -16L0 -14Z', tone);
  } else {
    const pale = kind === 'bone' || kind === 'summoner';
    const tone = pale ? '#d9cfbb' : kind === 'mist' ? '#b088e1' : red;
    const shade = kind === 'guard' ? '#681833' : kind === 'summoner' ? '#642f63' : '#332641';
    if (kind === 'summoner') {
      line(c, { x: -12, y: 0 }, { x: -11, y: -28 }, '#e7c383', 2);
      wash(c, -11, -30, 12, 12, '#cc91ffcf');
      oval(c, -11, -30, 4, 4, '#b975df', silk, 1.15);
    }
    shape(c, 'M-12 -1L-9 -10L-13 -14L-5 -20H6L12 -15L8 -8L11 -1L2 -5L-3 0L-6 -4Z', shade, ink, 2.5);
    shape(c, 'M-10 -9L0 -16L10 -9L5 -10L0 -4L-5 -10Z', tone);
    shape(c, 'M-9 -19L-5 -26L0 -28L7 -26L9 -20L6 -14H-5Z', pale ? tone : shade, ink, 2.55);
    if (!pale && kind !== 'mist') shape(c, 'M-5 -21L-11 -27L-10 -18L-6 -16M5 -21L11 -27L10 -18L6 -16', tone, '#431820', 1.23);
    for (const sign of [-1, 1]) oval(c, sign * 3.6, -20, 2.5, 1.46, pale ? ink : '#ffb47c', undefined, 1, -sign * .31);
    if (kind === 'guard') {
      shape(c, 'M8 -4L14 -15L20 -24L20 -10L14 -2Z', '#c49868', ink, 1.68);
      shape(c, 'M-9 -12L-4 -15L-2 -8L-9 -2L-15 -9Z', '#491920', '#e69860', 1.56);
    } else if (kind === 'bomber') {
      oval(c, 3, -8, 9, 9, '#9a2715', '#ffb467', 1.55);
      shape(c, 'M0 -4L5 -9L6 -16L9 -10L8 -5Z', '#ffed90');
      wash(c, 4, -9, 16, 16, '#ff542aa2');
    } else if (kind === 'mist') {
      shape(c, 'M-10 -4Q-18 -23 -5 -27Q-20 -9 -10 -9L-2 -5L-14 1Z', '#b1b9eb');
      wash(c, 0, -14, 25, 21, '#d0bbff94');
    }
  }
}

// Painted lazily and cached per tower or actor. A held frame only
// blits small textures; the simulation does not own a canvas or an atlas.
export class ValleyAtlas {
  private readonly sheets = new Map<string, HTMLCanvasElement>();
  private stamp(c: Brush, key: string, x: number, y: number, s: number, draw: (brush: Brush) => void) {
    let sheet = this.sheets.get(key);
    if (!sheet) {
      sheet = document.createElement('canvas');
      sheet.width = 240; sheet.height = 240;
      const b = sheet.getContext('2d');
      if (!b) return;
      b.setTransform(3, 0, 0, 3, 120, 174);
      b.lineJoin = 'round'; b.lineCap = 'round';
      draw(b);
      this.sheets.set(key, sheet);
    }
    c.drawImage(sheet, x - 40 * s, y - 58 * s, 80 * s, 80 * s);
  }

  structure(c: Brush, t: Tower, x: number, y: number, scale: number) {
    this.stamp(c, t.kind + t.level + t.branch, x, y, scale, b => tower(b, t));
  }

  actor(c: Brush, kind: Miniature, x: number, y: number, scale: number) {
    this.stamp(c, kind, x, y, scale, b => {
      if (kind === 'hero' || kind === 'guardian' || kind === 'clone') adept(b, kind);
      else if (kind === 'iron_warden' || kind === 'array_elder') {
        adept(b, 'hero');
        if (kind === 'iron_warden') shape(b, 'M-18 -24L-4 -30L8 -24V-8L-4 1L-18 -8Z', '#416677', GILT, 2);
        else {
          shape(b, 'M15 0V-36', undefined, GILT, 2);
          trigrams(b, 15, -36, 10, 10, jade);
          oval(b, 15, -36, 4, 4, jade);
        }
      } else monster(b, kind);
    });
  }
}

export function allyStamp(ally: Ally): Miniature {
  return ally.kind === 'guard' ? 'guardian' : ally.kind;
}
