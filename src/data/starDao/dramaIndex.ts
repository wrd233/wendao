import type { StarAct } from '../../engine/starDao';

// The journal can show a title and the reader's own choice without opening a play.
interface PlayEntry {
  title: string;
  hint: string;
  choices: readonly [string, string];
}

export const starPlays: Record<StarAct, PlayEntry> = {
  well: {
    title: '月食井纹',
    hint: '等第一回星断见了分晓。',
    choices: ['只留日历，不立新说', '姑记地脉之疑，来日再证'],
  },
  ferry: {
    title: '停船一班',
    hint: '读过《月食井纹》，看两回星断的应答。',
    choices: ['天明前离去，留一纸观水短笺', '陪他等潮落，教他认井纹'],
  },
  river: {
    title: '千里断流',
    hint: '读过《停船一班》，看三回星断的应答。',
    choices: ['留在古井石缝，给后来人', '收入随身星匣，来世再观药候'],
  },
};
