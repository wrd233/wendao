import type { Act, Choice, ScrollId } from '../../engine/exploration';

/** One canonical text for journal, chronicle and director's catalogue.
 * No score, asset path, player input or grant lives here. */
export interface Inscription {
  title: string;
  label: string;
  token: string;
  text: string;
}

function slip(title: string, label: string, token: string, text: string): Inscription {
  return { title, label, token, text };
}

const slips: Record<ScrollId, Record<Act, [Inscription, Inscription]>> = {
  pool: {
    core: [
      slip('雪上路', '把路留在雪上', '青苔路引', '返照潭，拂出碑脚一条路。天未明，已有病家循路来。'),
      slip('雪下路', '只教背药人认路', '一瓣暗梅', '返照潭，以梅花掩去足迹，独把暗记教给背药人。'),
    ],
    deep: [
      slip('客来有暖', '引温泉入歇脚亭', '半温石子', '返照潭，分泉暖了山亭。那年，梅花迟了半月。'),
      slip('梅早半月', '把暖流还给梅根', '早梅花信', '返照潭，暖流仍归梅根。山亭里，添了一摞干柴。'),
    ],
  },
  tomb: {
    core: [
      slip('铁上留名', '把乳名刻上铁碑', '乳名小拓', '沉兵古冢，替守闸人刻下乳名。风过时，山里有人应。'),
      slip('喊一声阿荻', '只向山中喊一声', '无铭铁拓', '沉兵古冢，没有落刀。朝山中喊了一声阿荻。'),
    ],
    deep: [
      slip('剑归故里', '送断剑过江', '旧鞘一寸', '沉兵古冢，托陆青松送断剑过江，铁穴里新楔了松木。'),
      slip('剑留闸下', '请家人到闸边来', '松烟剑影', '沉兵古冢，断剑仍镇旧闸。随陆青松去接那一家人。'),
    ],
  },
  kiln: {
    core: [
      slip('一炉好睡', '以泉水熄火', '一片冷釉', '赤炉药窟，浇熄了守夜的炉火。炉前人终于放下蒲扇。'),
      slip('替他一更', '接过蒲扇守夜', '焦边残方', '赤炉药窟，替炉前人守了一更。天明时，方上多了一味。'),
    ],
    deep: [
      slip('病家之字', '将病家的话传开', '药囊衬纸', '赤炉药窟，抄出病家所言，折入夜船上每一只药囊。'),
      slip('一封家书', '将原信送还家中', '素绢回缄', '赤炉药窟，未抄一字。托云岫把信送还旧日门庭。'),
    ],
  },
  ferry: {
    core: [
      slip('岸上等人', '留灯在岸', '灯脚青苔', '沉舟鬼渡，岸灯照着旧埠。雨里有人认出了自家门口。'),
      slip('水上认门', '带灯上船', '一缕船灯', '沉舟鬼渡，携灯入雾。那盏灯从此跟着夜船走。'),
    ],
    deep: [
      slip('此岸旧名', '替旧名应一声', '湿墨船契', '沉舟鬼渡，替水里的旧名应了一声。空船贴岸，等到天明。'),
      slip('彼岸新声', '听他自己开口', '未落墨的船契', '沉舟鬼渡，等水中人自己开口。第一句，问的是今日潮生。'),
    ],
  },
  star: {
    core: [
      slip('天门下款', '刻下守门人的名', '残星石印', '问星废殿，在天门下刻了守门人的名。自此有人来替。'),
      slip('天门无款', '给归人留一道缝', '门隙星砂', '问星废殿，空下末行。归人隔着门缝，看见了人间灯火。'),
    ],
    deep: [
      slip('卷上有雪', '请他写自己的名字', '砚角新雪', '问星废殿，请守卷人写下自己的名字。头一笔，纸就湿了。'),
      slip('卷外有山', '请他下山看雪', '一双雪印', '问星废殿，替守卷人研墨。他走到门外，踩出了第二行脚印。'),
    ],
  },
};

export function inscription(id: ScrollId, act: Act, choice: Choice): Inscription {
  return { ...slips[id][act][choice] };
}
