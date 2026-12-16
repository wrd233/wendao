import type { PoolSpot, TowerClue } from './exploration/pool';

export * from './exploration/pool';

interface Reading {
  spot: PoolSpot;
  title: string;
  hint: string;
  action: string;
  result: string;
  herb?: 'green_spirit_grass' | 'snowbell' | 'frost_pollen';
}

export const POOL_READINGS: Record<TowerClue, Reading> = {
  stele: {
    spot: 'stele', title: '碑上三痕',
    hint: '北崖积雪没过了碑脚。唯独三道剑痕里，草尖还是青的。',
    action: '拂雪取草', result: '草根下藏着一道细流。最浅的剑痕里，水竟是温的。', herb: 'green_spirit_grass',
  },
  pool: {
    spot: 'pool', title: '逆水纹',
    hint: '花瓣逐水向东，潭心的光却一圈圈往回收。',
    action: '探手试水', result: '指尖一暖，岸上的梅影也跟着动了。风还没来。',
  },
  plum: {
    spot: 'plum', title: '水中梅',
    hint: '雪压低枝，有一朵红梅落在了水面，久久不沉。',
    action: '拨开梅枝', result: '枝上一朵也不少。水里多出来的那一朵，开在潭底。',
  },
  echo: {
    spot: 'pool', title: '花下有铃',
    hint: '顺着碑下暖流望去，梅影底下浮出一朵霜铃。根仍攀在石缝里。',
    action: '留根采花', result: '你只取了一朵。暖流又绕过老根，一枚新苞慢慢抬起了头。', herb: 'snowbell',
  },
  root: {
    spot: 'stele', title: '以水作脉',
    hint: '再看碑脚那条细流，起伏竟与筑基时的吐纳相合。',
    action: '循脉回望', result: '三道剑痕首尾相接，暖水从碑下出，绕过花根，又流回山腹。',
  },
  frost: {
    spot: 'pool', title: '月下辨药',
    hint: '用上辨火的本事，才看出那枚新苞上一层细霜，并非寒气。',
    action: '接一捧月霜', result: '指腹沾上淡淡药香。剑痕引水，寒暖交替，竟是以一潭作丹炉。', herb: 'frost_pollen',
  },
  return: {
    spot: 'plum', title: '故剑归枝',
    hint: '回看没入潭底的梅影，认出了一道剑锋收势的弧线。',
    action: '以枝代剑', result: '枝头轻点，潭水分向两岸。刻碑人曾在此收剑，留了一线生路给花。',
  },
};
