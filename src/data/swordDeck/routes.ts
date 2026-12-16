import { SWORD_TOMB_STAGES } from '../swordDao';
import type { TombNode } from '../../engine/swordDeck/types';

export type RouteNode = TombNode;
type Site = readonly [kind: 'battle' | 'elite' | 'boss' | 'camp', name: string, rank: number, story?: number];

function row(title: string, left: Site, middle: Site, right: Site): RouteNode[] {
  return [left, middle, right].map(([kind, name, rank, story], lane) =>
    ({ kind, lane, name: title + '·' + name, rank, ...(story === undefined ? {} : { story }) }));
}

const [gate, bridge, pond, returnEdge, reflection, grave] = SWORD_TOMB_STAGES;
const shallow = [
  row(gate.name, ['battle', '苇岸', 1], ['battle', '石阶', 2], ['elite', '雷痕', 3]),
  row(bridge.name, ['camp', '磨剑', 1, 0], ['battle', '守索', 1], ['elite', '鸣瓦', 3]),
  row(pond.name, ['battle', '寒鳞', 2], ['elite', '青蚕', 4], ['battle', '问雷', 3]),
  row(returnEdge.name, ['elite', '断岳', 4], ['battle', '云鼓', 3], ['battle', '解缆', 2]),
  row(reflection.name, ['battle', '天枢', 5], ['camp', '择铭', 2, 2], ['elite', '断碑', 4]),
  row(grave.name, ['boss', '余烬', 3], ['boss', '茧中', 4], ['boss', '斗转', 5]),
];

const deep = [
  // 第一幕 · 寻溪。古器与剑伤两条路都能在断崖前生根。
  row('寻溪', ['battle', '拂柳', 2], ['battle', '鸣雷', 3], ['elite', '毒蚕', 4]),
  row('断桥', ['camp', '磨剑', 1, 0], ['battle', '独木', 2], ['camp', '拾雷', 2, 1]),
  row('竹涧', ['elite', '穿林', 4], ['battle', '苔石', 2], ['battle', '飞瀑', 3]),
  row('苇洲', ['battle', '回风', 2], ['camp', '择铭', 1, 2], ['elite', '披星', 5]),
  row('断崖', ['boss', '山倾', 3], ['boss', '解衣', 4], ['boss', '载斗', 5]),
  // 第二幕 · 渡江。先留一口回气的余地，再去斩洪。
  row('古渡', ['camp', '夜饭', 2, 3], ['battle', '拒舟', 3], ['battle', '灯花', 4]),
  row('风口', ['battle', '折桅', 4], ['battle', '浮木', 3], ['elite', '星落', 5]),
  row('回水', ['elite', '剑匣', 5], ['camp', '补绳', 3, 4], ['battle', '燕返', 3]),
  row('潮头', ['battle', '舟底', 3], ['elite', '击楫', 6], ['camp', '拾雷', 2, 1]),
  row('斩洪', ['boss', '雷泽', 4], ['boss', '天门', 5], ['boss', '折锋', 6]),
  // 第三幕 · 归岸。三条路在末关都须面对同阶的剑尊。
  row('溪源', ['camp', '补绳', 3, 4], ['battle', '瘦松', 4], ['elite', '余魔', 6]),
  row('山腹', ['battle', '林深', 4], ['elite', '一叶', 6], ['battle', '割云', 5]),
  row('旧亭', ['elite', '断锋', 6], ['camp', '拓字', 4, 5], ['battle', '移星', 5]),
  row('灯下', ['battle', '雪衣', 5], ['elite', '问止', 6], ['camp', '夜饭', 3, 3]),
  row('归岸', ['boss', '近岸', 7], ['boss', '隔溪', 7], ['boss', '三寸', 7]),
];

export const ROUTES = { shallow, deep };

export interface CampAction {
  kind: 'heal' | 'remove' | 'upgrade' | 'warm' | 'ember' | 'relic';
  name: string;
  description: string;
  after: string;
}

// Indices align with the six vigils in stories.ts. Never charge a cost on
// reading or skipping the scene; the run resolves only the selected action.
export const CAMP_CHOICES: CampAction[][] = [
  [
    { kind: 'upgrade', name: '同磨一刃', description: '择一招洗练', after: '磨石小了一圈。松针落在剑背，没断。' },
    { kind: 'heal', name: '摊开伤手', description: '歇息，回复气血', after: '陆青松把你的手裹好，替你把剑也裹了。' },
  ],
  [
    { kind: 'ember', name: '接下雷烬', description: '将劫雷余烬收入剑匣', after: '断刃在掌中轻轻一颤，像雷声走远。' },
    { kind: 'relic', name: '拾起旧佩', description: '得一件古器', after: '你将余烬埋在瓦下，以旧佩为记。' },
  ],
  [
    { kind: 'remove', name: '只留姓名', description: '从剑匣舍去一招', after: '削尽那些夸耀剑速的字，名字反倒看得清了。' },
    { kind: 'relic', name: '摹下旧物', description: '得一件古器', after: '碑阴还刻着一把旧物。你在碑后找着了它。' },
  ],
  [
    { kind: 'warm', name: '借火温刃', description: '温养劫雷余烬', after: '汤未滚，断刃已透出一线白。' },
    { kind: 'heal', name: '趁热喝汤', description: '歇息，回复气血', after: '你一口喝得太急。船家笑着又给盛了半碗。' },
  ],
  [
    { kind: 'remove', name: '割去死结', description: '从剑匣舍去一招', after: '断绳只少了一指长。两岸又通了。' },
    { kind: 'heal', name: '坐下续绳', description: '歇息，回复气血', after: '旧绳里编进新麻。你也缓过一口气来。' },
  ],
  [
    { kind: 'upgrade', name: '添一笔止', description: '择一招洗练', after: '石上只多一笔。重读一遍，满纸剑光都有了归处。' },
    { kind: 'relic', name: '收存遗物', description: '得一件古器', after: '纸包里一角金石硌着心口。明日还得去溪边。' },
  ],
];
