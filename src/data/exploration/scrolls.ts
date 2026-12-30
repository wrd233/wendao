import { towerKingAt } from '../towerBestiary.ts';
import type { ScrollId } from '../../engine/exploration';

interface Sight {
  name: string;
  title: string;
  hint: string;
  action: string;
  result: string;
}

interface Scroll {
  name: string;
  floor: number;
  king: string;
  echoKing: string;
  verse: string;
  whisper: string;
  summons: string;
  revisit: string;
  rumor: string;
  spots: [Sight, Sight, Sight];
}

// A rhyme on a wall is not a record of a personal victory. The two domain
// ends are guarded by the living atlas, not the recurring bestiary's kings.
function gate(floor: number, rhyme: number, king = towerKingAt(floor).name) {
  const echo = towerKingAt(rhyme);
  return { floor, king, echoKing: echo.name, verse: echo.verse };
}

function sight(name: string, title: string, hint: string, action: string, result: string): Sight {
  return { name, title, hint, action, result };
}

export const scrolls: Record<ScrollId, Scroll> = {
  pool: {
    name: '返照潭', ...gate(5, 5),
    whisper: '崖上雪深。有一处，连薄冰也结不得。',
    summons: '三处暖意相合。雪上多出一双小鞋印。',
    revisit: '潭边歇脚亭下，积雪化开了一小块。',
    rumor: '筑基后循水脉，或习阵再来。懂丹火的看月霜，识剑的看梅枝。',
    // Display names only. POOL_READINGS remains the authority for all seven readings.
    spots: [
      sight('残碑', '碑上三痕', '积雪没过碑脚。', '拂雪取草', '剑痕里有一线暖水。'),
      sight('潭心', '逆水纹', '潭心的光往回收。', '探手试水', '风还没来，梅影动了。'),
      sight('梅枝', '水中梅', '雪压低枝。', '拨开梅枝', '潭底多开了一朵梅。'),
    ],
  },
  tomb: {
    name: '沉兵古冢', ...gate(15, 25),
    whisper: '玄铁碑前，满山的剑背都朝着水。',
    summons: '三声铁响，合成一声闸响。有人喊了个乳名。',
    revisit: '下游来了一封信。剑林中，磨石声停了。',
    rumor: '佩一柄真剑，或修至剑道二阶。若在论道台胜过陆青松，他也认得你。',
    spots: [
      sight('铁碑', '碑阴三短画', '碑阳全是武人的大名。碑阴沾着一层灶灰。', '拭去灶灰',
        '一笔一笔，写的尽是乳名。最底下三道短画，末一道留了个缺口。'),
      sight('剑林', '没过剑格的水', '剑刃都卷了。剑格上，牵着几缕细白的东西。', '拈起白丝',
        '是芦花。铁锈底下几条齐整的水线，比一个人还高。'),
      sight('暗炭', '烫手的铁环', '焦土下藏着一点红。吹去浮灰，露出半个铁环。', '搭上铁钩',
        '铁环带着一截闸链。试提一寸，山中几百柄断剑齐齐向后一仰。'),
    ],
  },
  kiln: {
    name: '赤炉药窟', ...gate(25, 30),
    whisper: '琉璃壁照得见炉前的人，照不见他的脸。',
    summons: '青焰贴着炉沿游了一周。蒲扇又摇起来了。',
    revisit: '一页焦纸从灰里翻了身。背面竟是封家书。',
    rumor: '试一回异火，或在丹房自题一方。千年珍株、北岸雅集的青眼，也能唤醒炉烟。',
    spots: [
      sight('冷泉', '石上三线', '泉水从石上三道细槽淌下，最浅的一道时断时续。', '掬水听声',
        '缺口朝着炉膛。水每落下一滴，窟里便响一声极轻的咳嗽。'),
      sight('残炉', '两边的手印', '炉身倾到一旁。两只手印，一只在铜上，一只在灰里。', '比一比掌纹',
        '铜上五指紧扣，灰里五指摊开。两只都是左手，虎口都有个小疤。'),
      sight('药匣', '一味无字', '匣子空着。凑到鼻端，闻到一股旧衣裳晒过的味道。', '揭开匣底',
        '青布衬里绣着半幅方。末一味空下三格，针还别在最后一格里。'),
    ],
  },
  ferry: {
    name: '沉舟鬼渡', ...gate(35, 45, '烬衣侯'),
    whisper: '黑水到了窗下。半条街沉着，门前的灯还在。',
    summons: '灯影成街。那艘沉船上，有人掀开门帘。',
    revisit: '水面有人跟你一同回头。且听他怎么称呼你。',
    rumor: '夜渡辨过宝，或与竞客结了怨，再照一照水。赠过剑、传过方，或已过一世，也能看见。',
    spots: [
      sight('纸灯', '灯上的门牌', '纸灯明灭，灯脚却钉在石桩上。每盏都有门牌。', '扶正灯脚',
        '第三家的门牌少了一角。指下三道浅痕，末一道刚好断在缺口。'),
      sight('沉舟', '向里开的门', '画舫斜倚石阶，舱门上有一双旧兽环。', '叩一叩门环',
        '门往里开。门框上刻着孩子长高的尺寸，最高一道已经没入江中。'),
      sight('水镜', '街心的雨', '空中没有雨。水里却有个人，一手提菜，一手撑伞。', '探看伞下',
        '他走到你脚下，收了伞，举手欲敲。倒影里，你正站在他家门内。'),
    ],
  },
  star: {
    name: '问星废殿', ...gate(50, 50, '玄冥妖尊'),
    whisper: '浑天仪走得极慢。它在等地上一件小事。',
    summons: '星纹相接。一线雪光，穿过石卷空下的末行。',
    revisit: '有人把砚台转了过来。缺口朝着你。',
    rumor: '阵中看过留门，或元婴后定过主修，再来读卷。化神、飞升或记得旧徒，亦可相见。',
    spots: [
      sight('断柱', '门里门外', '云渊上只余一对断柱，内外各有一条深槽。', '叩问柱身',
        '里面的人曾往外推，外面的人也往外拉。石上三道撬痕，末一道断了。'),
      sight('浑仪', '迟到一星', '众星沿环而行。有一颗星落在环外，贴着案脚。', '俯身看星',
        '俯下身才看见，那是远在山下的一扇窗。灯一亮，浑仪就慢上一刻。'),
      sight('石卷', '末行', '石案上摊着一卷书。宽窄厚薄，都与《长生录》一样。', '扫开石屑',
        '字已磨尽。卷尾一行独独平整，指腹摸过去，连一道旧刀痕也没有。'),
    ],
  },
};
