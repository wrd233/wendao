import type { GameState } from '../types/game';
import type { TiandaoMood } from '../engine/chronicle/tiandaoSchema';
import type { GuardianPortraitId, StoryBeat, StoryPathAxis } from './storyScript';

export type SageEchoId =
  | 'sage_dongfang'
  | 'sage_fengjiuge'
  | 'sage_longgong'
  | 'sage_wuyong'
  | 'sage_honglian'
  | 'sage_xingsu';

export interface SageEchoChoice {
  id: string;
  label: string;
  hint: string;
  axis: StoryPathAxis;
  flag: string;
  reward: {
    stones?: number;
    spirit?: number;
    talentPoints?: number;
  };
  aftermath: readonly StoryBeat[];
}

export interface SageEchoConfig {
  id: SageEchoId;
  title: string;
  sageName: string;
  sageTitle: string;
  portrait: GuardianPortraitId;
  mood: TiandaoMood;
  teaser: string;
  unlockHint: string;
  isUnlocked: (state: GameState) => boolean;
  /** 完成本卷即挂上的通用见闻标记，可在主线高潮触发专属回响 */
  seenFlag: string;
  beats: readonly StoryBeat[];
  choices: readonly [SageEchoChoice, SageEchoChoice];
}

export const SAGE_ECHOES: readonly SageEchoConfig[] = [
  {
    id: 'sage_dongfang',
    title: '残灯算账',
    sageName: '东方长凡',
    sageTitle: '智道星影',
    portrait: 'guardian:dongfang_changfan',
    mood: 'lantern',
    teaser: '黑市货架后闪出一缕智道残影，教你三步把别人设的死套反扣回去。',
    unlockHint: '筑基圆满并开启万宝仙坊',
    isUnlocked: (s) => s.realmIndex >= 3 && s.unlockedSystems.includes('market'),
    seenFlag: 'sage_dongfang_seen',
    beats: [
      { text: '万宝仙坊打烊后，你刚摆开新买的灵材，灯芯忽然劈啪一响，跳出个摇羽扇的老者虚影。', pause: 320 },
      { speaker: '东方长凡', portrait: 'guardian:dongfang_changfan', side: 'left', mood: 'smile', text: '小友，你方才买的那盒青霜砂，底角被掌柜掺了三成石粉。你就这么扛回来了？' },
      { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '星盘里请下来的智道先贤？一万年前的老祖，还管黑市缺斤少两？' },
      { speaker: '东方长凡', portrait: 'guardian:dongfang_changfan', side: 'left', mood: 'still', text: '当年我在北原养活一整个部族，哪天不是从牙缝里抠灵石。看你这身穷酸劲儿，倒让我想起年轻时候。' },
      { speaker: '东方长凡', portrait: 'guardian:dongfang_changfan', side: 'left', mood: 'lamp', text: '那掌柜明天一早要跟名门采买交货，正缺十株青灵草顶数。你手里的假砂别急着扔，有两种用法。' },
      { speaker: '东方长凡', portrait: 'guardian:dongfang_changfan', side: 'left', mood: 'smile', text: '要么暗里抬价反卡他脖子，连本带利刮他三倍；要么拿假砂换他一个长期底价口子。挑哪样？' },
    ],
    choices: [
      {
        id: 'squeeze',
        label: '反卡脖子刮三倍',
        hint: '趁他交货急用狠宰一笔，落袋灵石 +260，偏向极算。',
        axis: 'refine',
        flag: 'sage_dongfang_squeeze',
        reward: { stones: 260 },
        aftermath: [
          { text: '次日午时，掌柜满头大汗递来一袋沉甸甸的灵石，嘴里直赔不是。', pause: 300 },
          { speaker: '东方长凡', portrait: 'guardian:dongfang_changfan', side: 'left', mood: 'smile', text: '爽利。记住，算计人不必讲脸面，但千万别留把柄给对方过夜。' },
        ],
      },
      {
        id: 'channel',
        label: '压低他半年的进货价',
        hint: '不逼死他，改签一条长线底价渠，获灵石 +120 与神识 +40。',
        axis: 'break',
        flag: 'sage_dongfang_channel',
        reward: { stones: 120, spirit: 40 },
        aftermath: [
          { text: '掌柜松了口气，麻利签了折价契，还顺嘴漏了两条黑市秘货的风声。', pause: 300 },
          { speaker: '东方长凡', portrait: 'guardian:dongfang_changfan', side: 'left', mood: 'still', text: '放长线比杀鸡取卵难，也更经得起耗。这脑子够用到金丹了。' },
        ],
      },
    ],
  },

  {
    id: 'sage_fengjiuge',
    title: '无谱之音',
    sageName: '凤九歌',
    sageTitle: '音道星影',
    portrait: 'guardian:feng_jiuge',
    mood: 'rain',
    teaser: '论道台散场后的雨夜，有人在屋檐下弹断一根弦，点破你招式里学别人的毛病。',
    unlockHint: '踏入金丹并开启天骄论道台或藏剑阁',
    isUnlocked: (s) => s.realmIndex >= 4 && (s.unlockedSystems.includes('arena') || s.unlockedSystems.includes('gear')),
    seenFlag: 'sage_fengjiuge_seen',
    beats: [
      { text: '论道台下了一场急雨，观众散尽。青石阶尽头站着个红白衣袍的男修虚影，指尖压着半截雨声。', pause: 320 },
      { speaker: '凤九歌', portrait: 'guardian:feng_jiuge', side: 'left', mood: 'still', text: '刚才台上那一剑，起手学名门，收势学散修，中段又硬塞了两分魔道狠气。打得赢，可听着刺耳。' },
      { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '打赢不就够了？' },
      { speaker: '凤九歌', portrait: 'guardian:feng_jiuge', side: 'left', mood: 'smile', text: '金丹以前够了。往上走，别人给你的谱子总会卡壳。我当年不跪天庭，也不入魔道，就因为两边的谱子都不合我嗓子。' },
      { speaker: '凤九歌', portrait: 'guardian:feng_jiuge', side: 'left', mood: 'lamp', text: '雨声快停了。我这儿有半截《命运歌》残韵，能帮你把招式里的杂音震出去——但你得先说，你出剑是为了压过谁，还是只为了自己听着顺耳？' },
    ],
    choices: [
      {
        id: 'own_tune',
        label: '只合自己的手',
        hint: '删繁就简、自成一格，获悟道点 +2 与神识 +60。',
        axis: 'break',
        flag: 'sage_fengjiuge_own',
        reward: { talentPoints: 2, spirit: 60 },
        aftermath: [
          { text: '雨滴在空中顿了半拍，化作一声清越琴音撞进识海，先前几处别扭的剑路豁然贯通。', pause: 320 },
          { speaker: '凤九歌', portrait: 'guardian:feng_jiuge', side: 'left', mood: 'smile', text: '好。往后别人喊你正道还是魔头，随他们去吧。' },
        ],
      },
      {
        id: 'crush_foe',
        label: '压服挡路的所有人',
        hint: '把杀意催到极致，获灵石 +480 与悟道点 +1。',
        axis: 'refine',
        flag: 'sage_fengjiuge_crush',
        reward: { stones: 480, talentPoints: 1 },
        aftermath: [
          { text: '琴音猛然转急，像铁骑踏碎石阶，震得你佩剑嗡嗡作响。', pause: 300 },
          { speaker: '凤九歌', portrait: 'guardian:feng_jiuge', side: 'left', mood: 'still', text: '锋芒够利。小心别哪天把自个儿也一并震断了。' },
        ],
      },
    ],
  },

  {
    id: 'sage_longgong',
    title: '旧堤余气',
    sageName: '龙公',
    sageTitle: '气道星影',
    portrait: 'guardian:long_gong',
    mood: 'blade',
    teaser: '锁妖塔裂缝溢煞，旧天庭最后的守塔老龙人现身，对如今的新天庭嗤之以鼻。',
    unlockHint: '锁妖塔通关至少第 10 层且踏入金丹',
    isUnlocked: (s) => s.realmIndex >= 4 && s.bestTowerWave >= 10,
    seenFlag: 'sage_longgong_seen',
    beats: [
      { text: '锁妖塔十层石壁裂开一道黑缝，浊气涌出的瞬间，一双龙角老者的虚影按住石缝，硬生生把魔气拍了回去。', pause: 340 },
      { speaker: '龙公', portrait: 'guardian:long_gong', side: 'left', mood: 'still', text: '这塔修得太糙。外头贴满新天庭的符纸，里头阵脚却全是偷工减料的死结。' },
      { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '您当年是旧天庭的擎天柱，如今的后人都在拼命重造宿命，您反倒看不上？' },
      { speaker: '龙公', portrait: 'guardian:long_gong', side: 'left', mood: 'lowered', text: '当年我连亲手带大的徒弟都敢打，连龙人一族都舍得灭，是为了守住真正护佑人族的天地大势。' },
      { speaker: '龙公', portrait: 'guardian:long_gong', side: 'left', mood: 'sword', text: '现在这帮货色，自己怕死、怕出第二个方源，拿凡人灵脉去凑假宿命，也配挂天庭的匾？' },
      { speaker: '龙公', portrait: 'guardian:long_gong', side: 'left', mood: 'still', text: '塔底这缕三气余脉快散了。你是打算拿它补强自己护体气墙，还是顺手把十层裂口封瓷实？' },
    ],
    choices: [
      {
        id: 'seal_crack',
        label: '借三气封死塔缝',
        hint: '稳住十层裂口免得浊气外泄，获悟道点 +2 与神识 +80。',
        axis: 'anchor',
        flag: 'sage_longgong_sealed',
        reward: { talentPoints: 2, spirit: 80 },
        aftermath: [
          { text: '三道气墙轰然合拢，石壁黑缝重新弥合。龙公满意地点了点头。', pause: 300 },
          { speaker: '龙公', portrait: 'guardian:long_gong', side: 'left', mood: 'still', text: '心里装着事的人，腰杆才压不弯。往后遇到新天庭那帮小辈，替我扇他们一巴掌。' },
        ],
      },
      {
        id: 'absorb_qi',
        label: '全数吞入自身气海',
        hint: '化为己用催涨实力，获灵石 +620 与神识 +80。',
        axis: 'refine',
        flag: 'sage_longgong_absorbed',
        reward: { stones: 620, spirit: 80 },
        aftermath: [
          { text: '狂暴龙气涌入经脉，震得气海翻江倒海，塔缝却仍留着一线微光。', pause: 300 },
          { speaker: '龙公', portrait: 'guardian:long_gong', side: 'left', mood: 'lowered', text: '哼，跟当年我那徒弟一样贪。东西你拿走了，塔塌那天别跑。' },
        ],
      },
    ],
  },

  {
    id: 'sage_honglian',
    title: '河边旧纸',
    sageName: '红莲魔尊',
    sageTitle: '宙道星影',
    portrait: 'guardian:hong_lian',
    mood: 'snow',
    teaser: '元婴轮回台边，赤影蹲在水洼前叠纸船，聊起当年春秋蝉重活无数次也没能改掉的事。',
    unlockHint: '踏入元婴期，或历经至少一次兵解轮回',
    isUnlocked: (s) => s.realmIndex >= 5 || s.reincarnationCount >= 1,
    seenFlag: 'sage_honglian_seen',
    beats: [
      { text: '轮回台积雪化出一洼红水。一道穿赤袍的青年虚影蹲在边上，拿枯叶折了只歪歪扭扭的小船。', pause: 340 },
      { speaker: '红莲魔尊', portrait: 'guardian:hong_lian', side: 'left', mood: 'still', text: '你怀里那本书挺吵的。真灵一进一出，震得光阴残流直打哆嗦。' },
      { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '你就是砸碎宿命前、借春秋蝉重活了无数次的红莲魔尊？' },
      { speaker: '红莲魔尊', portrait: 'guardian:hong_lian', side: 'left', mood: 'smile', text: '别听外头吹得那么神。前一百次重活，我每回都以为只要早跑半步、多算一步，就能把想救的人救下来。结果死了两百回，次次换个法子死。' },
      { speaker: '红莲魔尊', portrait: 'guardian:hong_lian', side: 'left', mood: 'lowered', text: '后来我才想明白，光阴重来不是为了让你把每件事都修成满分，是为了让你看清——就算知道必输，你到底还肯不肯再赌一把。' },
      { speaker: '红莲魔尊', portrait: 'guardian:hong_lian', side: 'left', mood: 'still', text: '现在你也有重活的本钱了。这只赤叶船能帮你多记一笔先机，拿去怎么使？' },
    ],
    choices: [
      {
        id: 'bet_again',
        label: '下一世换条路再试',
        hint: '把重来当作探明底牌的筹码，获悟道点 +2 与神识 +140。',
        axis: 'break',
        flag: 'sage_honglian_bet',
        reward: { talentPoints: 2, spirit: 140 },
        aftermath: [
          { text: '赤叶船顺水漂远，水面映出你几条从未走过的模糊路影。', pause: 320 },
          { speaker: '红莲魔尊', portrait: 'guardian:hong_lian', side: 'left', mood: 'smile', text: '对味。上九霄那天，别让那群装神弄鬼的雷把书劈烂了。' },
        ],
      },
      {
        id: 'keep_grip',
        label: '这一世就把账算死',
        hint: '不寄望虚无来生，先夯实当下，获灵石 +1200 与神识 +120。',
        axis: 'anchor',
        flag: 'sage_honglian_grip',
        reward: { stones: 1200, spirit: 120 },
        aftermath: [
          { text: '你伸手按住赤叶船没让它顺水漂走，船叶化作一缕暖流沉入气海。', pause: 300 },
          { speaker: '红莲魔尊', portrait: 'guardian:hong_lian', side: 'left', mood: 'still', text: '比我年轻时清醒。不沉迷重来的人，反倒最不容易输。' },
        ],
      },
    ],
  },

  {
    id: 'sage_wuyong',
    title: '风过南岭',
    sageName: '武庸',
    sageTitle: '风道星影',
    portrait: 'guardian:wu_yong',
    mood: 'blade',
    teaser: '开山立宗后，南疆第一霸主残影站在山门沙盘前，给你上一堂不讲情面的掌门课。',
    unlockHint: '踏入化神并立下山门名号',
    isUnlocked: (s) => s.realmIndex >= 6 && !!s.sect.name,
    seenFlag: 'sage_wuyong_seen',
    beats: [
      { text: '重山祖庭议事厅里起了阵青风，吹翻了桌上厚厚一摞弟子名册。清瘦文雅的绿袍虚影负手站在沙盘前。', pause: 320 },
      { speaker: '武庸', portrait: 'guardian:wu_yong', side: 'left', mood: 'still', text: '山门立起来了。灵脉占了几条，手底下能打的弟子又有几个？' },
      { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '南疆武家家主？我这小门小户，也劳你大驾来指点？' },
      { speaker: '武庸', portrait: 'guardian:wu_yong', side: 'left', mood: 'smile', text: '当年武家被方源连坑带抢，差点一夜间跌出超级势力，我就是从这种烂摊子里一点点把牌打回来的。' },
      { speaker: '武庸', portrait: 'guardian:wu_yong', side: 'left', mood: 'still', text: '听句实话：当掌门，最忌讳两种蠢病。一种是真拿仁义当饭吃，被人卖了还替人数钱；另一种是学魔头拿自家弟子当耗材，真遇大敌时背后没人肯递刀。' },
      { speaker: '武庸', portrait: 'guardian:wu_yong', side: 'left', mood: 'lamp', text: '我留一道风道军略给你。往后宗门向外拓脉，你打算先立严法赏罚，还是先把外宗的墙角撬松？' },
    ],
    choices: [
      {
        id: 'strict_law',
        label: '先立宗规、厚赏死战者',
        hint: '把宗门拧成一块铁板，获悟道点 +3 与神识 +220。',
        axis: 'anchor',
        flag: 'sage_wuyong_law',
        reward: { talentPoints: 3, spirit: 220 },
        aftermath: [
          { text: '青风掠过议事厅，在山门石碑上刻下三道整齐风痕。', pause: 300 },
          { speaker: '武庸', portrait: 'guardian:wu_yong', side: 'left', mood: 'smile', text: '赏罚分明，比喊一万句忠义管用。好好带这帮人。' },
        ],
      },
      {
        id: 'subvert_rivals',
        label: '分化外宗、重金买线人',
        hint: '以势压人、以利拆盟，获灵石 +2600 与悟道点 +2。',
        axis: 'refine',
        flag: 'sage_wuyong_subvert',
        reward: { stones: 2600, talentPoints: 2 },
        aftermath: [
          { text: '沙盘上三座邻宗山头同时刮过一阵冷风，旗影摇晃不定。', pause: 300 },
          { speaker: '武庸', portrait: 'guardian:wu_yong', side: 'left', mood: 'still', text: '好手段。利益给到位，连死敌的副将都能替你开城门。' },
        ],
      },
    ],
  },

  {
    id: 'sage_xingsu',
    title: '半局残棋',
    sageName: '星宿仙尊',
    sageTitle: '星道星影',
    portrait: 'guardian:xing_su',
    mood: 'mist',
    teaser: '合体天幕前，白衣星影摆开一万年前没下完的三手残棋，谈她与方源的最后一局。',
    unlockHint: '踏入合体期，或已领悟至少一道天道法则',
    isUnlocked: (s) => s.realmIndex >= 9 || s.learnedLaws.length >= 1,
    seenFlag: 'sage_xingsu_seen',
    beats: [
      { text: '法则星盘中央浮起一方星光棋枰，上面只剩黑白七颗子。执白子的女仙虚影指尖落定，没抬头看你。', pause: 340 },
      { speaker: '星宿仙尊', portrait: 'guardian:xing_su', side: 'left', mood: 'still', text: '你能把法则从碎天缝里抠出来，倒比底下那群只知道缝旧网的后辈聪明些。' },
      { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '他们造二代宿命，不是在替你完成遗愿吗？' },
      { speaker: '星宿仙尊', portrait: 'guardian:xing_su', side: 'left', mood: 'lowered', text: '宿命是天地长出来的，不是拿算盘敲出来的。一万年前我算了三百万年，照样没算死古月方源那一步掀桌。' },
      { speaker: '星宿仙尊', portrait: 'guardian:xing_su', side: 'left', mood: 'still', text: '那盘棋输了就是输了。现在这半局残棋留给你——黑子要烧穿棋盘，白子要锁死边角，你落哪一处？' },
    ],
    choices: [
      {
        id: 'third_point',
        label: '落在棋盘外的星隙',
        hint: '跳出旧天庭与魔道双轨，获悟道点 +3 与神识 +400。',
        axis: 'break',
        flag: 'sage_xingsu_third',
        reward: { talentPoints: 3, spirit: 400 },
        aftermath: [
          { text: '星光落进棋盘外的空白处，原本绞死的黑白七子竟同时活出一线气眼。', pause: 320 },
          { speaker: '星宿仙尊', portrait: 'guardian:xing_su', side: 'left', mood: 'smile', text: '好眼力。到了胎膜尽头，记得替我问那姓古月的一句——外面风大不大。' },
        ],
      },
      {
        id: 'steady_center',
        label: '稳稳镇在天元正中',
        hint: '以堂皇大势压住裂隙，获灵石 +5200 与悟道点 +2。',
        axis: 'anchor',
        flag: 'sage_xingsu_center',
        reward: { stones: 5200, talentPoints: 2 },
        aftermath: [
          { text: '白子镇落天元，周围躁动的天律碎片瞬间沉静下来。', pause: 320 },
          { speaker: '星宿仙尊', portrait: 'guardian:xing_su', side: 'left', mood: 'still', text: '扛得住这颗子的分量，才有资格谈新规矩。去吧。' },
        ],
      },
    ],
  },
];

export const SAGE_ECHO_MAP = Object.fromEntries(
  SAGE_ECHOES.map((echo) => [echo.id, echo]),
) as Record<SageEchoId, SageEchoConfig>;
