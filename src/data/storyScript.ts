import type { HeartChoice, StoryChapterId } from './mainQuest';
import type { TiandaoExpression, TiandaoMood, TiandaoPortrait } from '../engine/chronicle/tiandaoSchema';
import type { DuelArenaMechanic } from '../engine/combat/duelArena';

export type GuardianPortraitId =
  | 'guardian:dongfang_changfan'
  | 'guardian:feng_jiuge'
  | 'guardian:long_gong'
  | 'guardian:wu_yong'
  | 'guardian:hong_lian'
  | 'guardian:xing_su';

export type StoryPortrait = TiandaoPortrait | GuardianPortraitId;
export type StoryPathAxis = 'refine' | 'anchor' | 'break';
export type StoryActKind = 'intro' | 'climax' | 'epilogue';

export interface StoryBeat {
  text: string;
  speaker?: string;
  portrait?: StoryPortrait;
  side?: 'left' | 'right' | 'center';
  mood?: TiandaoExpression;
  pause?: number;
}

export interface StoryChoiceMeta {
  /** 按钮上简短动作名，避免抽象口号 */
  label: string;
  /** 一句话交代当下利弊，不做道德评判 */
  hint: string;
  /** 写入因果账本的具体标记 */
  flag: string;
  /** 记入《长生录》与道心摘要的一句实录 */
  consequence: string;
  /** 对道心三轴的真实偏移 */
  axis: StoryPathAxis;
}

export interface ConditionalInsert {
  /** 需要同时满足的全部标记（含主线抉择标记与先贤支线标记） */
  allFlags?: readonly string[];
  /** 满足任意一条即可 */
  anyFlags?: readonly string[];
  /** 只有主导道心匹配时插入 */
  dominantAxis?: StoryPathAxis;
  /** 插入在对白中的哪个位置 */
  position: 'opening' | 'middle' | 'closing';
  beats: readonly StoryBeat[];
}

export interface StoryDuelBrief {
  mechanic: DuelArenaMechanic;
  mechanicTitle: string;
  mechanicHint: string;
  /** 根据前置抉择动态改写开场或觉醒台词 */
  variants?: readonly {
    flag: string;
    openingLine?: string;
    awakeningLine?: string;
    extraTag?: string;
  }[];
}

export interface ChapterStoryScript {
  id: StoryChapterId;
  /** 《碎天残纪》短寓言，两三句白话，对应本卷核心矛盾 */
  fableTitle: string;
  fable: string;
  /** 与核心玩法系统的显式钩子说明 */
  systemHook: string;
  /** 抉择前后的叙事元数据 */
  choices: Record<HeartChoice, StoryChoiceMeta>;
  /** 特殊机制宿敌战设定 */
  duel: StoryDuelBrief;
  acts: {
    intro: {
      title: string;
      mood: TiandaoMood;
      beats: readonly StoryBeat[];
      inserts?: readonly ConditionalInsert[];
    };
    climax: {
      title: string;
      mood: TiandaoMood;
      beats: readonly StoryBeat[];
      inserts?: readonly ConditionalInsert[];
    };
    epilogue: {
      title: string;
      mood: TiandaoMood;
      /** 依本卷抉择分叉的战后余波 */
      byChoice: Record<HeartChoice, readonly StoryBeat[]>;
      inserts?: readonly ConditionalInsert[];
    };
  };
}

export const MAIN_STORY_SCRIPTS: Record<StoryChapterId, ChapterStoryScript> = {
  awakening: {
    id: 'awakening',
    fableTitle: '碎天残纪 · 空笼',
    fable: '一万年前天上的锁崩了，笼门敞开那天，笼里关得最久的鸟，头一件事是啄死飞得最高的那只。',
    systemHook: '经脉吐纳、冲穴与锁妖塔前两层，决定你如何在执律司眼皮底下活过第一夜。',
    choices: {
      resolve: {
        label: '灭口夺令',
        hint: '做掉巡察暗桩，拿走查封器魄与灵石，但执律司会记上死账。',
        flag: 'ch1_silenced',
        consequence: '寒山雪夜杀了执律司暗桩，摸走查封器魄，也在官府档册里留了无头血案。',
        axis: 'refine',
      },
      mercy: {
        label: '扣账换条',
        hint: '拿他私吞灵石的账册逼签路引，落得凝露，留一个贪生怕死的灰色线人。',
        flag: 'ch1_leveraged',
        consequence: '抓着沈律私克公账的把柄换了路引，此人记恨在心，却也被拴上了绳。',
        axis: 'anchor',
      },
    },
    duel: {
      mechanic: 'five_nodes',
      mechanicTitle: '封命五桩',
      mechanicHint: '执律司按旧历残律布下五方封桩，站进亮起的灵眼借地气破封，输出提升 55%。',
      variants: [
        {
          flag: 'ch1_silenced',
          openingLine: '我的人死了两个，衣领里还沾着寒山松灰。今天你别想走着下塔。',
          awakeningLine: '敢动执律司暗桩，封命桩全开——把你钉死在这儿！',
          extraTag: '死账追凶',
        },
        {
          flag: 'ch1_leveraged',
          openingLine: '路引给了你，可账册还在你袖子里。不把你打趴下，我今晚睡不着。',
          awakeningLine: '留着你这颗暗雷太碍事，今天连人带账一并清了！',
          extraTag: '灭账反扑',
        },
      ],
    },
    acts: {
      intro: {
        title: '无字册与封条',
        mood: 'snow',
        beats: [
          { text: '寒山破观漏风，炭盆里只剩两点暗红。老陈拿铁钳拨着灰，眼皮没抬。', pause: 320 },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'still', text: '山下贴新告示了。执律司清查旧历遗物，搜着半张无字册，连人带院子一起烧。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'lowered', text: '他们怎么知道我怀里这本《长生录》？' },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lamp', text: '一万年前天裂那场大乱子，姓古月的把宿命砸碎了，顺手把五域烧成了现在的残九州。' },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'still', text: '新天庭最怕再冒出第二个翻桌子的。凡是能保真灵、动光阴的东西，见一件抄一件。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '那你把我留在这破观里，图什么？' },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'smile', text: '图个清静。等你冲开穴位、进锁妖塔活过两层，再跟我谈条件。现在你连门外的冷风都扛不住。' },
        ],
      },
      climax: {
        title: '塔前盘查',
        mood: 'rain',
        beats: [
          { text: '刚迈出锁妖塔二层，石阶下横着两杆黑漆封旗。执律司巡察使沈律抖了抖雨衣。', pause: 340 },
          { speaker: '沈律', portrait: 'ferryman-guest', side: 'left', mood: 'still', text: '炼气期就能从塔底摸上来，气息还不散。把怀里的册子拿出来，登记造册。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '塔门口没写散修不能进。' },
          { speaker: '沈律', portrait: 'ferryman-guest', side: 'left', mood: 'lowered', text: '锁妖塔不是给散修刷名声的，是镇万年碎天魔气的封桩。你刚才破关那一下，塔底石碑跳了半寸。' },
          { text: '他身后两名随从按住了腰刀。其中一个袖口露出一角蓝皮公账，边角抹过朱砂改痕。', pause: 420 },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'lowered', text: '上个月山脚收的六百灵石修塔钱，账上只记了二百。沈大人查我之前，要不要先查查自家袖口？' },
          { speaker: '沈律', portrait: 'ferryman-guest', side: 'left', mood: 'sword', text: '眼倒尖。暗桩就在林子外头，你要是硬抢，今天走不出这片山坳；要是识趣，咱们另算账。' },
          { text: '雨越下越大。林外确实有火把晃动，但离这儿还有一炷香的脚程。', pause: 360 },
        ],
      },
      epilogue: {
        title: '第一笔账',
        mood: 'lantern',
        byChoice: {
          resolve: [
            { text: '沈律捂着断肋退进雨幕，黑漆封旗被剑气劈成两截。地上留着一块浸血的执律铜牌。', pause: 340 },
            { speaker: '沈律', portrait: 'ferryman-guest', side: 'left', mood: 'lowered', text: '好手段。我记下你这口剑路了。寒山藏不住活人，上头查下来，谁都保不了你。' },
            { text: '你把暗桩包袱里的器魄和灵石收进袖中，连夜回了寒山。老陈扫了一眼你靴底的血泥。', pause: 300 },
            { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'still', text: '下手挺利索。当年那位在青茅山头一回杀人，靴子也是这么脏。' },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '放他回去，明天死的就换我。' },
            { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lamp', text: '账记在《长生录》第一页了。记住，这本册子不判对错，只记你以后得还什么。' },
          ],
          mercy: [
            { text: '沈律被震飞三丈，袖口里那本蓝皮公账掉进泥水。你用剑尖挑起来，没递还给他。', pause: 320 },
            { speaker: '沈律', portrait: 'ferryman-guest', side: 'left', mood: 'lowered', text: '……路引给你。这本册子只要不落到中州大司律手里，青州这片的盘查我替你挡着。' },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '你挡不住的时候，提前放个信。' },
            { speaker: '沈律', portrait: 'ferryman-guest', side: 'left', mood: 'still', text: '别把我想得太老实。哪天你修为落了，我头一个拿你去顶功。' },
            { text: '回到寒山时天快亮了。老陈瞧见你手里那张盖着官印的通行条，嗤笑了一声。', pause: 280 },
            { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'smile', text: '没杀他，倒套了条狗绳。绳子两头都勒肉，往后看谁先松手吧。' },
          ],
        },
      },
    },
  },

  foundation_sword: {
    id: 'foundation_sword',
    fableTitle: '碎天残纪 · 渗血井',
    fable: '山坳里挖出一口古井，前半截出甜水，后半截渗血。想喝水的村子，得先商量把血往谁家地里引。',
    systemHook: '五方洞府布阵、灵田种草与藏剑检视，挖出一万年前残破仙窍的地下灵脉。',
    choices: {
      resolve: {
        label: '反吞夺窍阵',
        hint: '照单吃下赤鸦的抽灵阵法，拿到成捆灵草与灵石，代价是山下药村水井断流。',
        flag: 'ch2_drained',
        consequence: '借魔阵抽干残窍余脉反哺自家洞府，山下药村三年枯井，村里少年阿石含恨离乡。',
        axis: 'refine',
      },
      mercy: {
        label: '砸阵保灵泉',
        hint: '毁掉赤鸦的抽灵血桩保住下游水源，收获器魄，药村少年阿石记下了这一剑。',
        flag: 'ch2_saved',
        consequence: '劈断血桩保住药村水脉，洞府少收一截横财，但阿石在废井边磕了三个响头。',
        axis: 'anchor',
      },
    },
    duel: {
      mechanic: 'sword_graves',
      mechanicTitle: '断剑压阵',
      mechanicHint: '赤鸦在洞府外埋了古剑冢残桩抽吸灵气，踩碎亮起的残剑可夺回锋芒并重创其定力。',
      variants: [
        {
          flag: 'ch2_drained',
          openingLine: '哈！你倒比我还懂炼天古祖的规矩——刚抢了我的阵眼，就不认账了？',
          awakeningLine: '连村子的井水都敢抽，还装什么清高！把残窍吐出来！',
          extraTag: '同路争食',
        },
        {
          flag: 'ch2_saved',
          openingLine: '为了山脚几十户泥腿子，毁了我半个月布的血桩？真是个蠢货。',
          awakeningLine: '泥腿子死绝了还能再生，残窍毁了就没了！给我死！',
          extraTag: '魔道夺泉',
        },
      ],
    },
    acts: {
      intro: {
        title: '地底残窍',
        mood: 'blade',
        beats: [
          { text: '刚把洞府的灵泉眼凿深三尺，铁镐撞上一块非石非玉的灰壳，灵气瞬间倒灌出半亩雾。', pause: 320 },
          { speaker: '阿石', portrait: 'asheng', side: 'left', mood: 'still', text: '仙师，这水怎么发青？我们村下游的药田，今早全冒了芽。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '这不是山泉，是旧历崩塌时砸进土里的一块仙窍碎片。' },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lowered', text: '一万年前成仙的人把洞天装在肚子里，死后碎了一地。你脚下这块，够抵半条小型灵脉。' },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'still', text: '消息压不住。先摆出五行相生阵把气锁住，顺便去藏剑阁和锁妖塔磨磨剑，很快就有苍蝇闻着味来。' },
          { speaker: '阿石', portrait: 'asheng', side: 'left', mood: 'lowered', text: '仙师，要是有人来抢泉眼，我们村是不是就没水喝了？' },
          { text: '你没立刻回他。地底灰壳缝里，隐约透出一缕暗红煞气。', pause: 360 },
        ],
      },
      climax: {
        title: '血桩围泉',
        mood: 'incense',
        beats: [
          { text: '半月后的深夜，洞府外钉进七根暗红骨桩。炼天教的赤鸦蹲在石墙上，手里转着一枚吸灵钵。', pause: 340 },
          { speaker: '赤鸦', portrait: 'liu-tingchao', side: 'left', mood: 'smile', text: '筑基就能把残窍盘活，手艺不赖。我这七根血桩一扎，十天就能把整条地下支脉抽进你阵盘。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '下游药村吃的就是这条支脉。抽干了，下面六十户全得断粮。' },
          { speaker: '赤鸦', portrait: 'liu-tingchao', side: 'left', mood: 'still', text: '一万年前炼天古祖早就把账算清了：凡人命薄，留着也是给新天庭交税。与其便宜官府，不如拿来养你的洞府。' },
          { speaker: '赤鸦', portrait: 'liu-tingchao', side: 'left', mood: 'sword', text: '跟我合伙，阵眼归你七成；你要是非当好人，那我就连你带村子一块炼了。' },
          { text: '墙外黑暗里，阿石提着柴刀缩在田埂边，死死盯着那七根冒黑烟的骨桩。', pause: 400 },
        ],
        inserts: [
          {
            allFlags: ['ch1_silenced'],
            position: 'middle',
            beats: [
              { speaker: '赤鸦', portrait: 'liu-tingchao', side: 'left', mood: 'smile', text: '听说你在锁妖塔外做了执律司的人？别装了，咱们本就是一路货色。' },
            ],
          },
          {
            allFlags: ['ch1_leveraged'],
            position: 'middle',
            beats: [
              { speaker: '赤鸦', portrait: 'liu-tingchao', side: 'left', mood: 'lowered', text: '听闻你还跟执律司做交易换路引？那群穿黑袍的最爱过河拆桥，不如跟我们实在。' },
            ],
          },
        ],
      },
      epilogue: {
        title: '枯井与青芽',
        mood: 'mist',
        byChoice: {
          resolve: [
            { text: '赤鸦吐血遁走，临走前狂笑着喊你早晚比他更像炼天教的人。你顺手改了阵纹，把七根血桩反接进洞府。', pause: 340 },
            { text: '天亮时，药田灵草长得发亮。山下溪沟却干得露出了白泥。', pause: 340 },
            { speaker: '阿石', portrait: 'asheng', side: 'left', mood: 'lowered', text: '井全干了。我爹说，不是魔头干的，是山上的仙师把水截走了。' },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '灵气归我，赤鸦也没能杀进村。拿着这十块碎灵石，带家人往南迁。' },
            { speaker: '阿石', portrait: 'asheng', side: 'left', mood: 'sword', text: '我不要你的石子。我记住你的脸了——有朝一日我也能握剑，咱们再算这口井的账。' },
            { text: '少年转身进了雾里。洞府聚灵阵运转得比昨天快了两成。', pause: 320 },
          ],
          mercy: [
            { text: '最后一根血桩被剑气劈断，赤鸦断了半截袖袍，骂着疯子逃进山林。', pause: 320 },
            { text: '截断魔阵损耗了不少本该归你的地气，但下游干涸的溪沟很快重新冒出清泉。', pause: 320 },
            { speaker: '阿石', portrait: 'asheng', side: 'left', mood: 'lamp', text: '仙师，水回来了！全村凑了三斤新茶让我送上来。' },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '茶留着卖钱。这片山头以后还会有魔修摸来，真想活命，别光指望别人替你挡刀。' },
            { speaker: '阿石', portrait: 'asheng', side: 'left', mood: 'still', text: '我明白。等我攒够盘缠测出灵根，我就上寒山拜你为师。你可别嫌我笨。' },
            { text: '你接过他递来的半块粗石，在洞府阵盘边添了一笔记录。', pause: 300 },
          ],
        },
      },
    },
  },

  golden_truth: {
    id: 'golden_truth',
    fableTitle: '碎天残纪 · 毒薪',
    fable: '湿柴点不着，浇一勺毒油就旺得呛人。把灶边人熏死之前，屋里确实比别人家暖和。',
    systemHook: '控火丹房炼丹、两味试药悟古方、换运新功法与锁妖塔二十层，触碰万年丹毒生态。',
    choices: {
      resolve: {
        label: '拿黑账勒索名门',
        hint: '用名门私卖废丹的底账逼陆青瓷割肉赔器魄与灵石，利益吃满，名门结下死仇。',
        flag: 'ch3_blackmailed',
        consequence: '拿着黑账逼玄剑阁长老陆青瓷私下吐血封口，赚得盆满钵满，却留了条冷毒蛇。',
        axis: 'refine',
      },
      mercy: {
        label: '当众掀桌贴古方',
        hint: '把改好的化毒古方贴满仙坊告示板，砸掉名门净丹垄断，赢得散修与黑市人情。',
        flag: 'ch3_opened_recipe',
        consequence: '在仙坊大门口贴出化毒古方，断了名门十年暴利，也攒下一帮肯替你通风报信的散修。',
        axis: 'anchor',
      },
    },
    duel: {
      mechanic: 'venom_pools',
      mechanicTitle: '伪善毒潮',
      mechanicHint: '陆青瓷以名门净域掩盖暗毒，踩踏场中青莲可清毒回血，也可凭高丹毒煞气以毒攻毒。',
      variants: [
        {
          flag: 'ch3_blackmailed',
          openingLine: '拿着几张黑市伪造的烂账，就敢敲诈八大名门？今天先把你炼成丹渣！',
          awakeningLine: '只要你闭嘴，这笔账就永远见不了光！',
          extraTag: '封口灭证',
        },
        {
          flag: 'ch3_opened_recipe',
          openingLine: '一张方子贴出去，仙坊净丹价钱跌了一半。你毁的不是我，是整个正道的体面！',
          awakeningLine: '敢动名门饭碗的散修，三百年来没一个活过金丹！',
          extraTag: '断财死仇',
        },
      ],
    },
    acts: {
      intro: {
        title: '药渣里的劫煞',
        mood: 'incense',
        beats: [
          { text: '控火丹房里焦味刺鼻。你刚开第一炉，药底就浮起一层紫黑浮沫。黑市丹师焦三凑过来舔了一指头。', pause: 320 },
          { speaker: '焦三', portrait: 'lu-qinghe', side: 'left', mood: 'smile', text: '呸，正宗的碎天浊煞。现在漫山遍野的灵草都带毒，八大名门管这叫“丹毒”，卖一瓶清毒散收你三十灵石。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '他们自己的丹就没毒？' },
          { speaker: '焦三', portrait: 'lu-qinghe', side: 'left', mood: 'lowered', text: '屁。他们只是把毒压在丹壳里，卖给底下散修吃。真懂行的都知道，这毒逼不干净，干脆当火油烧，反而能把剑气催猛三分。' },
          { speaker: '焦三', portrait: 'lu-qinghe', side: 'left', mood: 'still', text: '你拿两味灵草自己试药，悟出一张化毒古方，再换部顺手功法。等玄铁重甲域二十层打透了，我给你看份好玩意。' },
          { text: '老丹师袖口黑得发亮，指节全是火泡，笑起来倒比名门长老爽快得多。', pause: 320 },
        ],
      },
      climax: {
        title: '查验丹毒',
        mood: 'lantern',
        beats: [
          { text: '仙坊街口被玄剑阁弟子围了个水泄不通。长老陆青瓷端着玉盘走来，袖口熏着沉香。', pause: 320 },
          { speaker: '陆青瓷', portrait: 'yunxiu', side: 'left', mood: 'still', text: '有人举报寒山私炼邪丹，还藏着来历不明的古方。依八门公约，丹方、丹炉，连同你身上古宝，一律收缴查验。' },
          { speaker: '焦三', portrait: 'lu-qinghe', side: 'left', mood: 'lowered', text: '放你的屁！上个月玄剑阁偷偷往鬼市倒卖三百瓶废丹，签字画押的底账就在老子手里！' },
          { speaker: '陆青瓷', portrait: 'yunxiu', side: 'left', mood: 'sword', text: '市井疯子满口胡言。道友，你是聪明人——交出古方，我可以保你进名门挂个客卿；不然今天就按勾结炼天教办。' },
          { text: '焦三悄悄把一叠油纸底账塞进你掌心，低声道：要敲她一笔狠的，还是直接贴大门外头掀桌子，你自己拿主意。', pause: 420 },
        ],
        inserts: [
          {
            allFlags: ['ch1_leveraged'],
            position: 'opening',
            beats: [
              { text: '天没亮时，沈律托酒铺伙计递来半张字条：「玄剑阁今日借名清查，实为抢方，执律司不拦。」', pause: 320 },
            ],
          },
        ],
      },
      epilogue: {
        title: '名门的体面',
        mood: 'blade',
        byChoice: {
          resolve: [
            { text: '陆青瓷嘴角溢血，死死攥着你递回去的半截底账副本，手指发白。', pause: 300 },
            { speaker: '陆青瓷', portrait: 'yunxiu', side: 'left', mood: 'lowered', text: '东西按你说的数送去寒山。但你记住，正道记仇，比魔道更有耐心。' },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '只要灵石和器魄按期到账，其余废话留到下次见面再说。' },
            { speaker: '焦三', portrait: 'lu-qinghe', side: 'left', mood: 'still', text: '啧，真够黑的。我原以为你会把方子贴出去出口恶气，结果你比名门还懂怎么吃干抹净。' },
            { speaker: '焦三', portrait: 'lu-qinghe', side: 'left', mood: 'smile', text: '行吧，至少没白挨打。往后黑市缺什么稀罕药材，照旧来找我。' },
          ],
          mercy: [
            { text: '陆青瓷退走不过半个时辰，那张化毒古方就被浆糊糊在了仙坊最显眼的石碑上。', pause: 320 },
            { text: '围观的散修里三层外三层，抄方子的笔沙沙响成一片。名门丹铺掌柜脸绿得像苦胆。', pause: 320 },
            { speaker: '焦三', portrait: 'lu-qinghe', side: 'left', mood: 'smile', text: '痛快！这回玄剑阁一年得少赚两万灵石，肯定恨不得生吞了你。' },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '方子捂在我手里迟早招贼，不如撒出去，让天下散修替我分担这份眼红。' },
            { speaker: '焦三', portrait: 'lu-qinghe', side: 'left', mood: 'lamp', text: '鬼机灵。放心，这帮穷修士嘴上不说，往后谁想阴你，黑市里总有人先递消息。' },
          ],
        },
      },
    },
  },

  wandering_soul: {
    id: 'wandering_soul',
    fableTitle: '碎天残纪 · 焦页',
    fable: '账本被大火烧焦了一角，掌柜把焦页撕下来重抄。抄完才发现，新纸上沾的全是上一页的灰。',
    systemHook: '元婴分身游历、处理信札、大周天行气与首次轮回抉择，揭开新天庭「续命大阵」的真相。',
    choices: {
      resolve: {
        label: '断尾杀出死局',
        hint: '舍弃外围接应的暗桩直取缺口，收缴天罗司的双极星核，全凭自己搏命。',
        flag: 'ch4_cold_breakout',
        consequence: '在断潮渡口弃子断尾硬杀出包围圈，保住性命与星核，接应线人折在了江雾里。',
        axis: 'refine',
      },
      mercy: {
        label: '折返捞出信使',
        hint: '顶着封锁折身把送情报的游历线人拖上岸，得奇珍墨砚，结下一份过命交情。',
        flag: 'ch4_saved_courier',
        consequence: '断潮渡口冒死回头捞出信使，丢了先机，却拿到新天庭收脉密图的完整抄件。',
        axis: 'anchor',
      },
    },
    duel: {
      mechanic: 'five_nodes',
      mechanicTitle: '断潮锁界',
      mechanicHint: '渡魂使以漩涡分身封死渡口，抢占亮起的五方气眼稳住身形再反打，切忌贪刀被拉入中心。',
      variants: [
        {
          flag: 'ch4_cold_breakout',
          openingLine: '连替你送命的线人都说扔就扔。难怪上头说，你身上有股一万年前的老魔味。',
          awakeningLine: '今天不用别人动手，这江潮就够把你埋在渡口！',
          extraTag: '天罗围杀',
        },
        {
          flag: 'ch4_saved_courier',
          openingLine: '都快冲出江雾了，还回头捞一个炼气期的小探子？软肋露得这么干脆，可别怪我。',
          awakeningLine: '连同那小探子的命，一块沉进断潮河吧！',
          extraTag: '护人血战',
        },
      ],
    },
    acts: {
      intro: {
        title: '血字游历信',
        mood: 'mist',
        beats: [
          { text: '你派出去游历的分身半夜碎了一缕神识，只带回半截湿透的油纸信。', pause: 320 },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lowered', text: '看这朱砂印。不是普通税单，是中州续命司的“收脉令”。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '续命司？他们收九州灵脉做什么？' },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'still', text: '一万年前宿命碎了，新天庭憋了十个千年，想拿九州大脉和修士真灵当薪火，重炼一只二代宿命。' },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lamp', text: '等那东西真成了，天下谁能破境、谁该什么时候死，全归他们写。你怀里那卷《长生录》，头一个就得被抹平。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'lowered', text: '所以我的分身撞破了这事。' },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'still', text: '把大周天行气理顺，盯紧外头的信札。实在扛不住，轮回台已经亮了——兵解重活一世，也比被人抽干真灵强。' },
        ],
      },
      climax: {
        title: '断潮死局',
        mood: 'rain',
        beats: [
          { text: '断潮渡口三面起雾。五艘黑篷官船堵死水路，船头提灯的瘦老头正是续命司暗探渡魂使。', pause: 340 },
          { speaker: '渡魂使', portrait: 'lantern-keeper', side: 'left', mood: 'still', text: '道友，分身跑得倒快，可惜你本体还是踩进了网里。交出密信和那卷无字书，留你一个全尸。' },
          { text: '堤岸苇丛里传来闷响——替你递信的散修探子腿上中了毒箭，正死命把半张收脉图往水里塞。', pause: 360 },
          { speaker: '渡魂使', portrait: 'lantern-keeper', side: 'left', mood: 'smile', text: '给你十息。弃掉岸边那条杂鱼，东南水门还留着半道缝；回头去救，江底就是你们俩的坟。' },
        ],
        inserts: [
          {
            allFlags: ['ch1_silenced'],
            position: 'middle',
            beats: [
              { speaker: '渡魂使', portrait: 'lantern-keeper', side: 'left', mood: 'lowered', text: '对了，沈律托我带句话——寒山雪夜那两条人命，今天正好一并结了。' },
            ],
          },
          {
            allFlags: ['ch3_opened_recipe'],
            position: 'middle',
            beats: [
              { text: '对岸芦苇忽地炸起两枚烟火——是黑市散修放的示警信号，乱了官船半拍阵脚！', pause: 340 },
            ],
          },
          {
            allFlags: ['ch3_blackmailed'],
            position: 'middle',
            beats: [
              { speaker: '渡魂使', portrait: 'lantern-keeper', side: 'left', mood: 'still', text: '玄剑阁陆长老还特意出钱加了赏。你这人缘，混得真够惨的。' },
            ],
          },
        ],
      },
      epilogue: {
        title: '江雾未散',
        mood: 'snow',
        byChoice: {
          resolve: [
            { text: '渡魂使的灯笼碎成几瓣，沉进黑水。你从东南缺口杀出重围，肩头挨了一记透骨寒掌。', pause: 320 },
            { text: '回头看时，苇丛已经烧成一片火光，岸边再没动静。', pause: 340 },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'lowered', text: '活下来才能掀桌子。死了，连名字都没人记。' },
            { text: '怀里的《长生录》微微发烫，空白页上自己浮出一行小字，记下了断潮渡的夜雨。', pause: 320 },
            { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'still', text: '能保住命就行。接下来九州要乱了，散修单打独斗撑不过化神，早点想好往哪儿扎根。' },
          ],
          mercy: [
            { text: '你硬吃渡魂使两道漩涡掌印，把腿伤的散修探子甩上竹筏，反手一剑斩断官船缆绳。', pause: 320 },
            { text: '靠岸时你半边衣衫全是血，那探子哆嗦着把完整的收脉密图按进你手里。', pause: 320 },
            { speaker: '散修探子', portrait: 'asheng', side: 'left', mood: 'lamp', text: '仙师……青州、荆州、中州六条大脉的动工日子全在上头。我这条命以后算你的。' },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '命留着自己过日子。把消息传给还没投降的小门派，新天庭想收脉，没那么顺手。' },
            { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'smile', text: '亏了一身伤，换来一张全图。这买卖划算不划算，得看你立宗之后怎么下棋。' },
          ],
        },
      },
    },
  },

  sect_banner: {
    id: 'sect_banner',
    fableTitle: '碎天残纪 · 界碑',
    fable: '两座山头争一条河，立碑那天各埋了十具尸骨。河水不管碑上刻谁的名号，照样往低处流。',
    systemHook: '化神开山立宗、招徒授业、灵脉 RTS 争霸、引雷淬铭与任命亲传大弟子。',
    choices: {
      resolve: {
        label: '弃外脉诱敌斩首',
        hint: '拿边角灵脉做饵放敌军深入，亲率主力直端镇脉营盘，拿强力星核，外围伤亡极重。',
        flag: 'ch5_bait_vein',
        consequence: '弃外脉诱敌斩首，一口吞下新天庭主矿，山门声威大震，门下却从此噤若寒蝉。',
        axis: 'refine',
      },
      mercy: {
        label: '死守山门护散众',
        hint: '硬扛三路围攻保住外围灵脉与投奔散修，获灵脉奇珍，立下真能托付后背的山门规矩。',
        flag: 'ch5_held_line',
        consequence: '顶着兵力劣势死守外脉，没趁火吞并邻宗，倒让九州散修头一回认了你的山门。',
        axis: 'anchor',
      },
    },
    duel: {
      mechanic: 'lightning_rods',
      mechanicTitle: '借雷破甲',
      mechanicHint: '岳山君披着镇脉重甲，走位将落雷引向场中两根引雷石柱，可反震麻痹并暴削其定力。',
      variants: [
        {
          flag: 'ch5_bait_vein',
          openingLine: '拿自家外围弟子当诱饵钓我进圈套？好狠的掌门，我倒要试试你这身骨头有多硬！',
          awakeningLine: '镇脉大阵全开——看你今天拿谁来填命！',
          extraTag: '诱敌斩首',
        },
        {
          flag: 'ch5_held_line',
          openingLine: '一群乌合散修也敢替人立山门挡收脉令？碾碎你，青州就安静了！',
          awakeningLine: '山川都要归天庭管，你一杆破旗撑得住几天！',
          extraTag: '死守山门',
        },
      ],
    },
    acts: {
      intro: {
        title: '山门牌匾',
        mood: 'blade',
        beats: [
          { text: '新漆的山门牌匾刚挂上寒山崖口，山下已经有新天庭的收脉旗在烧林子。', pause: 320 },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '散修活不下去，小宗守不住脉。既然续命司要把地脉收干，我就先占一条。' },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'still', text: '立宗跟独行不一样。独行只需要顾着自己不死；立了旗，底下人会盯着你发号施令。' },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lowered', text: '去招弟子、夺首脉，再去铭纹殿引雷刻一道真铭。没硬家伙镇场，山门三天就得给人拆成柴火。' },
        ],
        inserts: [
          {
            allFlags: ['ch2_saved'],
            position: 'closing',
            beats: [
              { text: '石阶下跑上来一个背着铁剑的青年，袖口还绣着当年药村的青草纹。', pause: 320 },
              { speaker: '阿石', portrait: 'lu-qingsong', side: 'left', mood: 'smile', text: '师父，我测出木剑灵根了。当年说好攒够盘缠就上寒山，现在算数吧？' },
            ],
          },
          {
            allFlags: ['ch2_drained'],
            position: 'closing',
            beats: [
              { text: '山门外站着个瘦削剑客，没递拜帖，只把一袋干裂的枯草根扔在界碑前。', pause: 320 },
              { speaker: '阿石', portrait: 'lu-qingsong', side: 'left', mood: 'sword', text: '我是药村的阿石。村子散了，我投了别宗才活下来。如今你在九州开山——我等着看你还能抽干几条脉。' },
            ],
          },
        ],
      },
      climax: {
        title: '灵脉血战',
        mood: 'rain',
        beats: [
          { text: '镇脉将岳山君率三路兵马压境，把山门外围两条灵脉截成了孤岛。沙盘上红旗密密麻麻。', pause: 340 },
          { speaker: '岳山君', portrait: 'ferryman-guest', side: 'left', mood: 'sword', text: '限你半日拆旗缴脉。交出来，门下弟子编入天庭外堂；不交，今晚血洗重山！' },
          { text: '战堂执事把两条军报拍在案上：一条是外围求援，一条是敌军粮草大营空虚。', pause: 340 },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'lowered', text: '兵力不够两头顾。救外脉，就得硬接岳山君主力；卖掉外脉，我能直接把他的大营端了。' },
        ],
        inserts: [
          {
            allFlags: ['ch2_saved'],
            position: 'closing',
            beats: [
              { speaker: '阿石', portrait: 'lu-qingsong', side: 'left', mood: 'sword', text: '师父，外脉后头还躲着三百户逃难的凡人。您要怎么打我都听令，但我想问一句——咱这山门，跟他们到底有什么不一样？' },
            ],
          },
          {
            allFlags: ['ch3_blackmailed'],
            position: 'middle',
            beats: [
              { text: '侧翼突然燃起玄剑阁的青色信号——陆青瓷趁火打劫，断了你一条补给山道。', pause: 320 },
            ],
          },
        ],
      },
      epilogue: {
        title: '山川作证',
        mood: 'lantern',
        byChoice: {
          resolve: [
            { text: '岳山君的重甲在引雷柱下炸成碎铁。你端了他的主营，一战吃下三座富矿。', pause: 320 },
            { text: '庆功宴摆在正殿，酒满着，底下弟子却没人敢抬头看你。外脉阵亡名册折了厚厚一叠。', pause: 360 },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '赢了，宗门才活得下去。输了，整个山头都是名册。' },
            { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lowered', text: '话说得挑不出毛病。只是往后遇到真死局，别指望这帮孩子替你挡枪——他们已经学会照你的样子算账了。' },
          ],
          mercy: [
            { text: '岳山君吐血撤军。外脉保住了，你自家灵石库也差点见底，连护山大阵都裂了三道口子。', pause: 320 },
            { text: '天明时，没走的散修和外脉弟子自发扛着石料修补山阶，谁也没问工钱。', pause: 340 },
            { speaker: '阿石', portrait: 'lu-qingsong', side: 'left', mood: 'smile', text: '师父，这回虽然没发大财，但山门站稳了。以后真有强敌压上来，我们不跑。' },
            { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lamp', text: '吃闷亏换人心，听着像蠢买卖。可一万年前天庭倒台，就是从没人肯替它挨刀那天开始的。' },
          ],
        },
      },
    },
  },

  buried_stars: {
    id: 'buried_stars',
    fableTitle: '碎天残纪 · 星渣',
    fable: '天花板塌了，掉下来一堆亮晶晶的碎石头。捡石头的人都说那是老天爷赏的眼睛，其实只是房子漏了。',
    systemHook: '问道星盘点星、上古星宿与虚空星孔，查明「请星护道」背后万年先贤真意的来历。',
    choices: {
      resolve: {
        label: '抽干剑冢星眼',
        hint: '把剑冢地底残余星力全数炼入自家星盘，得星宿星核，剑冢星幕彻底黯淡。',
        flag: 'ch6_drained_stars',
        consequence: '抽干剑冢星眼壮大己身星盘，星光更盛，天幕裂隙却也宽了一指。',
        axis: 'refine',
      },
      mercy: {
        label: '石壁留图传后世',
        hint: '只取当世所需，将古星图拓刻剑冢崖壁供散修观摩，得古星图奇珍。',
        flag: 'ch6_shared_stars',
        consequence: '在剑冢石壁刻下残星图，留给后世一条不靠名门也能参星的路。',
        axis: 'anchor',
      },
    },
    duel: {
      mechanic: 'star_eyes',
      mechanicTitle: '破星寻眼',
      mechanicHint: '白司星布下周天星束，踩破场中周期亮起的星眼可截断星轨并重创其算计。',
      variants: [
        {
          flag: 'ch6_drained_stars',
          openingLine: '你知不知道，每多抽走一缕旧代星影，天裂就多漏进一分外界浊气？你简直疯了！',
          awakeningLine: '为了封住这道口子，今天必须把你留在剑冢底下！',
          extraTag: '星渊争夺',
        },
        {
          flag: 'ch6_shared_stars',
          openingLine: '把旧代尊者的星图公之于众？你是想让九州再炸出十个无法无天的魔头吗！',
          awakeningLine: '你们散修永远不懂秩序有多贵——接星束！',
          extraTag: '秩序之争',
        },
      ],
    },
    acts: {
      intro: {
        title: '请星的真相',
        mood: 'mist',
        beats: [
          { text: '古剑冢深处插着数千柄无名断剑，剑脊上浮着一层淡青星霜。你刚点亮星宿，断剑竟齐齐低鸣。', pause: 340 },
          { speaker: '白司星', portrait: 'qingxuan', side: 'left', mood: 'still', text: '别再往里走了。你从星盘里请下来的那些身影——龙公、凤九歌、红莲、星宿——你知道他们是什么吗？' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '一万年前大时代留下来的真意烙印。' },
          { speaker: '白司星', portrait: 'qingxuan', side: 'left', mood: 'lowered', text: '说得好听。那是当年十尊把天打穿时，嵌在世界裂口里的残渣。你越用星盘借他们的力，裂口就被扯得越大。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'lowered', text: '所以新天庭才要重铸宿命，把天重新焊死？' },
          { speaker: '白司星', portrait: 'qingxuan', side: 'left', mood: 'still', text: '你不焊死，外头的虚空早晚把九州吞干净。等你把星孔嵌好、看清剑冢底下的东西，再来跟我讲道理。' },
        ],
      },
      climax: {
        title: '剑冢星眼',
        mood: 'blade',
        beats: [
          { text: '剑冢最底端悬着一枚拳头大的星核，周围浮着上百道模糊剑痕。白司星按住星盘，手腕微微发抖。', pause: 340 },
          { speaker: '白司星', portrait: 'qingxuan', side: 'left', mood: 'lowered', text: '三百年前冀州裂过一次小口，魔潮涌出来三天，屠了七座城。那次我师父就是拿肉身堵缝死的。' },
          { speaker: '白司星', portrait: 'qingxuan', side: 'left', mood: 'sword', text: '我不爱当恶人，也不觉得二代宿命有多体面。可没它兜底，谁来替那七座城收尸？你吗？' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '你拿别人的命去焊笼子，再拿笼子去保另一些人的命。这笔账永远算不平。' },
          { speaker: '白司星', portrait: 'qingxuan', side: 'left', mood: 'still', text: '算不平也得算。这枚星眼你要么强夺，要么让开——动手吧。' },
        ],
        inserts: [
          {
            anyFlags: ['sage_xingsu_seen', 'sage_longgong_seen'],
            position: 'middle',
            beats: [
              { speaker: '你', portrait: 'traveler', side: 'right', mood: 'lowered', text: '我在星盘里见过旧天庭的先贤。连他们都看得出，你们造出来的那东西，不是宿命，只是私笼。' },
              { speaker: '白司星', portrait: 'qingxuan', side: 'left', mood: 'sword', text: '住口！死去一万年的影子，凭什么对活人的难处指手画脚！' },
            ],
          },
        ],
      },
      epilogue: {
        title: '夜下还有一层夜',
        mood: 'snow',
        byChoice: {
          resolve: [
            { text: '白司星的星盘裂开一道细缝，她喘着气收了手，没再阻拦。星眼的光全数沉入你的掌心。', pause: 320 },
            { speaker: '白司星', portrait: 'qingxuan', side: 'left', mood: 'lowered', text: '裂口又宽了半寸。等哪天外头的东西漏下来，我希望你手里这把剑真像你嘴上那么硬。' },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '天塌了，自然轮到站得最高的人先顶着。不用你操心。' },
            { text: '剑冢断剑一柄柄熄灭。星盘深处，隐约传来一缕极遥远的冷笑。', pause: 320 },
          ],
          mercy: [
            { text: '白司星退后三步，看着你只取了三成星力，把剩下的星轨一笔笔拓在剑冢崖壁上。', pause: 340 },
            { speaker: '白司星', portrait: 'qingxuan', side: 'left', mood: 'still', text: '你把这东西留给散修，就不怕里头走出个第二个古月方源？' },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '真要出，锁也锁不住。多几双看得懂星路的眼睛，至少别让所有人都蒙在鼓里等死。' },
            { speaker: '白司星', portrait: 'qingxuan', side: 'left', mood: 'lowered', text: '……等到了合体天幕前，我再看你这套说法还能撑多久。' },
          ],
        },
      },
    },
  },

  pocket_world: {
    id: 'pocket_world',
    fableTitle: '碎天残纪 · 袖里山河',
    fable: '有人怕天塌下来砸死自己，缝了个大口袋想把山河装进去。装到一半才发现，自己两只脚还踩在山河里。',
    systemHook: '问鼎炼虚、封装第一枚掌中洞天核、嵌核新阵与二代升炼，直面炼天教核心秘谋。',
    choices: {
      resolve: {
        label: '反炼魔炉成己核',
        hint: '将芥子魔君的半座血炉反压进自己洞天核，聚灵暴涨，夺得奇珍星核。',
        flag: 'ch7_swallowed_furnace',
        consequence: '反吞炼天血炉补益掌中洞天，洞天核威力倍增，炉中怨煞也缠上了你的道果。',
        axis: 'refine',
      },
      mercy: {
        label: '炸炉放走炉中人',
        hint: '击碎血炉放出被抓来当药引的散修与凡人，凭自家真法升炼二代洞天，得宗门罗盘奇珍。',
        flag: 'ch7_freed_captives',
        consequence: '炸毁炼天教血炉放走三百活口，没沾半点血利，亲手用干净灵脉炼成二代洞天。',
        axis: 'anchor',
      },
    },
    duel: {
      mechanic: 'five_nodes',
      mechanicTitle: '五行易位',
      mechanicHint: '芥子魔君在洞天虚影里倒转五行引力，踩亮五方生位即可顶住拉扯并打出 1.55 倍反伤。',
      variants: [
        {
          flag: 'ch7_swallowed_furnace',
          openingLine: '好胆！连炼天教攒了五百年的血炉都敢往自家洞天里吞——你不怕撑爆吗！',
          awakeningLine: '既然你这么想学古祖的至尊仙胎，那就看谁把谁炼化！',
          extraTag: '洞天互吞',
        },
        {
          flag: 'ch7_freed_captives',
          openingLine: '三百个养了十年的活药引，全叫你一剑放跑了？你拿什么跟新天庭拼命！',
          awakeningLine: '放走了他们，拿你这枚二代洞天核来填炉正好！',
          extraTag: '破炉救人',
        },
      ],
    },
    acts: {
      intro: {
        title: '至尊仙胎的影子',
        mood: 'incense',
        beats: [
          { text: '第一枚洞天核在掌心合拢，五方洞府化作一点微光沉进丹田。老陈盯着那道光，难得收起了懒散腔。', pause: 340 },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lowered', text: '一万年前，方源手里有具“至尊仙胎”，靠吞并旁人洞天一路叠道痕，最后才敢开炉炼天。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '我这洞天核是用自家阵盘一层层封出来的，没吃别人。' },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'still', text: '炼天教的人可不管这个。在他们眼里，能套娃成核的洞天就是现成的古炉药引。把二代核炼稳了，风声已经漏去南疆了。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'sword', text: '正好，我也想看看一万年后这群拜方源的徒子徒孙，到底学了几分真本事。' },
        ],
      },
      climax: {
        title: '血炉邀约',
        mood: 'lantern',
        beats: [
          { text: '荒谷地底悬着一座三丈高的黑铁残炉，炉壁绑着数百名昏迷的散修。炉主芥子魔君拍了拍铁壁。', pause: 340 },
          { speaker: '芥子魔君', portrait: 'liu-tingchao', side: 'left', mood: 'smile', text: '赤鸦没说错，你这枚洞天核干干净净，正好补上古祖当年崩掉的那块炉底。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '你们打算重启炼天炉，把整片残九州一块炼了？' },
          { speaker: '芥子魔君', portrait: 'liu-tingchao', side: 'left', mood: 'still', text: '新天庭想拿灵脉造笼子，我们抢先一步把笼子和人全烧成永生道果，接古祖回界——至少烧得痛快！' },
          { speaker: '芥子魔君', portrait: 'liu-tingchao', side: 'left', mood: 'sword', text: '把这炉血气吞进你洞天里，咱们联手掀了中州；不然我就把你塞进炉心当主药。' },
          { text: '铁炉底下的火已经烧红。炉壁上有个年轻人咳了一声，袖口露出一角熟识的宗门蓝布。', pause: 360 },
        ],
      },
      epilogue: {
        title: '袖里风烟',
        mood: 'blade',
        byChoice: {
          resolve: [
            { text: '芥子魔君化作一缕黑灰散进风里。你五指收拢，把整座黑铁残炉生生压进掌中洞天核。', pause: 340 },
            { text: '丹田里响起一阵尖锐嗡鸣，二代洞天核泛出一圈暗金血纹，聚灵速度肉眼可见地暴涨。', pause: 320 },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'lowered', text: '古祖没教过你们一件事——弱者拿来烧炉的柴，遇到更强的人，连人带炉都是别人的。' },
            { text: '残谷安静下来，只剩风刮过空炉坑的呼哨。', pause: 300 },
          ],
          mercy: [
            { text: '一剑贯入炉心，黑铁残炉轰然炸裂。炉壁上的铁链寸寸崩断，三百多活口跌进松软的泥地里大口喘气。', pause: 340 },
            { speaker: '获救散修', portrait: 'zhiyao', side: 'left', mood: 'lamp', text: '多谢前辈破炉！炼天教还有半张古炉阵图藏在中州天裂底下，您千万小心！' },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '能走的往寒山撤，那里有药。这炉子烧不起来了。' },
            { text: '你摊开手掌，二代洞天核清澈如水，没沾半点血煞，却比刚才沉了一分。', pause: 320 },
          ],
        },
      },
    },
  },

  weaving: {
    id: 'weaving',
    fableTitle: '碎天残纪 · 补丁',
    fable: '旧棉袄破了洞，裁缝拿铁丝一层层打补丁。后来补丁比布还重，穿袄的人不敢喘气，怕把针脚崩断。',
    systemHook: '合体渡劫、天道法则星盘领悟并印证三道真法，亲手触碰碎裂的天幕残律。',
    choices: {
      resolve: {
        label: '借残火烧断旧天网',
        hint: '引方源遗留的炼火直接烧穿旧天庭补天残网，强拓法则容量，得套装星核。',
        flag: 'ch8_burned_web',
        consequence: '引炼火烧断高天残网，法则威力大涨，却也让新天庭提前拉响了九霄清剿钟。',
        axis: 'refine',
      },
      mercy: {
        label: '以己身真法作新纬',
        hint: '不用旧宿命的死绳，把自己印证的三道真法织进裂缝稳住地气，得玉算奇珍。',
        flag: 'ch8_wove_new_law',
        consequence: '拿自家真法作新经纬托住天裂，既没帮新天庭锁命，也没让九州地气失控外泄。',
        axis: 'break',
      },
    },
    duel: {
      mechanic: 'star_eyes',
      mechanicTitle: '断纬织法',
      mechanicHint: '断纬使操控残律雷网与星束交叉绞杀，借星眼打断蓄力才能撕开法则护幕。',
      variants: [
        {
          flag: 'ch8_burned_web',
          openingLine: '你竟然真敢去碰那缕炼天余火？一万年前这火烧碎了五域，今天你要再烧一次！',
          awakeningLine: '残网既断，便用你的真灵来补这道天缝！',
          extraTag: '焚网之战',
        },
        {
          flag: 'ch8_wove_new_law',
          openingLine: '既不肯遵旧天律，又不肯归魔道，竟敢拿一介凡修的真法去顶天裂？好大的口气！',
          awakeningLine: '你织的线，经得起天意几道雷劈！',
          extraTag: '自立法则',
        },
      ],
    },
    acts: {
      intro: {
        title: '裂隙里的两件旧物',
        mood: 'mist',
        beats: [
          { text: '合体境破开云海，神识头一回探进天幕裂隙。那不是一片虚空，而是两股缠斗了一万年的残余力量。', pause: 340 },
          { text: '左边是一张银白细网，针脚密得透不出风——旧天庭拼命修补的残律。右边是一粒漆黑暗火，烧了一万年还没熄——当年方源留下的炼天余烬。', pause: 380 },
          { speaker: '白司星', portrait: 'qingxuan', side: 'left', mood: 'still', text: '看见了吧。每一道你能从星盘里盗出来的法则，都是从这张网和那粒火的夹缝里抠出来的。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '怪不得大乘以前，你们根本不急着派九霄清道使下场。' },
          { speaker: '白司星', portrait: 'qingxuan', side: 'left', mood: 'lowered', text: '合体以下掀不起大浪。但等你织满三道真法，你的手就真伸到天网上了。到那时，你躲不开选边站。' },
        ],
      },
      climax: {
        title: '经纬之争',
        mood: 'lantern',
        beats: [
          { text: '三道真法同时亮起，天幕缝隙发出布匹撕裂的闷响。守律人断纬使从银网里一步踏出，周身垂满白线。', pause: 340 },
          { speaker: '断纬使', portrait: 'yunxiu', side: 'left', mood: 'still', text: '织入三法，已经越过凡修边界。把真法交出来并入补天大网，你可封中州大长老，享万年清福。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '并进去以后，这三条法归天庭管，还是归我管？' },
          { speaker: '断纬使', portrait: 'yunxiu', side: 'left', mood: 'lowered', text: '归宿命管。个人私法都是祸根——一万年前那场劫难，就是因为一个魔头手里握着太多不受管束的道痕。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'sword', text: '我费了这么多世才印证出来的法，既不想给旧网打补丁，也不打算跪着讨饭吃。' },
        ],
        inserts: [
          {
            allFlags: ['sage_xingsu_seen'],
            position: 'middle',
            beats: [
              { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '星宿仙尊当年布棋，都没把所有人的退路堵死。你们这群后人，手艺退步得厉害。' },
            ],
          },
        ],
      },
      epilogue: {
        title: '天律换色',
        mood: 'blade',
        byChoice: {
          resolve: [
            { text: '银白细网被暗黑炼火烧出一道大口，断纬使连退七步，白线寸寸焦黑。', pause: 320 },
            { speaker: '断纬使', portrait: 'yunxiu', side: 'left', mood: 'lowered', text: '你点着了不该碰的火。大乘叩关那一天，中州会敲响全部九口镇天钟。' },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '敲吧。正好省得我挨家挨户去找你们。' },
            { text: '高天云海翻涌成暗红，你体内的三道法则发出清越剑鸣。', pause: 300 },
          ],
          mercy: [
            { text: '你没去引那粒炼火，而是将自身三道真法化成新线，硬生生在断网边缘另织出一片活络空隙。', pause: 340 },
            { speaker: '断纬使', portrait: 'yunxiu', side: 'left', mood: 'still', text: '……裂口稳住了，但天意也管不到这块地界了。你到底想造一个什么样的世道？' },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '不用谁来替所有人做主，也不至于让天塌下来压死人。够了。' },
            { text: '断纬使沉默良久，收起残线退回云雾深处。', pause: 300 },
          ],
        },
      },
    },
  },

  heaven_gate: {
    id: 'heaven_gate',
    fableTitle: '碎天残纪 · 债主',
    fable: '赶路快的人总以为甩掉了债主。爬到山顶推开门才发现，债主抄了近道，早就坐在门槛上喝茶了。',
    systemHook: '炼虚、合体到大乘圆满，攻破锁妖塔 50 层，迎来前八卷所有恩怨的一次性总清算。',
    choices: {
      resolve: {
        label: '孤身踏碎伪命碑',
        hint: '谁也不靠，独自迎战镇关大司律，拿雷劫星核，所有因果自己一肩扛下。',
        flag: 'ch9_solo_gate',
        consequence: '寒山外独自一剑劈裂伪命碑，没借宗门一兵一卒，杀得新天庭大军胆寒。',
        axis: 'refine',
      },
      mercy: {
        label: '同山门故人共扛关',
        hint: '敞开寒山护阵与弟子、散修故人并肩迎敌，获龙牙奇珍，验证这一路立下的锚到底结不结实。',
        flag: 'ch9_allied_gate',
        consequence: '敞开寒山大阵，与弟子、老丹师和散修故人一起把伪命碑拦在了山阶外。',
        axis: 'anchor',
      },
    },
    duel: {
      mechanic: 'lightning_rods',
      mechanicTitle: '石碑引雷',
      mechanicHint: '镇关大司律携伪命石碑压阵，借引雷石柱反引落雷可震裂碑体护盾，切忌硬吃三连地裂。',
      variants: [
        {
          flag: 'ch1_silenced',
          openingLine: '从炼气期那两条人命算起，到今日大乘叩关——你的每笔血账，执律司都记着呢！',
          awakeningLine: '伪命石碑降世，把你从头到脚碾成齑粉！',
          extraTag: '十年死账',
        },
        {
          flag: 'ch1_leveraged',
          openingLine: '沈律早就因为放过你革职充军了。今天本官亲自来收这张拖了整整一世的旧账！',
          awakeningLine: '天门前容不下漏网之鱼，落碑！',
          extraTag: '清账封门',
        },
      ],
    },
    acts: {
      intro: {
        title: '山门压境',
        mood: 'snow',
        beats: [
          { text: '大乘圆满那天，寒山外十里鸦雀无声。三十六杆黑金执律幡插满山脊，正中竖着一座十丈高的“伪命碑”。', pause: 360 },
          { speaker: '镇关大司律', portrait: 'ferryman-guest', side: 'left', mood: 'still', text: '锁妖塔五十层破了，天律也被你扯开一道口。新天庭给过你三次机会，今天不谈条件。' },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lowered', text: '前几卷你救过的人、杀过的人、敲诈过的名门，今儿全在山下看着呢。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'sword', text: '躲了九个境界，总算正主亲自来了。' },
        ],
        inserts: [
          {
            allFlags: ['ch2_saved', 'ch5_held_line'],
            position: 'closing',
            beats: [
              { speaker: '阿石', portrait: 'lu-qingsong', side: 'left', mood: 'sword', text: '师父，战堂弟子全在阵眼就位了。当年你保了药村和外脉，今天轮到我们替你顶第一阵。' },
            ],
          },
          {
            allFlags: ['ch2_drained'],
            position: 'closing',
            beats: [
              { text: '敌阵前排走出一个冷面剑修——是当年药村的阿石，他替大司律压着左翼阵旗。', pause: 320 },
              { speaker: '阿石', portrait: 'lu-qingsong', side: 'left', mood: 'lowered', text: '枯井的账今天算清。我没投靠天庭，我只是想亲眼看看你孤身一人还能硬撑到几时。' },
            ],
          },
          {
            allFlags: ['ch3_opened_recipe'],
            position: 'middle',
            beats: [
              { speaker: '焦三', portrait: 'lu-qinghe', side: 'left', mood: 'smile', text: '嘿，山下那帮拿过你古方的散修把大司律的运粮车烧了两辆！老子也带了十坛毒火酒来凑热闹。' },
            ],
          },
        ],
      },
      climax: {
        title: '门槛之前',
        mood: 'blade',
        beats: [
          { text: '伪命碑轰然落地，整座寒山的灵气都在往碑面凹槽里倒吸。大司律拔出玄铁律尺。', pause: 340 },
          { speaker: '镇关大司律', portrait: 'ferryman-guest', side: 'left', mood: 'sword', text: '只要把你钉进这块碑，二代宿命的最后一道阵眼就齐了。从此九州太平，再无妖孽作乱！' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '把活人钉进石头里换来的太平，你自己信吗？' },
          { speaker: '镇关大司律', portrait: 'ferryman-guest', side: 'left', mood: 'lowered', text: '我不需要自己信，我只需要明天山下种地的人还能活着收麦子。出剑吧！' },
        ],
      },
      epilogue: {
        title: '碑碎雷生',
        mood: 'rain',
        byChoice: {
          resolve: [
            { text: '伪命碑从正中裂成两半，大司律的律尺断在雪地里。三十六杆黑金幡同时折倒。', pause: 340 },
            { speaker: '镇关大司律', portrait: 'ferryman-guest', side: 'left', mood: 'lowered', text: '……终究还是拦不住。九霄雷劫压下来的时候，我看你一个人怎么扛。' },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '一万年前没人帮方源扛，今天也不需要谁替我扛。' },
            { text: '头顶乌云猛然沉低，第一道紫金天雷已在云缝里炸响。', pause: 340 },
          ],
          mercy: [
            { text: '护山大阵与你的剑光同时合拢，伪命碑轰然崩碎。焦三把空酒坛往地上一摔，大笑着抹了把脸上的血。', pause: 340 },
            { speaker: '镇关大司律', portrait: 'ferryman-guest', side: 'left', mood: 'lowered', text: '你们这群散修竟然没散……罢了，伪命大阵破了，剩下的路交给九霄去判吧。' },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'lamp', text: '山门交给大家照看。上面那九道雷，该我去接了。' },
            { text: '云海裂开一道金缝，九霄仙劫的气息铺天盖地压了下来。', pause: 340 },
          ],
        },
      },
    },
  },

  immortal_crossing: {
    id: 'immortal_crossing',
    fableTitle: '碎天残纪 · 断梯',
    fable: '通天梯最上面三节都是空的。爬到顶的人，要么自己拿骨头垫上去，要么把脚底下那节拆下来接上去。',
    systemHook: '九霄飞升仙劫、铭刻仙源天赋与四座星宿，解开《长生录》与守卷人老陈的最后秘密。',
    choices: {
      resolve: {
        label: '断尘独登九霄',
        hint: '斩断下界牵挂换取最锋利的飞升杀势，获蚀日星核，孤身踏入上界。',
        flag: 'ch10_cut_ties',
        consequence: '九霄雷海里斩断下界旧缘，一身杀伐轻装飞升，寒山只剩一座空观。',
        axis: 'refine',
      },
      mercy: {
        label: '留灯下界再飞升',
        hint: '分出一缕真灵锚在寒山道统，携人间因果叩仙门，获落星碎奇珍。',
        flag: 'ch10_left_lamp',
        consequence: '临飞升前分出一缕真灵点亮寒山长明灯，带走的不止修为，还有下界的牵挂。',
        axis: 'anchor',
      },
    },
    duel: {
      mechanic: 'lightning_rods',
      mechanicTitle: '九霄雷狱',
      mechanicHint: '巡天将代残存天意行刑，借引雷石柱偏折天雷、抓安全眼避开全屏剑雨，方能破关飞升。',
      variants: [
        {
          flag: 'ch10_cut_ties',
          openingLine: '下界全舍干净了？倒轻省——看你这身孤煞，扛不扛得住九霄最后一道雷！',
          awakeningLine: '无牵无挂的变数最危险，天意绝不留你！',
          extraTag: '独闯九霄',
        },
        {
          flag: 'ch10_left_lamp',
          openingLine: '都踏上仙梯了，还往人间留一盏灯？带着累赘过九霄，嫌死得不够快吗！',
          awakeningLine: '那就连你留下的那点人间火，一块劈灭！',
          extraTag: '携灯渡劫',
        },
      ],
    },
    acts: {
      intro: {
        title: '老陈的底牌',
        mood: 'lantern',
        beats: [
          { text: '九霄云梯垂在寒山正上方。临行前夜，老陈破天荒烫了壶好酒，把那本已经写满大半的《长生录》推过桌面。', pause: 340 },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '现在该告诉我了吧。你守着这本书，到底守了多少年？' },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'smile', text: '记不清了。大概从一万年前天塌那天起，我就是个捡破烂的。这本书也不是什么成仙秘籍。' },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lamp', text: '当年碎天之战打到最后，红莲的宙道余烬、旧天庭的一口不甘、还有方源炼炉里崩出来的半张空白天页，绞在一起落到下界，成了它。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'lowered', text: '所以它护住我真灵轮回，是在筛选什么？' },
          { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'still', text: '不是筛选，是称斤两。人只有一辈子的时候，做错事还能怪运气不好。给了你重活的本事，你到底选什么、又肯为什么买单，那就全是你自己的了。' },
        ],
      },
      climax: {
        title: '雷海拦路',
        mood: 'rain',
        beats: [
          { text: '九霄雷海深处，银甲巡天将横枪而立。它眼眶里没有瞳仁，只有两团跳动的冰冷电光。', pause: 340 },
          { speaker: '巡天将', portrait: 'ferryman-guest', side: 'left', mood: 'sword', text: '残律核验：下界修士越境成仙，身上带有碎天遗页气息。依古律，须弃尽下界因果，或就地抹杀。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '原来天门早就不产仙人了，只剩一台专门清理异数的破机器。' },
          { speaker: '巡天将', portrait: 'ferryman-guest', side: 'left', mood: 'still', text: '交出执念，或接九霄最后一雷。选吧。' },
        ],
        inserts: [
          {
            allFlags: ['sage_honglian_seen'],
            position: 'middle',
            beats: [
              { text: '你袖中隐约闪过一抹淡红蝉影——当年红莲在光阴河边给你的那句话，此刻恰好应验。', pause: 300 },
            ],
          },
        ],
      },
      epilogue: {
        title: '仙门之外',
        mood: 'snow',
        byChoice: {
          resolve: [
            { text: '巡天将的银甲炸成漫天电花。你回头瞥了一眼云海下方那点微弱的寒山灯火，随手挥袖抹散了云雾。', pause: 340 },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '人间事留在人间。往后这一步，只管往前走。' },
            { text: '云梯尽头没有琼楼玉宇，只有一片望不到边的漆黑裂隙，和扑面而来的焦土风。', pause: 340 },
          ],
          mercy: [
            { text: '巡天将溃散在雷光里。你抬手往云下弹出一缕真灵星火，寒山破观门前那盏旧油灯应声烧旺了三寸。', pause: 340 },
            { text: '云海下方隐约传来老陈一声哑笑。', pause: 260 },
            { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'smile', text: '这灯我替你看着。上面黑得很，别走丢了。' },
            { text: '你踏出云梯。迎接你的不是仙乐，而是一整片浮满断山与焦骸的漆黑深渊。', pause: 340 },
          ],
        },
      },
    },
  },

  upper_world: {
    id: 'upper_world',
    fableTitle: '碎天残纪 · 高处',
    fable: '底下人仰着脖子看天，总以为云上住着吃蟠桃的神仙。真爬上去了才闻见，上面全是烧焦的砖头味。',
    systemHook: '混沌深渊破百层、拓印深渊与击败上界五重守阶仙尊，揭穿“上界”万年真相。',
    choices: {
      resolve: {
        label: '碎印夺位闯裂口',
        hint: '强拆五方镇渊古印，把万年守墓积蓄炼为己用，得灵犀星核。',
        flag: 'ch11_shattered_seals',
        consequence: '击碎上界五方镇渊印，一口吞尽万年积蓄，只身杀向世界胎膜尽头。',
        axis: 'refine',
      },
      mercy: {
        label: '接印重定深渊界',
        hint: '赢过五尊后接下镇守责任，以新法重构裂口堤坝而不毁旧基，得深渊玄冰奇珍。',
        flag: 'ch11_rebuilt_dam',
        consequence: '胜过玄关仙尊后没砸毁堤坝，反手用自身真法加固了深渊外墙。',
        axis: 'anchor',
      },
    },
    duel: {
      mechanic: 'five_nodes',
      mechanicTitle: '五方镇印',
      mechanicHint: '玄关仙尊轮转五方镇渊古印，紧跟安全眼并踩亮五方生位反压，破其万年守关大势。',
      variants: [
        {
          flag: 'ch11_shattered_seals',
          openingLine: '你拆了五重印，知道堤坝外头是什么吗？这帮后来人，个个都像当年那魔头一样不管死活！',
          awakeningLine: '哪怕剩最后一口仙气，我也不能放你毁了万年堤！',
          extraTag: '破堤争印',
        },
        {
          flag: 'ch11_rebuilt_dam',
          openingLine: '你说你能接下这五方印，比我们守得更好？空口无凭，先接住我一万年的分量！',
          awakeningLine: '五印合鸣——让我看看你肩膀到底宽不宽！',
          extraTag: '承印验锋',
        },
      ],
    },
    acts: {
      intro: {
        title: '长夜坟场',
        mood: 'mist',
        beats: [
          { text: '所谓上界，根本没有仙宫。放眼望去，全是碎裂的洞天石块和倒挂的焦黑山峰，像一场打完了一万年还没人收拾的战场。', pause: 360 },
          { speaker: '玄关仙尊', portrait: 'lantern-keeper', side: 'left', mood: 'still', text: '又上来一个。看你这脸色，八成是听下界说书的骗了，以为飞升是来享福的。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '一万年前十尊打完之后，这里就一直这样？' },
          { speaker: '玄关仙尊', portrait: 'lantern-keeper', side: 'left', mood: 'lowered', text: '比你想的还糟。世界胎膜破了个大窟窿，外面混沌潮水天天往里灌。我们五个老东西守在这里，一关一印，就是拿命当沙袋堵漏。' },
          { speaker: '玄关仙尊', portrait: 'lantern-keeper', side: 'left', mood: 'still', text: '你想去胎膜最里头找那个姓古月留下的东西？先把深渊百层和五重关踏过去，再来跟我说话。' },
        ],
      },
      climax: {
        title: '守墓人的账',
        mood: 'blade',
        beats: [
          { text: '五重深渊尽头，玄关仙尊盘坐在巨大的裂墙前。他半边身子已经石质化，长满了暗紫混沌结晶。', pause: 360 },
          { speaker: '玄关仙尊', portrait: 'lantern-keeper', side: 'left', mood: 'lowered', text: '一万年前方源走的时候，顺手把整片上界的灵气抽走了七成。我们恨不恨他？恨。可后来连恨的力气都没了，只剩守墙。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '你守着一面越漏越大的破墙，下界新天庭拿你的名义造假宿命，两边都在拿活人填坑。' },
          { speaker: '玄关仙尊', portrait: 'lantern-keeper', side: 'left', mood: 'sword', text: '骂起来最轻松。墙就在我背后，里面就是那缕炼天真意。你要么砸烂印冲进去，要么证明你能接住它！' },
        ],
      },
      epilogue: {
        title: '胎膜之前',
        mood: 'snow',
        byChoice: {
          resolve: [
            { text: '五方古印碎成漫天星屑，玄关仙尊靠在裂墙边，石化的手无力垂下。', pause: 340 },
            { speaker: '玄关仙尊', portrait: 'lantern-keeper', side: 'left', mood: 'lowered', text: '……也好。守了一万年，我早累了。里面那个家伙等你很久了，进去吧。' },
            { text: '漆黑裂墙轰然打开一道仅容一人穿过的缝隙，里面没有风暴，反而安静得像一口深井。', pause: 340 },
          ],
          mercy: [
            { text: '玄关仙尊收了印诀，看着你的三道真法与洞天核交错落入裂墙，硬生生把外泄的混沌潮水顶了回去。', pause: 340 },
            { speaker: '玄关仙尊', portrait: 'lantern-keeper', side: 'left', mood: 'smile', text: '手艺比我们那代强。那五方印交给你了，往后不用再拿活人去填坑了。' },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '还有最后一笔账没结。裂墙里头那位，我得亲眼见一面。' },
            { text: '裂墙缓缓分开，露出世界最边缘那片无色无声的胎膜白地。', pause: 340 },
          ],
        },
      },
    },
  },

  primordial: {
    id: 'primordial',
    fableTitle: '碎天残纪 · 末页',
    fable: '一万年前掀桌子的人走了，桌上只剩半盏冷茶和一张白纸。茶凉透了，纸还在等下一个落笔的人。',
    systemHook: '五阶仙尊、深渊百层、万象仙录八十条与群英连斩齐备，直面方源留在胎膜上的「炼天真意」。',
    choices: {
      resolve: {
        label: '焚炉问永',
        hint: '接过甚至超越炼天余火，以万界为薪继续向更高处冲击永生，得晨曦星核。',
        flag: 'ch12_eternal_furnace',
        consequence: '在胎膜尽头点旺炼天余火，不立新天、不留退路，孤身向界外长夜再迈一步。',
        axis: 'refine',
      },
      mercy: {
        label: '立锚留白',
        hint: '既不重造旧宿命，也不烧尽残界，以己身为锚定下敞开的新尺，将《长生录》化归人间，得天锚奇珍。',
        flag: 'ch12_open_anchor',
        consequence: '在胎膜尽头钉下自己的道锚，保住众生自由也稳住天地边界，把空白卷留给后来人。',
        axis: 'anchor',
      },
    },
    duel: {
      mechanic: 'star_eyes',
      mechanicTitle: '炼天残局',
      mechanicHint: '古月残意融合星束、真假分身、安全眼与剑雨四绝，唯有看破星眼、稳抓空档方能破局。',
      variants: [
        {
          flag: 'ch12_eternal_furnace',
          openingLine: '想接我的炉火？口号谁都会喊，先看看你的剑扛不扛得住这一缕残意。',
          awakeningLine: '留一半力气？那你连界外第一阵风都过不去！',
          extraTag: '炼天试锋',
        },
        {
          flag: 'ch12_open_anchor',
          openingLine: '明知立下去的桩迟早会烂，还非要拿命去垫？有骨气，让我亲手试试这根桩有多硬。',
          awakeningLine: '要是连我一缕残意都砸得碎你的锚，趁早收手吧！',
          extraTag: '砸锚验心',
        },
      ],
    },
    acts: {
      intro: {
        title: '胎膜尽头',
        mood: 'snow',
        beats: [
          { text: '裂墙背后没有天地上下，只有一片苍白如纸的界膜。一块青石上坐着道极淡的黑袍虚影，袖口空荡荡的，几乎要融进风里。', pause: 420 },
          { speaker: '古月残意', text: '一万年，才等到第一个走到这儿的。比星宿当年算的晚了三千年。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '你就是古月方源？你没死，还是真成了永生？' },
          { speaker: '古月残意', text: '真身早出界了，成没成，留在这儿的一缕残意也不知道。我只负责看门，顺便瞧瞧宿命碎了以后，这方天地能长出什么新东西。' },
          { speaker: '古月残意', text: '把你一路写满的那本《长生录》拿过来。不用讲大道理，我只看你做过什么。' },
        ],
        inserts: [
          {
            allFlags: ['ch2_drained'],
            position: 'closing',
            beats: [
              { speaker: '古月残意', text: '筑基那会儿为了一块残窍，干脆利落抽干了山下村子的井水。够务实，不装善人。' },
            ],
          },
          {
            allFlags: ['ch2_saved', 'ch5_held_line'],
            position: 'closing',
            beats: [
              { speaker: '古月残意', text: '筑基护村子、化神死守外脉，一路净吃闷亏。可你居然没死在半路，反而靠这帮人扛过了大乘山门战。' },
            ],
          },
          {
            allFlags: ['ch3_blackmailed'],
            position: 'closing',
            beats: [
              { speaker: '古月残意', text: '拿名门废丹黑账敲诈陆青瓷那手挺熟，像极了当年南疆正魔两道互相咬肉的做派。' },
            ],
          },
          {
            allFlags: ['ch3_opened_recipe'],
            position: 'closing',
            beats: [
              { speaker: '古月残意', text: '把化毒古方贴到仙坊大门外，断了名门十年财路，倒是个会借势的脑子。' },
            ],
          },
        ],
      },
      climax: {
        title: '万年一问',
        mood: 'lantern',
        beats: [
          { text: '黑袍虚影翻完《长生录》最后一页，随手将册子抛回你怀里。界膜外隐约传来无尽虚空的潮声。', pause: 380 },
          { speaker: '古月残意', text: '新天庭想重缝旧笼子，炼天教想照抄我的老路再烧一炉。两帮废物，一个怕丢了饭碗，一个只会学狠。' },
          { speaker: '你', portrait: 'traveler', side: 'right', mood: 'still', text: '那你当年砸碎宿命，就没想过一万年后会烂成这样？' },
          { speaker: '古月残意', text: '想过，但我不在乎。我只要我自己的永生。至于后来人怎么在废墟里活——那是你们的题，不是我的。' },
          { speaker: '古月残意', text: '现在这支笔到你手里了。最后两页还空着，你怎么写？' },
        ],
        inserts: [
          {
            dominantAxis: 'refine',
            position: 'closing',
            beats: [
              { speaker: '古月残意', text: '看你这一路的手腕，倒有我当年三分狠劲。可狠归狠，你连这本记账的书都舍不得扔——来，让我看看你够不够格接我的炉。' },
            ],
          },
          {
            dominantAxis: 'anchor',
            position: 'closing',
            beats: [
              { speaker: '古月残意', text: '你明明轮回过、看透人心和山门迟早都会烂，还是偏要拿自己的修为去当桩子。蠢不蠢，打完这一场见分晓。' },
            ],
          },
          {
            dominantAxis: 'break',
            position: 'closing',
            beats: [
              { speaker: '古月残意', text: '旧网你不认，我的炉你也没照搬，还敢自己写新天律。难得，这方残界总算出了个没按旧剧本走的。' },
            ],
          },
        ],
      },
      epilogue: {
        title: '笔落长生',
        mood: 'blade',
        byChoice: {
          resolve: [
            { text: '黑袍虚影在最后一道剑光里彻底化作星灰。消散前，他朝界膜外的漆黑虚空抬了抬下巴。', pause: 380 },
            { speaker: '古月残意', text: '炉火归你了。路还长得很，死在半路上也别后悔。' },
            { text: '残意散尽，整座胎膜只剩你一人。苍白界膜裂开一道直通无尽外界的新口，风冷得像刀。', pause: 380 },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'sword', text: '旧账清完，此界太小了。下一纪元，去外面看看。' },
            { text: '《长生录》末页自行合拢，封皮上烙下一枚暗红印记：《焚炉问永》。', pause: 420 },
          ],
          mercy: [
            { text: '黑袍虚影散作漫天细雪。最后一片雪花落进你掌心时，传来一句极轻的评价。', pause: 380 },
            { speaker: '古月残意', text: '没碎。看来这一万年，也不算全白费。' },
            { text: '你把掌中洞天核与历世印证的真法化作一道新界锚，稳稳钉进世界胎膜。没有宿命死绳，也没有混沌倒灌。', pause: 400 },
            { speaker: '你', portrait: 'traveler', side: 'right', mood: 'lamp', text: '规矩立在边界上，里头的人怎么活，归他们自己写。' },
            { text: '怀里的《长生录》化作点点微光洒回人间。寒山破观门前，新雪刚落，灯还亮着。封皮终印：《立锚留白》。', pause: 440 },
          ],
        },
      },
    },
  },
};
