import type { Point, Valley } from '../../../engine/caveDao/defenseTypes';
import { contour, grain, oval, line, wash, shape, gradient, trigrams, GILT, TAU, type Brush, type Pigment } from './formationInk';
import { project, type ValleyView } from './valleyView';

type Ink = {
  dusk: string; sky: string; far: string; mist: string; moon: string; bed: string;
  slope: string; moss: string; gravel: string; trail: string; rim: string; leaf: string;
};
export const valleysInk: Record<number, Ink> = {
  1: { dusk: '#142e36', sky: '#91ad9d', far: '#18393e', mist: '#addec6', moon: '#fff1bf', bed: '#0d2930',
    slope: '#24463f', moss: '#46604c', gravel: '#695f4a', trail: '#b09c6f', rim: '#e9d8a1', leaf: '#78a961' },
  2: { dusk: '#0f273e', sky: '#a3c3ce', far: '#1f4157', mist: '#bbeaff', moon: '#ecfbff', bed: '#132538',
    slope: '#28445a', moss: '#446471', gravel: '#52656c', trail: '#97a5a0', rim: '#dcf5e7', leaf: '#b4d7dc' },
  3: { dusk: '#351f2b', sky: '#d38159', far: '#4c3135', mist: '#f4aa71', moon: '#ffcb7d', bed: '#251c28',
    slope: '#492b2e', moss: '#66483b', gravel: '#795143', trail: '#bc875b', rim: '#ffd69b', leaf: '#dc6234' },
  4: { dusk: '#1a1e37', sky: '#978aa8', far: '#302b4a', mist: '#e8dafa', moon: '#ece1f2', bed: '#14192a',
    slope: '#363348', moss: '#565462', gravel: '#716566', trail: '#a69482', rim: '#e7e4d0', leaf: '#8f87a9' },
  5: { dusk: '#141c36', sky: '#d4a76d', far: '#28374f', mist: '#f0dac3', moon: '#ffe8a7', bed: '#101a30',
    slope: '#2d3a51', moss: '#515661', gravel: '#73644e', trail: '#ac9574', rim: '#efca86', leaf: '#cc963e' },
};
type Roll = () => number;
const dark = '#07151d';
const distance = (p: Point, q: Point) => Math.hypot(q.x - p.x, q.y - p.y);

// A ragged upper contour and a lower cut of dark wet stone. The uneven
// vertical folds follow the local profile instead of crossing the skyline.
function cliff(c: Brush, r: Roll, x: number, y: number, w: number, h: number, tone: string, light: string, snow: boolean) {
  c.save();
  c.translate(x, y);
  const lean = r() * .72 - .36, width = .12 + r() * .23;
  const flank = (sign: number) => {
    const steep = .92 + r() * 1.14, phase = r() * TAU;
    return Array.from({ length: 18 }, (_, i) => {
      const t = i / 17;
      return {
        x: w * (sign * (width + (1 - width) * t ** steep + .055 * Math.sin(phase + 17 * t) + .082 * r()) + lean * t),
        y: h * (t + .056 * r()),
      };
    });
  };
  const left = flank(-1), right = flank(1);
  // An uneven summit breaks the straight cut between the two ink washes.
  const crown = Array.from({ length: 7 }, (_, i) => {
    const t = (i + 1) / 8;
    return { x: left[0].x * (1 - t) + right[0].x * t,
      y: left[0].y * (1 - t) + right[0].y * t - w * Math.sin(t * Math.PI) * (.09 + .035 * Math.sin(x + 21 * t)) };
  });
  contour(c, [...left.slice().reverse(), ...crown, ...right], gradient(c, 0, h, tone, tone + 'eb', tone + '00'));
  // Interpolate between the two banks instead of clipping thousands of
  // translucent strokes through a different full-height mask per summit.
  for (let n = 0; n < 23; n++) {
    const t = .09 + r() * .82, first = Math.floor(r() ** 2 * 11);
    const count = Math.min(16 - first, 3 + Math.floor(r() * 8));
    const crease = Array.from({ length: count }, (_, j) => {
      const a = left[first + j], b = right[first + j];
      return { x: a.x + (b.x - a.x) * t + (r() - .5) * w * .08, y: a.y + (b.y - a.y) * t };
    });
    contour(c, crease, undefined, t < .48 ? light + '22' : '#0208124a', .5 + r() ** 3 * w * .105);
  }
  contour(c, left.slice(0, 10), undefined, light + '7d', snow ? 4 : 1.3);
  contour(c, [left[0], ...crown, right[0]], undefined, light + 'b0', snow ? 7 : 1.6);
  if (snow) {
    for (let n = 0; n < 14; n++) {
      const p = left[Math.floor(6 * r())];
      oval(c, p.x + r() * w * .23, p.y, 2 + r() * w * .11, 1 + r() ** 2 * 3.1, '#d5f1ef7d');
    }
  }
  c.restore();
}

function pine(c: Brush, r: Roll, x: number, y: number, size: number, light: string, bare = false) {
  c.save();
  c.translate(x, y);
  c.scale(size / 50, size / 50);
  const lean = r() * 16 - 8;
  const branch = Array.from({ length: 9 }, (_, i) => ({ x: lean * i / 8 + r() * 3, y: -6 * i }));
  contour(c, branch, undefined, dark, 2.5);
  for (let i = 3; i <= 8; i++) {
    const a = branch[i], sign = i % 2 ? 1 : -1;
    const b = { x: a.x + sign * (10 - i) * (1 + r() * 2), y: a.y - 3 - r() * 2 };
    contour(c, [a, { x: b.x * .75, y: a.y - 1 }, b], undefined, dark, 1.43);
    if (bare) {
      for (let j = 0; j < 3; j++) line(c, b, { x: b.x + sign * r() * 8, y: b.y - r() * 8 }, dark, .9);
      continue;
    }
    for (let j = 0; j < 7; j++) {
      const xx = b.x + r() * 9 - 5, yy = b.y - r() * 4;
      oval(c, xx, yy, 2 + r() * 6, 1.7 + r(), '#071e22', undefined, 1, (r() - .5) * .54);
      if (j % 2 === 0) oval(c, xx - 1, yy - 2.3, 2 + r() * 3, .8, light + '8c');
    }
  }
  c.restore();
}

function bamboo(c: Brush, r: Roll, x: number, y: number, h: number, direction: number, shade: string) {
  c.save();
  c.translate(x, y);
  c.scale(h / 100 * direction, h / 100);
  for (let i = 0; i < 5; i++) {
    let p = { x: i * 5, y: 0 };
    const lean = (i - 1.2) * 1.6;
    for (let j = 0, m = 4 + Math.floor(r() * 4); j < m; j++) {
      const q = { x: p.x + lean + r(), y: p.y - 15 };
      line(c, p, q, dark, 2.5);
      line(c, p, q, shade + '93', 1.1);
      line(c, { x: q.x - 1.4, y: q.y }, { x: q.x + 1.5, y: q.y }, dark, 1.4);
      p = q;
      if (j < 1 || r() < .32) continue;
      const sign = r() > .5 ? -1 : 1;
      const twig = { x: p.x + sign * (6 + r() * 8), y: p.y - r() * 9 };
      line(c, p, twig, shade, .87);
      for (let n = 0; n < 7; n++) {
        const a = (n - 3.3) * .35 + .45;
        const length = 5 + r() * 10;
        const dx = sign * length * Math.cos(a), dy = length * Math.sin(a);
        c.fillStyle = n % 3 === 0 ? shade : '#092628';
        c.beginPath();
        c.moveTo(twig.x, twig.y);
        c.quadraticCurveTo(twig.x + dx * .86 + 2, twig.y - 4, twig.x + dx, twig.y + dy);
        c.quadraticCurveTo(twig.x + dx * .56, twig.y - 1, twig.x, twig.y);
        c.fill();
      }
    }
  }
  c.restore();
}

function pagoda(c: Brush, x: number, y: number, s: number, tint: string) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  for (let i = 0; i < 5; i++) {
    c.save();
    c.translate(0, -i * 10);
    c.scale(1 - i * .127, 1);
    c.fillStyle = dark; c.fillRect(-10, -9, 20, 10);
    for (const k of [-7, -2, 3, 7]) {
      c.fillStyle = (k + i) % 3 ? tint + 'ab' : '#f4c576';
      c.fillRect(k, -6, 1.7, 4);
    }
    shape(c, 'M-18 -12Q-6 -11 -4 -17H4Q9 -11 18 -12Q13 -6 0 -7Q-14 -6 -18 -12Z', dark, tint + 'a0', .9);
    c.restore();
  }
  shape(c, 'M-2 -55L0 -66L2 -55Z', dark);
  c.restore();
}

function highCountry(c: Brush, v: ValleyView, id: number, ink: Ink, r: Roll) {
  const { width: w, height: h, unit: u } = v;
  const horizon = Math.max(95, h * .25);
  c.fillStyle = gradient(c, 0, horizon * 2.4, ink.dusk, ink.sky, ink.far, ink.bed);
  c.fillRect(0, 0, w, h);
  const mx = (v.portrait ? .734 : .636) * w;
  const my = horizon * (v.portrait ? .419 : .446);
  const rad = Math.min(horizon * .15, 28 * u + 4);
  wash(c, mx, my, rad * 6.7, rad * 3.45, ink.moon + '9d');
  oval(c, mx, my, rad, rad, ink.moon + 'd1');
  oval(c, mx, my, rad + 4, rad + 4, undefined, ink.moon + '3d', .9);
  if (id === 4) oval(c, mx - rad * .3, my - rad * .24, rad * .91, rad * .91, '#675e79e3');
  for (let i = 0; i < 7; i++) {
    const x = mx - (1.3 + i * .74) * rad;
    const y = my + (r() - .72) * rad;
    c.save();
    c.translate(x, y);
    const size = u * (.47 + r() * .51);
    c.scale(size, size);
    shape(c, 'M-7 -2Q-3 -4 0 0Q3 -5 8 -4L5 -3Q3 -3 0 1Q-3 -2 -7 -2Z', ink.far);
    c.restore();
  }
  for (let layer = 0; layer < 3; layer++) {
    const n = [23, 14, 9][layer];
    for (let i = 0; i < n; i++) {
      const x = w * (i + r() * .84) / n;
      const y = Math.max((.16 + r() * .57 + layer * .2) * horizon, Math.abs(mx - x) < rad * 1.8 ? my + rad * .97 : 0);
      const height = horizon * (1 + r() * .53);
      c.save();
      c.globalAlpha = [.4, .68, .88][layer];
      cliff(c, r, x, y, (r() * .37 + .12) * height, height, layer === 2 ? ink.bed : ink.far, ink.mist, id === 2);
      if (layer !== 0 && r() < .7) pine(c, r, x, y + height * .046, (9 + 15 * r()) * u, ink.leaf, id === 4);
      c.restore();
    }
    for (let j = 0; j < 14; j++) {
      wash(c, r() * w, (.63 + layer * .25 + r() * .32) * horizon, w * (.075 + .24 * r()), 4 + r() * 19, ink.mist + '43');
    }
  }
  for (const side of [-1, 1]) {
    const x = w * (side < 0 ? .107 : .913), y = horizon * (side < 0 ? .724 : .639);
    cliff(c, r, x, y, 110 * u, h * .53, dark, ink.sky, id === 2);
    pagoda(c, x, y + 3, u * (side > 0 ? .82 : .55), ink.moon);
    for (let i = 0; i < 8; i++) pine(c, r, x + side * (i * 5 + 8) * u, y + (8 + 4 * i) * u, (12 + r() * 19) * u, ink.leaf);
    const strand = gradient(c, y + 10, y + .25 * h, ink.mist + '00', ink.mist + 'b5', ink.mist + '00');
    for (let i = 0; i < 10; i++) {
      const xx = x - side * (14 + r() * 9) * u;
      contour(c, [{ x: xx, y: y + 11 }, { x: xx - side * 5, y: y + 43 },
        { x: xx - side * 6 + r() * 3, y: y + h * (.19 + .11 * r()) }], undefined, strand, r() * 1.78 + .46);
    }
  }
  if (id === 5) {
    for (const side of [-1, 1]) {
      const a = { x: side < 0 ? 0 : w, y: horizon * .36 };
      const end = side < 0 ? w * .48 : w * .55;
      const n = Math.ceil(Math.abs(a.x - end) / (11 * u));
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const dx = (end - a.x) / n;
        const dy = horizon * (1.3 - t) / n;
        oval(c, a.x + (end - a.x) * t, a.y + horizon * (1.3 * t - t * t * .5),
          7 * u, (i % 2 ? 1.45 : 3.7) * u, undefined, '#1b202e', 2.3 * u, Math.atan2(dy, dx));
      }
    }
  }
  for (let i = 0; i < 38; i++) {
    const y = h * (.34 + r() * .68);
    const height = (.13 + r() * .35) * h;
    cliff(c, r, r() * w, y, (.12 + r() * .39) * height, height, ink.bed, ink.mist, id === 2);
  }
  for (let i = 0; i < 29; i++) {
    wash(c, r() * w, h * (.35 + r() * .64), w * (.07 + .3 * r()), 4 + r() * 48, ink.mist + '23');
  }
}

// Constant arc-length samples prevent bends and route segmentation from
// changing the size of paving stones or the frequency of erosion marks.
type Sample = Point & { dx: number; dy: number };
function samples(path: Point[], step: number) {
  const out: Sample[] = [];
  let rest = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const length = distance(a, b);
    if (!length) continue;
    const dx = (b.x - a.x) / length, dy = (b.y - a.y) / length;
    while (rest < length) {
      out.push({ x: a.x + rest * dx, y: a.y + rest * dy, dx, dy });
      rest += step;
    }
    rest -= length;
  }
  return out;
}
function edge(p: Sample, d: number, forward = 0) {
  return { x: p.x - p.dy * d + forward * p.dx, y: p.y + p.dx * d + forward * p.dy };
}
function strip(c: Brush, path: Sample[], width: number, tint: Pigment, r: Roll, taper = 0) {
  const bank = (sign: number) => path.map((p, i) => edge(p,
    width * sign * (taper ? Math.min(1, .18 + i / taper) : 1) * (.9 + .1 * Math.cos(i * .41) + .058 * Math.sin(i * .19) + r() * .16)));
  contour(c, [...bank(1), ...bank(-1).reverse()], tint);
}

function embankment(c: Brush, paths: Sample[][], ink: Ink, u: number, r: Roll) {
  for (const path of paths) {
    for (let i = 0; i < path.length; i += 3) {
      const p = path[i];
      const depth = (35 + r() * 81 + Math.sin(i * .24) * 14) * u;
      const w = (22 + r() * 29) * u;
      const bottom = p.y + depth;
      contour(c, [{ x: p.x - w, y: p.y }, { x: p.x + w, y: p.y },
        { x: p.x + w * .47, y: bottom - 9 }, { x: p.x - w * .34, y: bottom }],
      gradient(c, p.y, bottom, '#09181d', ink.bed + 'ed', ink.bed + '00'));
      for (let j = 0; j < 5; j++) {
        const x = p.x + (r() - .5) * w;
        line(c, { x, y: p.y + 7 * u }, { x: x + (r() - .6) * 12 * u, y: p.y + depth * (.33 + r() * .42) }, ink.moss + '53', (.7 + r() * 3) * u);
      }
    }
  }
  for (const path of paths) {
    contour(c, path, undefined, ink.slope, 94 * u);
    strip(c, path, 53 * u, ink.slope, r);
    for (let i = 0; i < path.length; i += 4) {
      const p = path[i];
      const s = u * (24 + r() * 22);
      wash(c, p.x, p.y, 2 * s, s, ink.moss + 'b4');
    }
  }
}

function road(c: Brush, paths: Sample[][], ink: Ink, v: ValleyView, r: Roll) {
  const u = v.unit;
  // Cool the far bank and let sunlight warm the nearer ochre. Never move
  // path geometry to simulate depth: feet, flag and road share one projection.
  const light = gradient(c, v.top, v.height * .79, ink.trail + '6e', ink.trail + '97', ink.trail + 'd4', ink.trail);
  for (const [rad, tint] of [[30, dark + '83'], [26, ink.moss], [21, ink.gravel], [18, light]] as const) {
    for (const p of paths) {
      if (rad !== 18) contour(c, p, undefined, tint, rad * 1.68 * u);
      strip(c, p, rad * u, tint, r);
    }
  }
  for (const [k, path] of paths.entries()) {
    const other = paths.filter(p => p !== path).flat();
    const previous = paths.slice(0, k).flat();
    const occupied = (q: Point, margin: number) => other.some(p => Math.abs(p.y - q.y) < margin &&
      (p.x - q.x) ** 2 + (p.y - q.y) ** 2 < margin * margin);
    for (const [i, p] of path.entries()) {
      // Roads split and rejoin. Skip duplicate paving on the common leg
      // and leave the inside of Y junctions free of stones.
      if (k && previous.some(q => Math.abs(q.x - p.x) < u * 3 && distance(q, p) < u * 3)) continue;
      const a = Math.atan2(p.dy, p.dx);
      if (i % 5 === 1) {
        const q = edge(p, u * (r() - .5) * 12);
        oval(c, q.x, q.y, u * (10 + r() * 27), u * (4 + r() * 11),
          (r() < .56 ? ink.rim : ink.bed) + '22', undefined, 1, a + r() * .4 - .2);
      }
      if (r() < .2) {
        const s = (r() - .5) * 13;
        contour(c, [edge(p, s * u), edge(p, (s + 8) * u, 2 * u), edge(p, 18 * u, r() * 6 * u)], undefined, ink.bed + '45', Math.max(.6, .9 * u));
      }
      for (const sign of [-1, 1]) {
        const offset = sign * (21.5 + 5 * r() + 2 * Math.sin(i * .28)) * u;
        const bank = edge(p, offset);
        if (occupied(bank, u * 19)) continue;
        if (r() < .44) {
          const s = (1.1 + r() ** 2 * 4.9) * u;
          const b = (x: number, y: number) => edge(p, offset + y * s, x * s);
          contour(c, [b(-1.6, .2), b(-1.2, -.7), b(.74, -.86), b(1.6, .1), b(.94, .82), b(-.89, .9)],
            r() > .38 ? ink.moss : ink.gravel, dark + 'b4', .95 * u);
          line(c, b(-1.13, -.51), b(.48, -.63), ink.rim + '8c', .26 * s);
        }
        // Dry-brushed trail, isolated grass at the foot of the embankment.
        const q = edge(p, sign * (4 + 13 * r()) * u);
        const length = u * (3 + 8 * r());
        oval(c, q.x, q.y, length, (.34 + r()) * u, (i % 2 ? ink.rim : ink.bed) + '4d', undefined, 1, a);
        if (r() < .2) {
          const root = edge(p, sign * (30 + r() * 14) * u);
          for (let n = 0; n < 5; n++) {
            line(c, root, { x: root.x + (r() - .5) * 15 * u, y: root.y - r() * 9 * u },
              n < 2 ? dark + '93' : ink.leaf + 'a8', (.62 + r()) * u);
          }
        }
      }
    }
  }
}

function chasm(c: Brush, v: ValleyView, id: number, ink: Ink, r: Roll) {
  const u = v.unit;
  const lava = id === 3;
  const width = (id === 1 ? 17 : lava ? 27 : 42) * u;
  const spring = lava === v.portrait;
  const course = Array.from({ length: 160 }, (_, i) => {
    const t = i / 159;
    const p = lava
      ? { x: -50 + t * 922, y: 370 + Math.sin(14 * t) * 24 + Math.sin(52 * t) * 7 }
      : { x: (id === 1 ? 435 : 400) + (id === 1 ? 16 * Math.sin(17 * t) : 10 * Math.sin(21 * t)), y: -14 + t * 848 };
    const q = project(v, p);
    if (spring) q.y += (v.portrait ? 47 : 40) * Math.max(0, 1 - t * 4);
    return q;
  });
  const banks = samples(course, 6 * u);
  const colors = lava ? ['#792f26', '#32191c', '#9f3922', '#e56631', '#ffc955'] :
    [ink.moss, dark, '#113841', '#2c646f', '#68afb4'];
  const taper = spring ? 15 : 0;
  const source = banks[0];
  if (spring) {
    cliff(c, r, source.x, source.y - 24 * u, width * 1.86, 110 * u, ink.bed, ink.mist, id === 2);
    oval(c, source.x, source.y, width * .43, width * .45, dark, ink.moss, 2 * u);
  }
  for (let i = 0; i < 5; i++) strip(c, banks, width * [1.46, 1.28, 1.12, .84, .46][i], colors[i], r, taper);
  for (const [i, p] of banks.entries()) {
    const a = Math.atan2(p.dy, p.dx);
    for (let j = 0; j < 4; j++) {
      const wave = edge(p, (r() - .5) * width * 1.7 * (taper ? Math.min(1, .18 + i / taper) : 1));
      oval(c, wave.x, wave.y, (1 + r() * 9) * u, u * (.47 + r()), j % 2 ? ink.moon + '9a' : ink.slope + '6c', undefined, 1, a);
    }
    if (i >= taper && i % 5 === 0) {
      const b = edge(p, (i % 2 ? 1 : -1) * (r() * .31 + .84) * width);
      oval(c, b.x, b.y, (7 + r() * 12) * u, 5 * u, dark, ink.moss, 1.2, a);
      if (id === 2) oval(c, b.x, b.y - 2, (6 + r() * 10) * u, 4 * u, ink.sky, undefined, 1, a);
    }
    if (i % 9 === 0) wash(c, p.x, p.y, width * 2.6, width * 2, lava ? '#fe5d2b9e' : '#cfe2da27');
  }
  for (const p of [banks[0], banks[banks.length - 1]]) {
    for (let i = 0; i < 4; i++) {
      wash(c, p.x + (r() - .5) * width * 1.6, p.y - r() * width, width * (1 + r()), width * (.25 + .6 * r()), ink.mist + '79');
    }
  }
  return banks;
}

function bridge(c: Brush, p: Sample, half: number, u: number, ink: Ink) {
  c.save();
  c.translate(p.x, p.y);
  c.rotate(Math.atan2(p.dy, p.dx));
  c.scale(u, u);
  c.fillStyle = '#141619';
  c.fillRect(-half - 2, -20, half * 2 + 4, 40);
  for (let x = -half; x < half; x += 7) {
    const y = 18 + Math.sin(x) * 1.3;
    c.fillStyle = gradient(c, -y, y, '#6e4a33', '#bc9266', '#7a553e');
    c.fillRect(x, -y, 6.42, y * 2);
    line(c, { x: x + 1, y: -y }, { x: x + 1, y: y * .8 }, ink.rim + 'ac', 1);
  }
  for (const side of [-1, 1]) {
    const y = side * 19;
    const a = { x: -half - 2, y }, b = { x: half + 3, y };
    line(c, a, b, dark, 5);
    line(c, a, b, '#d3ad73', 2.2);
    for (let j = -1; j <= 1; j++) {
      const x = j * half;
      oval(c, x, y, 3.7, 3.4, '#392416', '#dbbd87', 1);
      oval(c, x, y, 1.7, 1.7, '#ffc470');
      if (j) wash(c, x, y, 13, 14, '#ffb354a4');
    }
  }
  c.restore();
}

function gate(c: Brush, p: Point, scale: number, enemy: boolean) {
  c.save();
  c.translate(p.x, p.y);
  c.scale(scale, scale);
  const tone = enemy ? '#ec6646' : '#74efc8';
  oval(c, 0, 4, 30, 11, '#061319b5');
  wash(c, 0, -6, 42, 37, tone + '81');
  shape(c, 'M-23 8L-14 -3H14L23 8L18 11H-18Z', '#44564f', '#dac398', .9);
  shape(c, 'M-19 6H19M-16 2H16', undefined, '#a79e7a', 1.25);
  for (const x of [-16, 16]) {
    c.fillStyle = gradient(c, -27, 6, '#c49359', '#5f3022', '#201c1b');
    c.fillRect(x - 3, -26, 6, 31);
    line(c, { x: x - 2, y: -24 }, { x: x - 2, y: 5 }, '#fedcab', 1.35);
    c.fillStyle = dark;
    c.fillRect(x - 5, -2, 10, 7);
    c.fillStyle = '#ad915e';
    c.fillRect(x - 5, -2, 10, 2);
    line(c, { x: x * 1.4, y: -26 }, { x: x * 1.4, y: -6 }, '#e3b978', .88);
    wash(c, x * 1.4, -13, 16, 16, tone + 'c6');
    oval(c, x * 1.4, -13, 3.15, 5.3, tone, '#fff7c7', .92);
  }
  shape(c, 'M-35 -34Q-18 -30 -9 -41H9Q18 -30 35 -34Q29 -22 0 -22Q-29 -22 -35 -34Z',
    gradient(c, -40, -21, '#dfc395', '#324448', '#0c2125'), '#efd493', 1.4);
  shape(c, 'M-12 -42Q0 -38 12 -42M-28 -29Q0 -19 28 -29', undefined, '#e9c989', 1.4);
  shape(c, 'M-12 -25H12V-15H-12Z', '#32282b', GILT, 1);
  shape(c, 'M-4 -20H4M0 -23V-17', undefined, tone, 1.8);
  c.restore();
}

function trees(c: Brush, v: ValleyView, id: number, ink: Ink, r: Roll, paths: Sample[][], pads: Point[], stream: Point[]) {
  const { unit: u, width: w, height: h } = v;
  const cloud = paths.flat().filter((_, i) => i % 2 === 0);
  for (let i = 0; i < 170; i++) {
    const p = { x: r() * w, y: (.18 + r() * .86) * h };
    const size = u * (18 + r() ** 3 * 60);
    const top = { x: p.x, y: p.y - size * .53 };
    if (stream.some(q => distance(top, q) < u * (id === 2 ? 57 : 34) + size * .5) ||
        pads.some(b => distance(top, b) < 53 * u + size * .3) ||
        cloud.some(q => distance(top, q) < 24 * u + size * .6)) continue;
    if (id !== 3) {
      c.save();
      c.translate(p.x, p.y);
      c.scale(size / 42, size / 42);
      shape(c, 'M-13 0L-6 -3L9 -1L16 2L9 36L-5 47Z', gradient(c, 0, 44, ink.bed, ink.bed + '00'));
      shape(c, 'M-13 0L-4 -2L10 -1L16 2L-4 4Z', ink.moss + 'c3');
      shape(c, 'M-10 1L-7 15M7 3L4 25', undefined, ink.moss + '80', 1.3);
      c.restore();
    }
    if (id === 3) {
      cliff(c, r, p.x, top.y, size * .44, size, '#241823', ink.mist, false);
      if (r() > .4) wash(c, p.x, p.y, size, size * .39, '#ef5b232e');
    } else if (id === 1 && i % 3 === 1) bamboo(c, r, p.x, p.y, size, r() > .5 ? 1 : -1, ink.leaf);
    else if (id === 4 && i % 3 !== 0) {
      c.save();
      c.translate(p.x, p.y);
      c.scale(size / 40, size / 40);
      c.rotate((r() - .5) * .45);
      shape(c, 'M-10 0L-8 -6H-5V-23L0 -26L5 -23V-5H8L10 0Z', '#172033', '#8a808e', 1.2);
      shape(c, 'M-2 -21H2M0 -22V-9M-1 -15H2', undefined, '#a3999b', .85);
      wash(c, 7, -4, 13, 13, '#69cfda77');
      shape(c, 'M7 -2Q3 -6 9 -13Q9 -10 10 -8Q11 -4 7 -2Z', '#adeadd9e');
      c.restore();
    } else pine(c, r, p.x, p.y, size, ink.leaf, id === 4);
  }
}

function padStone(c: Brush, p: Point, u: number, ink: Ink, r: Roll) {
  c.save();
  c.translate(p.x, p.y);
  c.scale(u, u);
  const rim = Array.from({ length: 19 }, (_, i) => {
    const a = i / 19 * TAU, rad = 34 + r() * 6;
    return { x: rad * Math.cos(a), y: rad * .59 * Math.sin(a) };
  });
  const lower = rim.slice(0, 10).map(pt => ({ x: pt.x * (.75 + r() * .22), y: pt.y + 11 + r() * 19 }));
  contour(c, [...rim.slice(0, 10), ...lower.slice().reverse()], gradient(c, 0, 46, ink.gravel, ink.bed, ink.bed + '65'));
  for (let i = 0; i < lower.length; i++) {
    line(c, rim[i], lower[i], i % 2 ? '#02141a8b' : ink.rim + '39', 1 + r() * 2);
  }
  contour(c, rim, ink.slope, ink.moss, 1.6);
  wash(c, 0, 2, 41, 24, '#000e15dc');
  shape(c, 'M-28 -1L-17 -12H17L28 -1V6L14 15H-14L-28 6Z', gradient(c, -8, 17, '#565947', '#142428', '#070f18'), '#101714', 1.8);
  shape(c, 'M-28 -1L-15 -13H14L28 -1L14 10H-14Z', gradient(c, -13, 13, '#4f5a4e', '#182f2a', '#384438'), '#d5bc85', 1.6);
  oval(c, 0, -1, 22, 9, '#0b2c2c', '#7fc3a7', 1.3);
  trigrams(c, 0, -1, 21, 8.4, '#d5d7ae');
  shape(c, 'M-8 8H8L12 17H-12Z', '#1f3230', '#ad9972', 1.1);
  shape(c, 'M-7 11H7M-9 14H9', undefined, '#dcc288', 1.15);
  c.restore();
}

function grainPaper(c: Brush, v: ValleyView, r: Roll) {
  const { width: w, height: h } = v;
  const paper = document.createElement('canvas');
  paper.width = paper.height = 157;
  const g = paper.getContext('2d');
  if (g) {
    for (let i = 0; i < 5700; i++) {
      g.fillStyle = i % 2 ? '#ffefc118' : '#000a1320';
      g.fillRect(r() * 157, r() * 157, .64 + r() * 1.5, .32 + r() ** 3 * 1.86);
    }
    c.fillStyle = c.createPattern(paper, 'repeat') ?? 'transparent';
    c.fillRect(0, 0, w, h);
  }
  const vignette = c.createRadialGradient(w * .5, h * .45, Math.min(w, h) * .23, w * .5, h * .48, Math.hypot(w, h) * .54);
  vignette.addColorStop(0, '#00091400');
  vignette.addColorStop(.73, '#0009151c');
  vignette.addColorStop(1, '#000516b1');
  c.fillStyle = vignette;
  c.fillRect(0, 0, w, h);
  c.fillStyle = gradient(c, 0, 94, '#020a14f7', '#07131877', '#07131800');
  c.fillRect(0, 0, w, 94);
  c.fillStyle = gradient(c, h - 155, h, '#01091500', '#020912d3');
  c.fillRect(0, h - 155, w, 155);
}

/** A single cached painting per size, valley and pixel density. */
export function landscape(c: Brush, v: ValleyView, map: Valley) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const { width: w, height: h, unit: u } = v;
  const id = [1, 3, 2, 4, 5][map.chapter - 1];
  const r = grain(819 + map.id * 911 + map.name.length);
  const ink = valleysInk[id];
  const pads = map.pads.map(p => project(v, p));
  // The fourth and fifth stages have actual shared segments. Don't stamp an
  // entire second cliff on top of another when both input paths are identical.
  const routes = map.paths.slice(0, map.name === '九霄锁龙关' ? 2 : map.paths.length);
  const paths = routes.map(path => samples(path.map(p => project(v, p)), u * 5.2));
  highCountry(c, v, id, ink, r);
  embankment(c, paths, ink, u, r);
  const stream = id <= 3 ? chasm(c, v, id, ink, r) : [];
  trees(c, v, id, ink, r, paths, pads, stream);
  road(c, paths, ink, v, r);
  if (id === 1 || id === 2) {
    for (const path of paths) {
      let last = -40;
      path.forEach((p, i) => {
        if (i < last + 24) return;
        if (stream.some(q => distance(p, q) < 4.8 * u)) {
          bridge(c, p, id === 1 ? 26 : 59, u, ink);
          last = i;
        }
      });
    }
  }
  if (map.name === '九霄锁龙关') {
    const p = project(v, { x: 508, y: 374 });
    oval(c, p.x, p.y, 46 * u, 32 * u, '#243147e0', '#ddc792', 1.36 * u);
    trigrams(c, p.x, p.y, 43 * u, 30 * u, '#e4b978');
    oval(c, p.x, p.y, 33 * u, 22 * u, '#7a674f', '#d1af79', 1.3 * u);
    oval(c, p.x, p.y, 29 * u, 19 * u, '#9e8768', '#dcca86', .9 * u);
  }
  for (const [a, b] of map.links) {
    line(c, pads[a], pads[b], '#0a181c99', 2 * u);
    c.setLineDash([u * 5, u * 6]);
    line(c, pads[a], pads[b], '#dcc28e80', 1.2 * u);
    c.setLineDash([]);
  }
  for (const p of pads) padStone(c, p, u, ink, r);
  for (const sign of [-1, 1]) {
    const edge = sign < 0 ? 0 : w;
    const size = u * 144;
    const y = h - 34 * u;
    cliff(c, r, edge, y - size * .7, size * .88, size, dark, ink.mist, id === 2);
    if (id === 1) bamboo(c, r, edge - sign * 7, y + 36, size * 1.66, -sign, ink.leaf);
    else pine(c, r, edge - sign * size * .24, y - size * .26, size, ink.leaf, id === 4);
  }
  // Foreground foliage frames the route but must never mask a gate.
  const ends: Point[] = [];
  for (const path of routes) {
    gate(c, project(v, path[0]), u, true);
    const end = project(v, path[path.length - 1]);
    if (!ends.some(q => distance(q, end) < 2)) {
      gate(c, end, u * 1.14, false);
      ends.push(end);
    }
  }
  grainPaper(c, v, r);
  c.restore();
}
