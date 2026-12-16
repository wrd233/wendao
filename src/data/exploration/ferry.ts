import type { Witness } from '../../engine/exploration';
import { cast, rest, scene, type Play } from './score';

const liu = cast('liu-tingchao', 'left', '柳听潮');
const guest = cast('ferryman-guest', 'right', '斗笠客');

// Two independent readings: what the river remembers of the market and
// what the traveller left on shore. An old grudge never proves a particular foe.
function onTheWater(w: Witness) {
  if (w.snub) return guest('在鬼市压得人住口，到了水上，可压得住自己的回声？', 'lowered');
  if (w.market) return guest('在鬼市辨过真伪。好眼力。你再辨辨，水里这个人，是真是假？', 'smile');
  return guest('水底这扇门，开开合合。那人怎的还不走？');
}

function inTheGlass(w: Witness) {
  if (w.gift && w.taught) return rest('镜里一手递剑，一手传方。水声里，有人唤了两遍师父。', 670);
  if (w.gift) return rest('镜里是你赠剑时的手。剑已到了徒弟手里，五根指头还虚虚握着。', 670);
  if (w.taught) return rest('亲手传下的丹方在水上翻了个面。徒弟一笔一画，正学你题字。', 670);
  if (w.life > 1) return rest('你看见两双脚。一双刚刚上船，一双还在上一世的岸边脱鞋。', 670);
  return rest('那人抬手叩门。你的指节随之一痛。', 670);
}

const play: Play = (act, w) => {
  if (act === 'core') return scene('ferry', act, '第三家', 'rain', [
    rest('斗笠客提起第三盏灯，水下便黑了一扇窗。'),
    liu('放回去。那一家子还没回来。', 'lamp'),
    guest('老柳，你说的大水那年，离如今多少年了？', 'lowered'),
    liu('我哪记得。我只记得，人上了我的船，门没上来。'),
    rest('他伸手入水，轻轻扣了扣兽环，像怕吵醒了人。', 640),
    guest('难怪鬼市总有雨声。原来是底下这条街，屋檐还在滴水。'),
    liu('有人隔江望见灯，就知道家在哪儿。'),
    guest('也有人走了一辈子水路。家在哪儿？问他，他朝船头一指。', 'lamp', 600),
    rest('灯芯只剩一点。斗笠客把提梁交到你手里。', 590),
  ], '第三家的灯挂哪儿？',
  ['岸不动，旧街还有一户亮着。', '你把灯安回石桩。水下那个提菜的人摸到了门环。响了两声，有人来应门。'],
  ['夜船到哪里，门就开在哪里。', '你把灯挂上船头。斗笠客解下湿衣，顺手往提梁上一搭。灯下滴起细雨，像有了一角屋檐。']);

  return scene('ferry', act, '应门', 'rain', [
    rest(w.earlier.ferry === 0 ? '岸灯不动，灯下的人每晚换一张脸。今夜是你的。' :
      '船灯轻轻一荡。船往前走，你的倒影留在了原处。'),
    onTheWater(w),
    inTheGlass(w),
    liu(w.life > 1 ? '前世有人喊你的时候，你也这么回头么？' :
      '你回头，他也回头。你倒说说，谁在叫谁？', 'lowered'),
    guest('我替人认过一回。指着水里说，是他。'),
    liu('你还记得他姓什么？'),
    guest('记得。自那天起，他就只能叫那一个名字了。', 'lowered', 720),
    rest('水面贴着一张船契，旧名已被雨洇开。有人在门里，叫了一声。', 760),
  ], '门内又唤了一声。',
  ['替他认下旧日来处，船上便有人等。', '你应了。柳听潮放下篙，把那张湿透的船契挪到篷里。晨雾散时，岸上响起一阵急急的脚步声。'],
  ['别替他起名。也许今夜无人来接。', '你让出门口。那人试了好几次，才问出一句：「今日几时涨潮？」柳听潮也当真答他，半点没有催。']);
};

export default play;
