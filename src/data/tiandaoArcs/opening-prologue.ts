import type { TiandaoBeat } from '../../engine/chronicle/tiandaoSchema';

// Do not put this leaf on the shelf: reading it again can neither replace
// the original handwriting nor claim a story outcome.
export const openingBeats: readonly TiandaoBeat[] = [
  { text: '夜雪。一行脚印，停在山门外。', pause: 780 },
  { speaker: '守卷人', portrait: 'keeper', side: 'left', mood: 'lamp',
    text: '进来罢。掸些雪到砚里，正好研墨。', pause: 440 },
  { text: '灯下一卷《长生录》。翻了百十页，竟无一字。', pause: 650 },
  { speaker: '你', portrait: 'traveler', side: 'right', mood: 'lowered',
    text: '山下都说，名字写在这上头，就能长生。', pause: 480 },
  { speaker: '守卷人', portrait: 'keeper', side: 'left', mood: 'smile',
    text: '那我可亏了。替人磨了一辈子墨，没写过自己的名。', pause: 750 },
  { speaker: '守卷人', portrait: 'keeper', side: 'left', mood: 'lowered',
    text: '你把剑给了谁，谁还在等你回山……这些，才记在卷里。', pause: 590 },
  { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still',
    text: '到了来世，我若连自己也不记得了呢？', pause: 600 },
  { speaker: '守卷人', portrait: 'keeper', side: 'left', mood: 'lamp',
    text: '那就翻回这一页。头一回入山，你是为了什么？', pause: 580 },
];
