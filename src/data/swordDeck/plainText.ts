import type { CardDef } from '../../engine/swordDeck/types';

// The encounter script and the log are part of the saved replay. Translate
// them only for display, never in the reducer or the saved companion record.
export function plainText(text: string) {
  return text
    .replace(/噬雷剑匣|剑匣/g, word => word === '剑匣' ? '牌库' : word)
    .replaceAll('尘剑', '弃牌')
    .replaceAll('初相须亲手命中', '先亲自出招，打中对手一次')
    .replaceAll('初相已印，气血过半见后相', '已击中，接着把对手气血打到一半')
    .replaceAll('两相已证，亲手落最后一剑', '考验已过，亲自打出最后一剑')
    .replaceAll('后相还差一纸剑证。', '打到半血后，还有一关。')
    .replaceAll('后相', '对手半血后')
    .replaceAll('亲手命中', '亲自击中对手')
    .replaceAll('还需亲手递出一剑', '再亲自击中对手一次')
    .replace(/再温养(\d+)次化剑，留掌中伤二。/, '再温养$1次化剑，收剑留手扣2血')
    .replaceAll('舍三血回二气', '花3血回2气')
    .replaceAll('留一血回一气', '留1血回1气')
    .replaceAll('仅余一血，不舍不回', '只剩1血，不扣血也不回气')
    .replaceAll('剑心通明 · 下道金简省一气，复映半剑。', '五灯已亮，下张绝招省1剑气，再打出一半威力。')
    .replaceAll('破定 · 空门。回一剑气，再抽一简。', '破定！回1剑气，再抽1张牌。')
    .replaceAll('来剑多', '对手攻击多')
    .replaceAll('真气燥热 · 越出剑，棘甲越重。', '连出超过10张，自己扣血，对手加盾。')
    .replaceAll('剑气已尽，收剑。', '已出到上限，自动收剑。')
    .replace(/截住蓄势(\d+)次/g, '打断蓄力 $1 次')
    .replaceAll('先断对手的蓄势', '先打断对手的蓄力')
    .replaceAll('此关不取剑简', '本关不拿牌')
    .replaceAll('退回潭畔护身。', '退回潭畔，给自己加盾。')
    .replaceAll('旧蜕护身。', '借旧蜕给自己加盾。')
    .replaceAll('莫只顾护身', '护盾只能挡一半')
    .replaceAll('专寻护身缺处', '专挑护盾薄处')
    .replaceAll('星线割开护身', '星线划破护盾')
    .replaceAll('双格护身', '额外加盾')
    .replaceAll('护身只抵一半', '护盾只抵一半')
    .replaceAll('器魂相随', '器魂助攻')
    .replaceAll('通明回锋', '五灯齐亮，来招更重')
    .replaceAll('剑域齐鸣', '剑域助攻')
    .replaceAll('空手竹环 · 掌中又来一简。', '空手竹环 · 补抽1张牌。')
    .replaceAll('已明，另抽一简。', '已生效，再抽1张牌。')
    .replaceAll('拈丹回气。', '服丹回血。')
    .replaceAll('蓄势已断', '蓄力已断')
    .replaceAll('掌中重剑，此合不费气。', '手里最费气的攻击牌，本回合不耗剑气。')
    .replaceAll('门开时掌中已空。留一道金简，破定之后再递。', '破定时手里已没牌。留张绝招，破防后再出。')
    .replaceAll('尚有余气，先看掌中可有承上启下的一剑。', '剑气还有富余，收剑前再看看手里能接哪一招。');
}

// A short and distinct front for cards with no direct damage, poise or
// shield. Full conditions, caps and trade-offs remain in the detail line.
const faces: Readonly<Record<string, string>> = {
  breath: '回1气抽1张', sealBreath: '抽2张可留牌', reedWhistle: '飞剑1抽1张',
  backwash: '唤2柄飞剑', windPact: '散意得盾抽牌', snowPact: '破定零费翻倍',
  oath: '蓄势抽1张', peakPact: '蓄势多削定7', ironPact: '防守也削定', rockPact: '留一半护盾',
  stormfront: '感电2抽2张', cloudPact: '落雷抽牌', stormKiln: '回1气可留牌', emberPact: '余烬回气感电',
  swarm: '墨毒翻倍抽1张', poisonPact: '破定借毒回血', needleSip: '墨毒加3层', shellPact: '舍血后伤害加6',
  lowStar: '悬星2抽1张', moonPact: '留牌省气增伤', poolPact: '保留剑气',
  shade: '借悬星弹反', lakePact: '弹反也削定',
  qingmingSeal: '首剑唤飞剑', jiuyouSeal: '首守加3层毒', zhoutianSeal: '每合蓄2星',
  jiuxiaoSeal: '首张绝招感电', mingwangSeal: '首张绝招加盾',
};

export function shortEffect(card: CardDef): string {
  if (card.id === 'ritual') {
    if (card.description.includes('不舍不回')) return '只抽2张';
    return card.description.includes('留一血') ? '留1血回1气' : '花3血回2气';
  }
  if (card.id === 'ember') {
    const steps = card.description.match(/再温养(\d+)次/);
    return steps ? '再养' + steps[1] + '次化剑' : '温养成剑';
  }
  return faces[card.id] ?? (card.damage ? card.damage + '伤' : card.poise ? '削定' + card.poise : '护盾+' + card.block);
}
