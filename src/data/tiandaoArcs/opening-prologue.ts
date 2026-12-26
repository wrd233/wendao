import type { TiandaoBeat } from '../../engine/chronicle/tiandaoSchema';

// Do not put this leaf on the shelf: reading it again can neither replace
// the original handwriting nor claim a story outcome.
export const openingBeats: readonly TiandaoBeat[] = [
  { text: '雪夜，山门砰地一震。门缝里挤进半截刀尖。', pause: 350 },
  { speaker: '门外', text: '执律司封山！清查旧历遗物。窝藏无字册的，连人带屋一起烧！', pause: 280 },
  { text: '你怀里的《长生录》忽然发烫。翻开一看，满卷无字。', pause: 380 },
  { speaker: '你', portrait: 'traveler', side: 'right', mood: 'lowered',
    text: '他们要的是这本？我这就把它扔进火里。', pause: 250 },
  { speaker: '守卷人', portrait: 'keeper', side: 'left', mood: 'lamp',
    text: '慢着！看最后一页。', pause: 320 },
  { text: '灰白的纸上渗出你的名字。守卷人一把推开暗门，门后便是锁妖塔。', pause: 420 },
  { speaker: '守卷人', portrait: 'keeper', side: 'left', mood: 'still',
    text: '先打坐吐纳，冲开经脉。活过锁妖塔前两层，才有资格留在山上。', pause: 390 },
  { speaker: '守卷人', portrait: 'keeper', side: 'left', mood: 'lamp',
    text: '趁他们还没破门，告诉我。你冒死入山，求的是什么？', pause: 320 },
];
