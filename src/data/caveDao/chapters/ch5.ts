import type { Layout } from '../../../engine/caveDao/defenseTypes.ts'
import { path, points, band, tide } from './layout.ts'
import { assault, connect } from './assault.ts'

const pads21 = points([730, 365], [655, 165], [855, 115], [505, 290], [855, 340], [380, 315], [255, 415], [305, 140], [530, 490], [655, 665], [480, 640], [330, 665], [830, 615], [205, 665], [530, 90])
const map21: Layout = {
  id: 21, name: '天门外栈', qi: 628,
  paths: [
    path([60, 190], [280, 290], [435, 120], [650, 205], [560, 475], [785, 585], [940, 345]),
    path([60, 545], [355, 620], [435, 385], [610, 340], [780, 135], [940, 345]),
  ],
  pads: pads21, links: connect(pads21),
  waves: assault(21, 2, ['thunder_hawk', 'chief', 'guard']),
}

const pads22 = points([730, 365], [630, 540], [530, 390], [880, 315], [430, 565], [230, 665], [280, 465], [480, 190], [280, 340], [605, 115], [880, 465], [855, 665], [755, 240], [230, 215], [880, 90])
const map22: Layout = {
  id: 22, name: '星锁双关', qi: 628,
  paths: [
    path([60, 170], [305, 125], [435, 400], [580, 515], [710, 100], [940, 195]),
    path([60, 570], [275, 605], [400, 395], [570, 215], [740, 650], [940, 530]),
  ],
  pads: pads22, links: connect(pads22),
  waves: assault(22, 2, ['mirror_fiend', 'crow', 'golem']),
}

const pads23 = points([655, 490], [780, 315], [655, 265], [530, 190], [355, 265], [280, 415], [255, 90], [830, 115], [505, 640], [780, 490], [230, 240], [855, 615], [705, 90], [480, 465], [355, 665])
const map23: Layout = {
  id: 23, name: '雷渊绝壁', qi: 652,
  paths: [
    path([60, 150], [330, 165], [515, 305], [690, 135], [855, 210], [940, 410]),
    path([60, 580], [285, 615], [390, 490], [640, 635], [825, 550], [940, 410]),
    path([60, 360], [250, 280], [435, 445], [620, 290], [740, 420], [940, 410]),
  ],
  pads: pads23, links: connect(pads23),
  waves: assault(23, 3, ['thunder_hawk', 'banner_demon', 'armored_rhino']),
}

const pads24 = points([680, 490], [630, 665], [830, 665], [455, 640], [255, 665], [205, 540], [305, 365], [880, 390], [455, 515], [255, 215], [755, 365], [405, 140], [580, 140], [780, 90], [630, 265])
const map24: Layout = {
  id: 24, name: '四象聚煞', qi: 676,
  paths: [
    path([60, 140], [305, 135], [495, 365], [620, 145], [940, 240]),
    path([60, 570], [250, 635], [495, 365], [620, 620], [940, 520]),
    path([60, 290], [265, 270], [495, 365], [770, 440], [940, 520]),
    path([60, 440], [305, 500], [495, 365], [785, 290], [940, 240]),
  ],
  pads: pads24, links: connect(pads24),
  waves: assault(24, 4, ['mirror_fiend', 'shaman', 'thunder_hawk']),
}

// Four trails: two source roads, two gates. The diagonal pair cross at the lock.
const north = path([63, 194], [174, 255], [260, 132], [394, 176], [414, 318], [508, 374])
const south = path([63, 555], [173, 476], [255, 615], [354, 582], [378, 439], [508, 374])
const dawn = path([508, 374], [606, 290], [597, 154], [770, 138], [817, 295], [927, 180]).slice(1)
const dusk = path([508, 374], [642, 429], [602, 590], [742, 627], [821, 460], [927, 560]).slice(1)
const map25: Layout = {
  id: 25, name: '九霄锁龙关', qi: 660,
  paths: [[...north, ...dawn], [...south, ...dusk], [...north, ...dusk], [...south, ...dawn]],
  pads: points([509, 255], [508, 474], [327, 364], [690, 368], [261, 260],
    [279, 487], [693, 245], [715, 514], [134, 347], [856, 376], [420, 134],
    [484, 616], [843, 133], [841, 605]),
  links: [[0, 1], [0, 2], [0, 6], [0, 10], [1, 2], [1, 3], [1, 7], [1, 11],
    [2, 4], [2, 5], [3, 6], [3, 7], [3, 9], [4, 8], [5, 8], [6, 12], [7, 13]],
  waves: [
    tide(22, band(0, 'mirror_fiend', 2, 2), band(1, 'mist', 7, 1.6, 1), band(3, 'thunder_hawk', 7, 1.1, 3)),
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

const pads35 = points([430, 465], [330, 665], [580, 515], [230, 465], [730, 390], [330, 290], [855, 390], [705, 615], [855, 265], [780, 115], [580, 265], [480, 140], [555, 640], [205, 265], [255, 115])
const map35: Layout = {
  id: 25, name: '雷池天险', qi: 652,
  paths: [
    path([60, 140], [260, 200], [410, 125], [610, 425], [810, 145], [940, 220]),
    path([60, 575], [245, 515], [365, 630], [630, 345], [775, 625], [940, 530]),
    path([60, 360], [310, 390], [455, 300], [620, 425], [940, 530]),
  ],
  pads: pads35, links: connect(pads35),
  waves: assault(35, 3, ['thunder_hawk', 'mirror_fiend', 'shaman']),
}

export const chapter5 = [map21, map22, map23, map24, map25]
export const endless5 = map35
