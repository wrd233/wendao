import { routePoint } from '../../../engine/caveDao/route';
import { cellCorners, cellPoint, project, roadPoint, type FormationLayout, type Point } from './formationProjection';
import { contour, gradient, grain, line, oval, shape, trigrams, wash, TAU, GILT, INK, type Brush } from './formationInk';

type Roll = () => number;

function pine(c: Brush, roll: Roll, x: number, y: number, h: number, shade: string) {
  c.save();
  c.translate(x, y);
  c.scale(h / 50, h / 50);
  const lean = roll() * 23 - 11;
  const trunk = Array.from({ length: 7 }, (_, i) => ({ x: i * lean / 6 + Math.sin(i * 1.3) * 2, y: -i * 8 }));
  contour(c, trunk, undefined, shade, 2.3);
  for (let i = 2; i < 7; i++) {
    const p = trunk[i];
    const end = { x: p.x + (i % 2 ? -1 : 1) * (7.2 - i) * (2 + roll() * 2), y: p.y - 3.4 };
    contour(c, [p, { x: (p.x + end.x) / 2, y: p.y - 1.3 }, end], undefined, shade, 1.5);
    for (let j = 0; j < 6; j++) {
      const cx = end.x + (roll() - .5) * 12;
      const cy = end.y - roll() * 4;
      oval(c, cx, cy, roll() * 3 + 3.5, 1.5 + roll() * 1.3, shade, undefined, 1, (roll() - .5) * .52);
      if (j % 3 === 0) oval(c, cx - 1.5, cy - 2.3, 3, .54, '#aac9a161', undefined, 1, -.13);
    }
  }
  c.restore();
}

// A jagged, asymmetrical silhouette with brushwork following the rock's folds.
function pinnacle(c: Brush, roll: Roll, x: number, y: number, h: number, w: number, tone: string) {
  c.save();
  c.translate(x, y);
  const lean = roll() * .67 - .35;
  const edge = (side: number): Point[] => {
    const slope = .58 + roll() * .78;
    const phase = roll() * 6;
    return Array.from({ length: 27 }, (_, i) => {
      const t = i / 26;
      const fracture = .07 * Math.sin(t * 18 + phase) + (roll() - .5) * .12;
      return {
        x: w * (t * lean + side * (.07 + .95 * t ** slope + fracture)),
        y: h * (t + (roll() - .5) * .038),
      };
    });
  };
  const west = edge(-1), east = edge(1);
  const outline = [...west.slice().reverse(), ...east];
  contour(c, outline, gradient(c, 0, h, tone, tone + 'e0', tone + '00'));
  c.clip();
  for (let i = 0; i < 28; i++) {
    const side = roll() < .58 ? east : west;
    const ratio = .17 + roll() * .86;
    const start = Math.floor(roll() * 15);
    const length = Math.floor(roll() * 11) + 3;
    const stroke = side.slice(start, start + length).map((p, j) => ({
      x: p.x * ratio + w * (roll() - .5) * .078,
      y: p.y + h * (.022 * roll() + j * .007),
    }));
    const tone = side === west ? '#b7ddcb28' : '#03191f37';
    contour(c, stroke, undefined, tone, .5 + roll() ** 4 * w * .094);
  }
  contour(c, west.slice(0, 15), undefined, '#cae5bf57', 1.4);
  for (let k = 0; k < 24; k++) {
    const p = west[Math.floor(roll() * 16)];
    oval(c, p.x + roll() * w * .08, p.y, .46 + roll() * w * .04, .42 + roll() * 1.1, '#021b20ab');
  }
  c.restore();
}

function watchtower(c: Brush, x: number, y: number, scale: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(0, -i * 10);
    c.scale(1 - i * .15, 1);
    c.fillStyle = '#0b2429';
    c.fillRect(-9, -11, 18, 12);
    for (const x of [-6, -2, 2, 6]) {
      c.fillStyle = x === 2 ? '#f5c98a' : '#a5815682';
      c.fillRect(x - 1, -7, 1.6, 4.2);
    }
    shape(c, 'M-17 -13Q-10 -10 -3 -16L3 -16Q10 -10 17 -13Q12 -5 0 -7Q-14 -6 -17 -13Z',
      '#10262a', '#b8c69e8c', .75);
    c.restore();
  }
  shape(c, 'M-1.5 -45L0 -55L1.5 -45Z', '#102626');
  c.restore();
}

function sky(c: Brush, l: FormationLayout, roll: Roll) {
  const { width: w, height: h } = l;
  const unit = Math.min(w / 700, h / 650);
  c.fillStyle = gradient(c, 0, h, '#071922', '#708889', '#314f55', '#19343b', '#0a1e29', '#051017');
  c.fillRect(0, 0, w, h);
  const sunX = w * (w < h ? .244 : .184), sunY = h * (w < h ? .126 : .201), r = Math.max(16, unit * 26);
  wash(c, sunX, sunY, 6.2 * r, 3.6 * r, '#fce5b8a1');
  oval(c, sunX, sunY, r, r, '#ffedbece');
  oval(c, sunX, sunY, r + 4, r + 4, undefined, '#f6d79042');
  for (let i = 0; i < 8; i++) {
    const x = sunX + (1 + i * .55) * r, y = sunY - r * (.35 + .55 * Math.sin(i * .53) + roll() * .41);
    c.save();
    c.translate(x, y);
    c.scale(.45 + roll() * .6, .35 + roll() * .68);
    shape(c, 'M-5 -2Q-2 -2 0 0Q2 -3 5 -2', undefined, '#102429bd', 1.05);
    c.restore();
  }
  for (let layer = 0; layer < 3; layer++) {
    const count = Math.round((w / h > 1 ? 21 : 13) * (1 - layer * .15));
    for (let i = 0; i < count; i++) {
      const x = (i + roll() * .88) * w / count;
      const y = Math.max(
        (.06 + roll() * .155 + .054 * layer) * h,
        Math.abs(x - sunX) < r * 1.9 ? sunY + 1.04 * r : 0,
      );
      const height = h * (.18 + roll() * .16 + .055 * layer);
      pinnacle(c, roll, x, y, height, height * (.16 + roll() * .44),
        ['#4a666b', '#28474f', '#16343c'][layer]);
      if (layer && roll() > .51) pine(c, roll, x, y + 3, 12 * unit + roll() * 13 * unit, '#183238');
    }
    for (let k = 0; k < 9; k++) {
      wash(c, roll() * w, (.24 + .08 * layer + roll() * .09) * h,
        (.1 + .28 * roll()) * w, h * (.013 + roll() * .065), '#cbddcc4d');
    }
  }

  // Two smaller mountain monasteries frame the great altar. Waterfalls recede
  // into cloud, instead of drawing a hard floor under the floating platform.
  for (const side of [-1, 1]) {
    const edge = side < 0 ? .061 : .945;
    const x = edge * w, y = (side < 0 ? .38 : .247) * h;
    pinnacle(c, roll, x, y, h * .435, Math.max(w * .107, h * .103), '#0a252f');
    watchtower(c, x, y + 5, .85 * unit);
    for (let i = 0; i < 4; i++) pine(c, roll, x + side * (i - 2) * 18 * unit, y + unit * (16 + i * 8), (13 + roll() * 24) * unit, '#071d22');
    c.save();
    c.translate(x - side * w * .023, y + h * .072);
    const falls = gradient(c, 0, h * .34, '#d2f7df4a', '#a3e4d19d', '#98d7cd00');
    for (let i = 0; i < 11; i++) {
      const u = (roll() - .5) * 15 * unit;
      const v = h * (.29 + .13 * roll());
      contour(c, [{ x: u, y: 0 }, { x: u * .9, y: v * .12 }, { x: u - 2, y: v * .57 }, { x: u * 1.6 + 4, y: v }], undefined, falls, .5 + 1.3 * roll());
    }
    c.restore();
  }
  for (let i = 0; i < 23; i++) {
    const x = roll() * w, y = (.49 + roll() * .46) * h;
    wash(c, x, y, w * (.07 + roll() * .35), h * (.009 + roll() * .069), i % 4 ? '#bdeddf35' : '#081e27a3');
  }
  for (let i = 0; i < 17; i++) {
    const x = w * roll(), y = (.69 + roll() * .21) * h;
    const height = h * (.16 + roll() * .29);
    pinnacle(c, roll, x, y, height, height * (.19 + roll() * .34), '#091d25');
    if (i % 2 === 1) pine(c, roll, x, y + 3, (12 + roll() * 17) * unit, '#06171c');
  }
  for (const side of [-1, 1]) {
    const x = side === -1 ? 0 : w;
    pinnacle(c, roll, x, h * .54, h * .68, Math.max(w * .15, h * .1), '#051319');
    pine(c, roll, x - side * .02 * w, .68 * h, unit * 128, '#041319');
    pine(c, roll, x - side * .081 * w, .94 * h, unit * 88, '#06181c');
  }
  const weather = c.createRadialGradient(l.cx, l.cy, Math.min(w, h) * .25, l.cx, l.cy, Math.max(w, h) * .65);
  weather.addColorStop(0, '#06162300');
  weather.addColorStop(1, '#0009089f');
  c.fillStyle = weather;
  c.fillRect(0, 0, w, h);
}

// A broken bank wraps the road. A single polyline with parallel borders would
// read as a rail: vary the moss and gravel independently on its two verges.
function pathAlong(c: Brush, pts: Point[], width: number, roll: Roll) {
  const samples = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(i + 1, pts.length - 1)];
    const h = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = (a.y - b.y) / h, ny = (b.x - a.x) / h;
    const rise = .07 * Math.sin(i * .17) + .045 * Math.sin(i * .043);
    const through = (r: number, drop = 0) => ({ x: p.x + r * width * nx, y: p.y + r * width * ny + drop * width });
    return { through, rise, p, nx, ny };
  });
  const strip = (r: number, rough: number, drop: number, color: string) => {
    const side = (sign: number) => samples.map(s => s.through(sign * (r + s.rise + (roll() - .5) * rough), drop));
    contour(c, [...side(1), ...side(-1).reverse()], color);
  };
  strip(.89, .49, .58, '#06181de6');
  strip(.98, .38, .16, '#142b2a');
  strip(.82, .45, -.02, '#23403a');
  strip(.61, .19, -.02, '#595c4d');
  strip(.48, .12, 0, '#828370');
  strip(.33, .19, .02, '#999071af');
  let last = 0;
  for (let i = 1; i < samples.length; i++) {
    const { p, nx, ny, through } = samples[i], prev = pts[i - 1];
    last += Math.hypot(p.x - prev.x, p.y - prev.y);
    if (last < width * .34) continue;
    last = 0;
    if (roll() > .43) line(c, through(.48 * roll()), through(-.48), '#262b2475', .6 + roll() * .55);
    for (const sign of [-1, 1]) {
      const stone = through(sign * (.5 + roll() * .47));
      const x = stone.x, y = stone.y;
      const size = width * (.06 + .13 * roll());
      const a = Math.atan2(-nx, ny);
      oval(c, x, y, size * 1.67, size, '#122727', '#314138', .7, a);
      oval(c, x, y - size * .56, size * 1.56, size * .7, roll() < .67 ? '#46634b' : '#857f5e', undefined, 1, a);
      if (roll() < .36) {
        const moss = through(sign * (.25 + roll() * .28));
        oval(c, moss.x, moss.y, 1.5, .52, '#f9e3b494', undefined, 1, a);
      }
    }
  }
}

function ridgePath(c: Brush, l: FormationLayout, road: Point[], width: number, roll: Roll) {
  const count = road.length - 1;
  // Only the outward shoulder carries pines and outcrops. The four inward
  // bridges and the tile silhouette stay clear, even on a portrait display.
  for (let j = 0; j < count; j += 4) {
    const p = road[j];
    const theta = TAU * j / count;
    const weight = .52 + .4 * Math.cos(theta * 5 - .9) + .26 * Math.sin(theta * 13);
    if (weight < .19 || Math.abs(Math.sin(theta * 2)) < .22) continue;
    const dx = (p.x - l.cx) / l.roadX, dy = (p.y - l.cy) / l.roadY;
    const x = p.x + dx * (width * .95), y = p.y + dy * (width * .65);
    const deep = width * (1.42 + 3.9 * roll()) * weight;
    const left = width * (.7 + 1.38 * roll());
    contour(c, [
      { x: x - left, y: y + 3 }, { x: x - .51 * left, y: y - width * .7 },
      { x: x + left * .66, y: y - width * .3 }, { x: x + left, y: y + 4 },
      { x: x + left * .35, y: y + deep * .6 }, { x: x - left * .44, y: y + deep },
    ], gradient(c, y - 9, y + deep, '#364740', '#091e24', '#081c2300'));
    for (let i = 0; i < 5; i++) {
      const a = x + left * (roll() - .5);
      line(c, { x: a, y }, { x: a - width * .35, y: y + roll() * deep * .85 }, '#889b7f4d', .6 + 1.22 * roll());
    }
    if (j % 12 === 0 && weight > .47) pine(c, roll, x + width * dx * .56, y - width * .16, width * (1.3 + 1.7 * roll()), '#0b2325');
  }
}

function mountainGate(c: Brush, p: Point, scale: number) {
  c.save();
  c.translate(p.x, p.y);
  c.scale(scale, scale);
  wash(c, 0, -5, 31, 21, '#fd713994');
  oval(c, 0, 3, 19, 6, '#0a191fbe');
  shape(c, 'M-14 4V-21H-9V3Z M9 3V-21H14V4Z', '#6b3431', '#cf9370', 1);
  shape(c, 'M-18 -15H18M-15 -20H15', undefined, '#c58256', 2.6);
  shape(c, 'M-23 -24Q-11 -21 -6 -28H6Q11 -21 23 -24Q18 -18 0 -18Q-18 -18 -23 -24Z',
    gradient(c, -29, -18, '#aa9471', '#213339', '#0e1e20'), '#d9b67b', 1.15);
  shape(c, 'M-6 -17H6V-11H-6Z', '#4a2520', GILT, .91);
  for (const x of [-15, 15]) {
    oval(c, x, -10, 2.65, 4, '#f36841', '#ffc684', .8);
    oval(c, x, -10, 1, 2.3, '#ffed9d');
  }
  c.restore();
}

// The southern pass descends into the lower cloud bank. These pilgrim stairs
// sit below the fighting circuit; there are no enemies on this path.
function southernPass(c: Brush, l: FormationLayout, roll: Roll) {
  const gate = roadPoint(l, routePoint(2, 0));
  const unit = Math.min(l.width / 560, l.height / 675);
  const fall = l.height - gate.y;
  const xRadius = Math.min(l.width * .17, fall * .36);
  const spine = Array.from({ length: 43 }, (_, i) => {
    const t = i / 42;
    return {
      x: gate.x + xRadius * Math.sin(t * 7.4) * (.38 + t * .93),
      y: gate.y + t * fall * 1.04,
      breadth: (6.5 + t * 16) * unit,
    };
  });
  c.save();
  const west = spine.map(p => ({ x: p.x - p.breadth * (1.28 + roll()), y: p.y }));
  const east = spine.map(p => ({ x: p.x + p.breadth * (1.35 + roll()), y: p.y }));
  contour(c, [...west, ...east.reverse()], '#0b2023');
  for (let i = 1; i < spine.length; i++) {
    const p = spine[i], a = spine[i - 1];
    const s = p.breadth, q = a.breadth;
    contour(c, [{ x: a.x - q, y: a.y }, { x: a.x + q, y: a.y },
      { x: p.x + s, y: p.y }, { x: p.x - s, y: p.y }],
    i % 3 ? '#34504b' : '#45574c', '#102729', .92);
    line(c, { x: p.x - s, y: p.y - 1 }, { x: p.x + s, y: p.y - 1 }, '#d9cb964f');
    if (i % 6 === 1) {
      const side = i % 4 === 1 ? 1 : -1;
      const x = p.x + side * s * 1.47;
      const y = p.y - unit * 6;
      line(c, { x, y }, { x, y: y + 9 * unit }, '#0c2226', 3);
      wash(c, x, y, 18 * unit, 22 * unit, '#f49e499e');
      oval(c, x, y, 1.8 * unit, 3.3 * unit, '#ffdd8f');
      pine(c, roll, p.x - side * s * 1.8, p.y + 16, unit * (24 + 17 * roll()), '#06191d');
    }
  }
  const x = l.width * .235, y = gate.y + fall * .49;
  pinnacle(c, roll, x, y, fall * .87, xRadius * 1.25, '#09242b');
  watchtower(c, x, y + 2, unit * 1.36);
  for (let i = 0; i < 7; i++) {
    const side = i % 2 ? 1 : -1;
    const px = x + side * unit * (18 + i * 5);
    pine(c, roll, px, y + i * 4 * unit, unit * (12 + roll() * 17), '#07191d');
  }
  for (const t of [.12, .34, .48, .74]) {
    const x = gate.x + Math.sin(t * 15) * l.width * .17;
    wash(c, x, gate.y + fall * t, l.width * .43, fall * .115, '#b8e0d74c');
  }
  c.restore();
}

function oldRoad(c: Brush, l: FormationLayout, roll: Roll) {
  const width = Math.max(8, Math.min(l.cellHeight * .21, l.width * .023, 15));
  const path = (gate: number, start: number, end: number, n: number) =>
    Array.from({ length: n + 1 }, (_, i) => roadPoint(l, routePoint(gate, start + (end - start) * i / n)));
  const circuit = path(0, .1, .87, 640);
  southernPass(c, l, grain(8818));
  ridgePath(c, l, circuit, width, roll);
  for (let gate = 0; gate < 4; gate++) {
    pathAlong(c, path(gate, 0, .1, 16), width, roll);
    const bridge = path(gate, .87, 1, 28);
    const end = bridge[bridge.length - 1];
    bridge.push(mixToCentre(l, end));
    pathAlong(c, bridge, width * .86, roll);
  }
  pathAlong(c, circuit, width, roll);
  for (let gate = 0; gate < 4; gate++) {
    const entrance = roadPoint(l, routePoint(gate, 0));
    const p = { x: Math.max(16, Math.min(entrance.x, l.width - 16)), y: entrance.y + 4 };
    if (gate === 0) p.y = Math.max(p.y, Math.min(99, l.height * .13));
    mountainGate(c, p, Math.min(1.2, Math.max(.64, width * .084)));
  }
  for (let i = 0; i < 12; i++) {
    const p = circuit[Math.floor((i + .36 + roll() * .22) / 12 * 640)];
    const a = Math.atan2(p.y - l.cy, p.x - l.cx);
    const x = p.x + Math.cos(a) * width * 1.17, y = p.y + Math.sin(a) * width;
    const s = width * .51;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    shape(c, 'M-.42 .16L-.29 -.99H.29L.42 .16Z', '#263634', '#a18c64', .1);
    shape(c, 'M-.75 -.85L0 -1.5L.75 -.85Z', '#183335', '#c7ae78', .09);
    wash(c, 0, -.52, 2.11, 2.11, '#ffc26873');
    oval(c, 0, -.52, .17, .28, '#ffe3a6');
    c.restore();
  }
  for (const i of [19, 209, 363, 565]) {
    const p = circuit[i];
    wash(c, p.x, p.y + 13, width * 7.2, width * 1.26, '#c5dfce4b');
  }
}

function mixToCentre(l: FormationLayout, p: Point) {
  return { x: p.x + (l.cx - p.x) * .28, y: p.y + (l.cy - p.y) * .28 };
}

function altar(c: Brush, l: FormationLayout, roll: Roll) {
  const { cx, cy, cellWidth: cw, cellHeight: ch, size: n } = l;
  const width = n * cw, height = n * ch;
  const trim = Math.min(.145, (l.roadX - width * .525) / cw * .42);
  const perimeter = (padding: number, drop = 0) => {
    const a = -.5 - padding, b = n - .5 + padding, cut = .17;
    return [[a + cut, a], [b - cut, a], [b, a + cut], [b, b - cut], [b - cut, b], [a + cut, b], [a, b - cut], [a, a + cut]]
      .map(([x, y]) => {
        const p = project(l, { x, y });
        return { x: p.x, y: p.y + drop };
      });
  };
  const depth = Math.min(ch * .485, Math.max(12, l.roadY - height * .56 - 21));
  const face = perimeter(trim);
  const y = face[5].y;
  wash(c, cx, cy + height * .36, width * .77, height * .45, '#03151bdf');
  contour(c, perimeter(trim, depth), '#07181a', '#020e14', 3.4);
  contour(c, perimeter(trim, depth * .87), gradient(c, y, y + depth, '#3a4541', '#0c2025'), '#172a2a', 2);
  for (let i = 0; i < 42; i++) {
    const x = face[5].x + (face[4].x - face[5].x) * (i + .5) / 42;
    const fine = width / 42, d = depth * (.43 + roll() * .47);
    contour(c, [{ x: x - fine / 2, y }, { x: x + fine * .5, y },
      { x: x + fine * .39, y: y + d * .69 }, { x: x - fine * .3, y: y + d }],
    i % 3 ? '#0e2223' : '#46534c');
    line(c, { x: x - fine * .43, y }, { x: x - fine * .32, y: y + d }, '#91a58e73');
  }
  contour(c, perimeter(trim, depth * .38), '#192c2f', '#948361', 1.6);
  contour(c, perimeter(trim, depth * .16), '#776e53', INK, 1.5);
  contour(c, face, gradient(c, cy - height / 2, y, '#3c5855', '#142e31', '#253e3a'), '#d6ba77', 1.5);
  contour(c, perimeter(trim * .52), '#0c2528', '#87a392', 1);
  for (let i = 0; i < n * n; i++) {
    const corners = cellCorners(l, i, 1, .022);
    const p = cellPoint(l, i);
    const shade = ['#254645', '#22413e', '#224344', '#284945'][Math.floor(roll() * 4)];
    contour(c, corners, gradient(c, p.y - ch * .48, p.y + ch * .5, shade, '#173239'), '#67968375', .8);
    line(c, corners[0], corners[1], '#f7e8ae35', 1);
    line(c, corners[2], corners[3], '#051e26', Math.min(ch * .048, 3.1));
    c.save();
    c.beginPath();
    corners.forEach(q => c.lineTo(q.x, q.y));
    c.clip();
    for (let j = 0; j < 9; j++) {
      const x = p.x + (roll() - .6) * cw, y = p.y + (roll() - .5) * ch;
      line(c, { x, y }, { x: x + roll() * cw * .45, y: y - ch * .13 }, j % 2 ? '#95cabc10' : '#031b1b23', 1.15);
    }
    c.restore();
    const r = Math.min(4.5, ch * .065);
    contour(c, [{ x: p.x, y: p.y - r }, { x: p.x + r, y: p.y },
      { x: p.x, y: p.y + r }, { x: p.x - r, y: p.y }],
    '#97a6853d', '#bad4a861', .88);
  }
  // One bronze compass, engraved across the individual flagstones. Keep the
  // crossing marks pale enough for a luminous circuit to read in one glance.
  for (const ratio of [.122, .132, .321, .341, .435, .447]) {
    oval(c, cx, cy, width * ratio, height * ratio, undefined, '#d8bf783d', ratio > .44 ? 1.69 : .9);
  }
  trigrams(c, cx, cy, width * .44, height * .44, '#d2bc7145');
  for (let i = 0; i < 32; i++) {
    const f = TAU * (i + .5) / 32;
    const start = { x: cx + width * .133 * Math.cos(f), y: cy + height * .133 * Math.sin(f) };
    const end = { x: cx + width * .32 * Math.cos(f), y: cy + height * .32 * Math.sin(f) };
    if (i % 4 === 0) line(c, start, end, '#d1bf7d38');
    const mote = { x: cx + width * .43 * Math.cos(f), y: cy + height * .43 * Math.sin(f) };
    oval(c, mote.x, mote.y, 1.4, 1.1, '#ecd59560');
  }
  wash(c, cx, cy, width * .146, height * .157, '#63ecd45a');
  const radius = ch * .245;
  c.save();
  c.translate(cx, cy);
  c.scale(radius / 16, radius / 16);
  oval(c, 0, 0, 15.8, 15.8, '#071e25bc', '#b8be8985', .93);
  shape(c, 'M0 -14A14 14 0 0 0 0 14A7 7 0 0 0 0 0A7 7 0 0 1 0 -14Z', '#98ccb0bf');
  oval(c, 0, -7, 2.15, 2.15, '#b9dbbd');
  oval(c, 0, 7, 2.15, 2.15, '#0d2c31');
  c.restore();
  for (const [x, y] of [[-.5, -.5], [n - .5, -.5], [n - .5, n - .5], [-.5, n - .5]]) {
    const p = project(l, { x, y });
    const s = Math.max(.54, ch / 75);
    c.save();
    c.translate(p.x, p.y);
    c.scale(s, s);
    shape(c, 'M-7 2L-4 -9H4L7 2L0 5Z M-8 -8L-4 -11H4L8 -8L0 -6Z', '#203333', '#b29b61');
    shape(c, 'M-5 -11L-3 -18H3L5 -11Z', '#f7c572', '#6e4b2f', 1.3);
    shape(c, 'M-8 -18Q-2 -17 0 -24Q2 -17 8 -18L4 -16H-4Z', '#193033', GILT, .87);
    wash(c, 0, -13, 19, 19, '#ffa84c92');
    oval(c, 0, -13, 1.36, 2.95, '#fff4b5');
    c.restore();
  }
}

export function drawLandscape(c: Brush, l: FormationLayout) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const roll = grain(818);
  sky(c, l, roll);
  oldRoad(c, l, roll);
  altar(c, l, roll);
  // A thin rice-paper tooth is baked into the relief, never regenerated per frame.
  const paper = document.createElement('canvas');
  paper.width = paper.height = 151;
  const g = paper.getContext('2d');
  if (g) {
    for (let i = 0; i < 3600; i++) {
      g.fillStyle = i % 2 ? '#f7edd411' : '#000f151b';
      g.fillRect(roll() * 151, roll() * 151, 1 + roll(), .55 + roll() * .58);
    }
    c.fillStyle = c.createPattern(paper, 'repeat') ?? 'transparent';
    c.fillRect(0, 0, l.width, l.height);
  }
  c.fillStyle = gradient(c, 0, l.height * .15, '#040d16e6', '#07171a00');
  c.fillRect(0, 0, l.width, l.height * .15);
  c.fillStyle = gradient(c, l.height * .78, l.height, '#07171a00', '#030b12df');
  c.fillRect(0, l.height * .78, l.width, l.height * .22);
  c.restore();
}
