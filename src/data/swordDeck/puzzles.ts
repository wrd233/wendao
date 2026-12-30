export interface SwordPuzzle {
  id: number;
  name: string;
  intro: string[];
  outro: string[];
  /** One witnessed line of play. The engine checks combat, never this line. */
  solution: string[];
}

export const PUZZLES: SwordPuzzle[] = [
  {
    id: 1, name: '破定断蓄',
    intro: ['别看他剑尖，听脚下这块石头。', '先叩石，断他蓄力；空门一开，再递隔溪一剑。'],
    outro: ['石头只响了一声。', '蓄满的剑意还在，他却已无处落脚。'],
    solution: ['sunder', 'finish'],
  },
  {
    id: 2, name: '五灯通明',
    intro: ['四盏灯都亮了，还少一星火。', '先横舟，再探溪，守转攻处点亮末灯。', '留那枚金简，借剑影再出一回。'],
    outro: ['第五灯照见水底也有一把剑。', '你只出一招，水底那人替你走完了半招。'],
    solution: ['guard', 'strike', 'finish'],
  },
  {
    id: 3, name: '劫雷化伤',
    intro: ['弃了这截焦木，便白挨了雷。', '再拿一气温养余烬，百炼成锋，出剑不费气。'],
    outro: ['焦黑处一寸寸剥落，剑身有了一道银纹。', '从前望见它便知伤在何处。如今知锋在何处。'],
    solution: ['ember', 'tempered'],
  },
  {
    id: 4, name: '易兵变招',
    intro: ['水急舟轻，换一柄压得住浪的。', '易兵入斩岳，趁蓄势以断岳破定。', '将讨回的剑气，添给隔溪一剑。'],
    outro: ['山影落水，截断了江流。', '你把重剑放回匣中，袖上却还有一缕轻风。'],
    solution: ['switch', 'cleave', 'finish'],
  },
  {
    id: 5, name: '孤勇翻盘',
    intro: ['这一合，剑须收得住。先横舟，便收剑。', '气血不逾三成，首剑多削四点定力。', '下一合再叩石，送剑过溪。'],
    outro: ['余灯将熄，反照得剑尖分明。', '你等来的那一瞬，恰够一剑过去，再一剑回来。'],
    solution: ['guard', 'end', 'sunder', 'finish'],
  },
];
