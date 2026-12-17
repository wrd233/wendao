import type { MonsterKind, Point, Valley, Wave } from '../../engine/caveDao/defenseTypes.ts'

type XY = [number, number]
const points = (...pairs: XY[]): Point[] => pairs.map(([x, y]) => ({ x, y }))

/**
 * Round each bend twice at authoring scale, not at display scale. Both the
 * renderer and the road-distance integrator consume this exact same polyline.
 * Endpoints survive subdivision, so two trails merge without a visual seam.
 */
function path(...knots: XY[]): Point[] {
  let line = points(...knots)
  for (let pass = 0; pass < 2; pass++) {
    const next = [line[0]]
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1]
      const b = line[i]
      next.push({ x: (3 * a.x + b.x) / 4, y: (3 * a.y + b.y) / 4 },
        { x: (a.x + 3 * b.x) / 4, y: (a.y + 3 * b.y) / 4 })
    }
    line = [...next, line[line.length - 1]]
  }
  return line
}

type Group = Wave['groups'][number]
const band = (path: number, kind: MonsterKind, count: number, interval: number, delay = 0): Group =>
  ({ path, kind, count, interval, delay })
const tide = (gap: number, ...groups: Group[]): Wave => ({ gap, groups })

// The upper bend is the first kill zone. The south-facing elbow catches leaks.
const bamboo: Valley = {
  id: 1, name: '青竹山门', qi: 265,
  paths: [
    path([65, 185], [174, 152], [339, 199], [506, 136], [665, 145], [750, 196],
      [751, 307], [664, 369], [520, 357], [410, 334], [289, 374], [226, 444],
      [254, 531], [368, 590], [507, 574], [623, 539], [770, 614], [855, 598], [930, 536]),
  ],
  pads: points([367, 454], [510, 452], [209, 275], [360, 265], [516, 256],
    [648, 250], [842, 293], [134, 446], [679, 462], [816, 493]),
  links: [[0, 1], [0, 3], [1, 4], [1, 8], [2, 3], [2, 7], [3, 4], [4, 5], [5, 6], [8, 9]],
  waves: [
    tide(33, band(0, 'imp', 9, 1.35)),
    tide(33, band(0, 'imp', 12, .8), band(0, 'guard', 2, 5, 3)),
    tide(33, band(0, 'guard', 6, 2.4), band(0, 'imp', 12, .6, 3)),
    tide(33, band(0, 'imp', 19, .5), band(0, 'guard', 7, 2, 2), band(0, 'chief', 2, 6, 4)),
    tide(33, band(0, 'guard', 10, 1.5), band(0, 'imp', 16, .55, 2), band(0, 'chief', 3, 4, 6)),
    tide(33, band(0, 'chief', 4, 4), band(0, 'guard', 13, 1.1, 1), band(0, 'imp', 18, .55, 4)),
  ],
}

// The two bridges cover the same channel. Only their far banks share a road.
const island = path([672, 375], [738, 367], [784, 427], [856, 454], [940, 360]).slice(1)
const frost: Valley = {
  id: 2, name: '断桥寒渡', qi: 275,
  paths: [
    [...path([62, 243], [172, 345], [255, 206], [327, 205], [468, 205], [549, 132],
      [637, 149], [668, 235], [580, 320], [672, 375]), ...island],
    [...path([62, 511], [163, 394], [262, 535], [338, 545], [468, 545], [552, 621],
      [658, 598], [676, 515], [584, 427], [672, 375]), ...island],
  ],
  pads: points([538, 369], [722, 278], [722, 480], [845, 321], [831, 557],
    [272, 318], [283, 441], [510, 255], [499, 485], [146, 187], [142, 562]),
  links: [[0, 1], [0, 2], [0, 7], [0, 8], [1, 3], [2, 4], [5, 6], [5, 9], [6, 10]],
  waves: [
    tide(34, band(0, 'wolf', 6, 1.4), band(1, 'imp', 8, 1.2, 3)),
    tide(34, band(1, 'wolf', 10, .95), band(0, 'guard', 5, 2, 2)),
    tide(34, band(0, 'mist', 6, 2.1), band(1, 'imp', 12, .7), band(1, 'wolf', 6, .95, 7)),
    tide(34, band(0, 'guard', 7, 1.9), band(1, 'mist', 7, 1.8, 2), band(0, 'wolf', 12, .75, 6)),
    tide(34, band(1, 'chief', 1, 1), band(0, 'wolf', 16, .7, 1), band(1, 'mist', 10, 1, 5)),
    tide(34, band(0, 'guard', 9, 1.5), band(1, 'wolf', 14, .85), band(0, 'chief', 1, 1, 3),
      band(1, 'mist', 8, 1, 6), band(0, 'wolf', 8, .75, 8)),
  ],
}

// Lava separates the lanes until the final ascent; inner cliffs can cover both.
const caldera: Valley = {
  id: 3, name: '赤焰峡谷', qi: 300,
  paths: [
    path([59, 197], [126, 162], [202, 185], [225, 307], [382, 300], [423, 148], [547, 130],
      [601, 301], [704, 292], [766, 139], [868, 160], [879, 319], [938, 379]),
    path([59, 577], [162, 597], [237, 433], [355, 462], [410, 597], [544, 584],
      [601, 454], [741, 433], [809, 614], [913, 542], [870, 446], [938, 379]),
  ],
  pads: points([615, 381], [480, 368], [336, 385], [172, 365], [315, 205], [318, 556],
    [493, 250], [478, 492], [658, 167], [683, 549], [788, 373], [801, 249]),
  links: [[0, 1], [0, 10], [1, 2], [1, 6], [1, 7], [2, 3], [2, 4], [2, 5], [4, 6],
    [5, 7], [6, 8], [7, 9], [8, 11], [10, 11]],
  waves: [
    tide(30, band(0, 'golem', 2, 5.5), band(1, 'crow', 6, 1.5, 4), band(0, 'imp', 7, .9, 4)),
    tide(30, band(1, 'golem', 4, 3.1), band(0, 'crow', 10, 1, 3), band(1, 'wolf', 7, .8, 6)),
    tide(30, band(0, 'guard', 8, 1.4), band(1, 'mist', 8, 1.5, 1), band(0, 'crow', 7, 1, 6)),
    tide(30, band(1, 'golem', 5, 2.8), band(0, 'golem', 4, 2.9, 1), band(1, 'crow', 11, 1, 5)),
    tide(30, band(1, 'wolf', 16, .6), band(0, 'chief', 1, 1), band(0, 'mist', 9, 1, 2), band(1, 'guard', 6, 2, 4)),
    tide(30, band(0, 'crow', 13, .82), band(1, 'crow', 12, 1, 3), band(0, 'golem', 6, 2.4), band(1, 'mist', 6, 1.5, 5)),
    tide(30, band(1, 'chief', 2, 6), band(0, 'golem', 8, 1.95), band(1, 'crow', 12, .9), band(0, 'crow', 10, 1, 4)),
  ],
}

// A short central burial road puts a different deadline on each flank.
const tomb: Valley = {
  id: 4, name: '白骨古道', qi: 315,
  paths: [
    path([62, 159], [224, 149], [284, 238], [397, 241], [479, 137], [641, 139],
      [664, 286], [786, 309], [835, 387], [935, 378]),
    path([62, 572], [201, 611], [266, 530], [369, 504], [451, 608], [615, 577],
      [697, 444], [782, 455], [835, 387], [935, 378]),
    path([150, 373], [366, 382], [484, 323], [596, 392], [706, 345], [835, 387], [935, 378]),
  ],
  pads: points([475, 431], [597, 454], [533, 232], [354, 148], [733, 200], [858, 272],
    [745, 543], [862, 476], [187, 280], [163, 456], [331, 447], [333, 309]),
  links: [[0, 1], [0, 10], [1, 6], [2, 3], [2, 4], [3, 11], [4, 5], [5, 7], [6, 7],
    [8, 9], [8, 11], [9, 11], [10, 11]],
  waves: [
    tide(29, band(0, 'bone', 10, .8), band(1, 'bone', 10, .8, 2), band(2, 'summoner', 1, 1, 6)),
    tide(30, band(1, 'bomber', 6, 2), band(0, 'summoner', 2, 6), band(2, 'wolf', 12, .8, 3)),
    tide(30, band(2, 'bone', 20, .5), band(0, 'golem', 5, 2.5), band(1, 'mist', 9, 1, 3)),
    tide(30, band(1, 'summoner', 3, 4), band(2, 'bomber', 7, 1.5, 1), band(0, 'crow', 11, .95, 3), band(1, 'guard', 5, 1.7, 4)),
    tide(30, band(2, 'chief', 1, 1), band(0, 'bone', 18, .6), band(1, 'bomber', 9, 1.2, 2), band(0, 'summoner', 3, 4, 3)),
    tide(30, band(1, 'crow', 14, .9), band(2, 'summoner', 3, 4), band(1, 'golem', 6, 2.4), band(0, 'wolf', 18, .6, 4)),
    tide(30, band(0, 'chief', 4, 3), band(1, 'chief', 5, 2.25, 1), band(2, 'bomber', 10, 1, 2), band(1, 'summoner', 6, 1.6, 3),
      band(2, 'crow', 16, .7, 5), band(0, 'golem', 10, 1, 6)),
  ],
}

// Four trails: two source roads, two gates. The diagonal pair cross at the lock.
const north = path([63, 194], [174, 255], [260, 132], [394, 176], [414, 318], [508, 374])
const south = path([63, 555], [173, 476], [255, 615], [354, 582], [378, 439], [508, 374])
const dawn = path([508, 374], [606, 290], [597, 154], [770, 138], [817, 295], [927, 180]).slice(1)
const dusk = path([508, 374], [642, 429], [602, 590], [742, 627], [821, 460], [927, 560]).slice(1)
const dragon: Valley = {
  id: 5, name: '九霄锁龙关', qi: 325,
  paths: [[...north, ...dawn], [...south, ...dusk], [...north, ...dusk], [...south, ...dawn]],
  pads: points([509, 255], [508, 474], [327, 364], [690, 368], [261, 260],
    [279, 487], [693, 245], [715, 514], [134, 347], [856, 376], [420, 134],
    [484, 616], [843, 133], [841, 605]),
  links: [[0, 1], [0, 2], [0, 6], [0, 10], [1, 2], [1, 3], [1, 7], [1, 11],
    [2, 4], [2, 5], [3, 6], [3, 7], [3, 9], [4, 8], [5, 8], [6, 12], [7, 13]],
  waves: [
    tide(22, band(0, 'guard', 6, 2), band(1, 'mist', 7, 1.6, 1), band(3, 'crow', 7, 1.1, 3)),
    tide(22, band(2, 'golem', 5, 2.5), band(3, 'golem', 5, 2.5, 1), band(0, 'wolf', 12, .8, 4)),
    tide(22, band(1, 'summoner', 2, 7), band(0, 'bomber', 6, 1.7), band(2, 'crow', 12, 1, 1), band(3, 'wolf', 13, .8, 4)),
    tide(22, band(3, 'chief', 1, 1), band(2, 'guard', 10, 1.3), band(1, 'mist', 8, 1.3, 3), band(0, 'wolf', 16, .65, 4)),
    tide(22, band(0, 'crow', 16, .72), band(1, 'crow', 12, .86, 1), band(2, 'golem', 5, 2.6), band(3, 'summoner', 3, 4, 3)),
    tide(22, band(3, 'chief', 2, 6), band(2, 'summoner', 4, 3.5), band(1, 'bomber', 8, 1.6, 1), band(0, 'guard', 11, 1, 4)),
    tide(22, band(1, 'golem', 6, 2), band(0, 'summoner', 3, 5), band(3, 'crow', 16, .7, 2),
      band(2, 'mist', 12, .85, 3), band(3, 'chief', 2, 6, 4)),
    tide(22, band(2, 'lord', 1, 1), band(3, 'chief', 2, 5, 2), band(0, 'crow', 12, 1, 4),
      band(1, 'golem', 5, 2.5, 5), band(3, 'mist', 9, 1, 7)),
  ],
}

export const VALLEYS: Valley[] = [bamboo, frost, caldera, tomb, dragon]
