import type { MilestoneBeatId } from '../engine/storyJournalEngine';
import type { TiandaoMood } from '../engine/chronicle/tiandaoSchema';
import type { StoryBeat } from './storyScript';

export interface MilestoneScript {
  id: MilestoneBeatId;
  title: string;
  subtitle: string;
  mood: TiandaoMood;
  beats: readonly StoryBeat[];
  /** 首次上手提示卡：即使略过对白，也一眼看懂新机制为何出现、先点哪一步、立刻变强什么 */
  onboarding: {
    mechanic: string;
    firstStep: string;
    payoff: string;
    ctaLabel: string;
  };
}

export const MILESTONE_SCRIPTS: Record<MilestoneBeatId, MilestoneScript> = {
  prologue_snow_night: {
    id: 'prologue_snow_night',
    title: '雪夜封山',
    subtitle: '序幕 · 无字残卷',
    mood: 'snow',
    beats: [
      { text: '寒山雪夜，执律司封条拍在山门外。怀里那本无字《长生录》忽然渗出你的名字。', pause: 320 },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lamp', text: '别发愣了。想活着走出这座雪山，先聚起第一口灵气，冲开经脉。' },
    ],
    onboarding: {
      mechanic: '打坐吐纳',
      firstStep: '轻点山顶人物开始吐纳，攒够灵气立刻冲开第一处穴位。',
      payoff: '开启灵气增长',
      ctaLabel: '开始吐纳',
    },
  },

  beat_first_meridian: {
    id: 'beat_first_meridian',
    title: '灵海初开',
    subtitle: '脉络贯通 · 首步入道',
    mood: 'lantern',
    beats: [
      { text: '丹田微微一震，灵海穴像破冰的泉眼，四周寒气瞬间化作灵流倒灌进来。', pause: 300 },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'still', text: '吐纳翻了三倍，总算有了点修士的样子。光坐着挨打可不够，往暗门后面走。' },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lamp', text: '锁妖塔底全是低阶妖兽。闯过第一关，就能捡到你头一批「灵石」。' },
    ],
    onboarding: {
      mechanic: '初探锁妖塔',
      firstStep: '进入锁妖塔通关 1-1，获取第一批灵石。',
      payoff: '灵气产速 ×3.25 · 开启灵石来源',
      ctaLabel: '前往锁妖塔',
    },
  },

  beat_first_tower_win: {
    id: 'beat_first_tower_win', title: '首刃见石', subtitle: '1-1 · 初战', mood: 'blade',
    beats: [
      { text: '妖影散去，几粒灵石滚到你脚边。拾起最后一粒时，石缝里又亮起一点微光。' },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lamp', text: '听见了么？塔下的石脉醒了。你回山打坐，它也照样出石。' },
    ],
    onboarding: {
      mechanic: '挂机产石', firstStep: '继续推至 1-5，打通第一道石脉。',
      payoff: '挂机也能攒灵石', ctaLabel: '继续闯关',
    },
  },

  beat_star_altar_open: {
    id: 'beat_star_altar_open', title: '星盘裂隙', subtitle: '1-10 · 藏剑阁与请星台', mood: 'lantern',
    beats: [
      { text: '藏剑阁石门开了。门楣上的星盘裂出一道细缝，有人隔着万年风雪，应了一声。' },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lamp', text: '拿这十张请星令去试试。星光落在哪一位肩头，就看你和谁有缘了。' },
    ],
    onboarding: {
      mechanic: '请星台首十连', firstStep: '在请星台领取十张请星令，选定心愿后进行常驻十连。',
      payoff: '首位护道人自动入阵 · 藏剑阁可淬锋', ctaLabel: '前往请星台',
    },
  },

  beat_heart_demon_open: {
    id: 'beat_heart_demon_open', title: '影中来客', subtitle: '1-25 · 心魔初启', mood: 'rain',
    beats: [
      { text: '你收剑入鞘，地上的影子却迟了一步。劫煞沿剑锋倒流，影中人又拔出了剑。' },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'still', text: '那是你的心魔。劫池里的东西带得走多少，要看你肯不肯及时收手。' },
    ],
    onboarding: {
      mechanic: '劫煞与心魔', firstStep: '留意劫煞积累。继续连闯争取更多战利品，或主动撤回结算劫池。',
      payoff: '战败会折损劫池收益', ctaLabel: '查看锁妖塔',
    },
  },

  beat_gear_hall_open: {
    id: 'beat_gear_hall_open',
    title: '藏剑开锋',
    subtitle: '藏剑阁初见 · 灵石唯一主用',
    mood: 'blade',
    beats: [
      { text: '推开藏剑阁石门，冷冽剑气扑面而来。墙边铁砧还余着炭温。', pause: 280 },
      { speaker: '铸剑师', portrait: 'liu-tingchao', side: 'left', mood: 'still', text: '刚入炼气圆满？塔里打来的灵石别攥在手里发霉，趁早拿来「淬锋」。' },
      { speaker: '铸剑师', portrait: 'liu-tingchao', side: 'left', mood: 'sword', text: '每升一级伤害立涨；冲到 Lv.5 小淬锋，整柄剑的威力直接翻倍，连出手都快上一截。' },
    ],
    onboarding: {
      mechanic: '兵刃淬锋',
      firstStep: '花灵石连续点【淬锋】，优先冲上 Lv.3～Lv.5 触发第一轮伤害质变。',
      payoff: 'Lv.5 伤害直接 ×2.0 + 攻速提升',
      ctaLabel: '立刻淬锋',
    },
  },

  beat_tower_two_shenlv: {
    id: 'beat_tower_two_shenlv',
    title: '塔前盘查',
    subtitle: '1-5 · 沈律初警',
    mood: 'rain',
    beats: [
      { text: '刚踏出塔门，石阶下横着两杆黑漆封旗。执律司巡察使沈律抖了抖雨衣。', pause: 320 },
      { speaker: '沈律', portrait: 'ferryman-guest', side: 'left', mood: 'still', text: '炼气散修能闯过第一道封关，石碑刚才还跳了半寸。怀里藏着什么旧历脏东西，交出来登记。' },
      { speaker: '你', portrait: 'traveler', side: 'right', mood: 'lowered', text: '上个月山下收的六百修塔钱，公账只记了二百。沈大人查我前，要不要先核核自家袖口？' },
      { speaker: '沈律', portrait: 'ferryman-guest', side: 'left', mood: 'sword', text: '好一张利嘴。这笔账我记下了——等你在塔里再过几关，咱们连人带册子一起算。' },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lamp', text: '他回去必调人手。趁现在灵气涨得快，快去经脉冲开「剑骨穴」，多凝一柄飞剑压阵。' },
    ],
    onboarding: {
      mechanic: '挂机灵石翻倍 · 剑骨穴',
      firstStep: '前往气海经脉冲开「剑骨穴」，立刻多凝聚 1 柄飞剑并肩输出。',
      payoff: '挂机灵石 ×2 · 飞剑 +1',
      ctaLabel: '去冲剑骨穴',
    },
  },

  beat_sword_bone_dual: {
    id: 'beat_sword_bone_dual',
    title: '双剑成鸣',
    subtitle: '剑骨穴贯通 · 第二柄飞剑出鞘',
    mood: 'blade',
    beats: [
      { text: '剑骨穴一声轻响，脊背寒气凝成剑影——第二柄飞剑凭空悬在肩侧，与主兵一左一右交错轻鸣。', pause: 300 },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'smile', text: '单剑是防身，双剑才算起势。现在回锁妖塔冲破 1-15，那一关封着两件截然不同的古兵。' },
    ],
    onboarding: {
      mechanic: '双剑闯 1-15',
      firstStep: '携双剑杀进锁妖塔 1-15，通关即可自选一件专属机制神兵。',
      payoff: '双剑清怪提速 · 必得机制新兵',
      ctaLabel: '杀入 1-15',
    },
  },

  beat_tower_three_weapon: {
    id: 'beat_tower_three_weapon',
    title: '剑冢择锋',
    subtitle: '1-15 首破 · 兵刃分化',
    mood: 'blade',
    beats: [
      { text: '剑冢石匣崩开，两件带不同器性的古兵浮在眼前——一轻灵连斩，一重锋破定。', pause: 300 },
      { speaker: '铸剑师', portrait: 'liu-tingchao', side: 'left', mood: 'sword', text: '兵器不是冷冰冰的数字，选趁手的换上，再花灵石把淬锋顶到 Lv.5 质变，你就能听见剑鸣变了调。' },
    ],
    onboarding: {
      mechanic: '机制神兵二选一与 Lv.5 质变',
      firstStep: '在藏剑阁对比换上刚得的新兵，并把它淬锋到 Lv.5 迎来首轮大爆发。',
      payoff: '全新机制手感 · Lv.5 伤害 ×2.0',
      ctaLabel: '回阁换兵淬锋',
    },
  },

  beat_small_cycle_boss5: {
    id: 'beat_small_cycle_boss5', title: '鳞尽雷生', subtitle: '1-50 · 镇域妖王', mood: 'rain',
    beats: [
      { text: '玄鳞妖蟒最后一片鳞甲碎在脚下。塔顶裂开一道白光，雷声顺着脊骨滚进丹田。' },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lamp', text: '妖蟒没守住这道关，天雷可不会让路。运起小周天，把这口气接稳了。' },
    ],
    onboarding: {
      mechanic: '镇域首胜 · 筑基', firstStep: '回山查看破境印，备齐灵气与灵石后渡九雷。',
      payoff: '筑基开启五方洞府', ctaLabel: '查看破境',
    },
  },

  beat_foundation_cave: {
    id: 'beat_foundation_cave',
    title: '地底残窍 · 五方洞府',
    subtitle: '筑基初成 · 灵草自此诞生',
    mood: 'mist',
    beats: [
      { text: '雷劫散尽，你在寒山后崖凿深三尺，铁镐竟撞上一块旧历仙窍碎片——灵泉翻涌，荒土瞬间返青。', pause: 320 },
      { speaker: '阿石', portrait: 'asheng', side: 'left', mood: 'smile', text: '仙师！泉水流过田埂，地里自己冒出了青灵草！这水比山下的井甜十倍！' },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lamp', text: '记住五行相生：水泉挨着灵田，灵气和草药长速都会成倍往上涨。' },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'still', text: '采下的灵草现在就能直接「汲灵化气」或「换灵石」；若能留到金丹开丹房，一炉上品丹能把价值再翻三倍。' },
    ],
    onboarding: {
      mechanic: '五方洞府与灵田',
      firstStep: '让「灵泉」紧挨「灵田」组成五行相生，并在空田种下第一株青灵草。',
      payoff: '挂机聚灵大涨 · 灵草当下即可汲灵/换石',
      ctaLabel: '经营五方洞府',
    },
  },

  beat_forge_hall_star: {
    id: 'beat_forge_hall_star',
    title: '旧铁化魄 · 铸剑炉开',
    subtitle: '突破 20 级强化上限的关键',
    mood: 'incense',
    beats: [
      { text: '你手中主兵已近凡铁极境，普通灵石敲上去只溅火星，再难寸进。后山老炉却在此时轰然复燃。', pause: 320 },
      { speaker: '铸剑师', portrait: 'liu-tingchao', side: 'left', mood: 'lamp', text: '单靠灵石最多淬到 20 级。想破限，得把闲置旧兵丢进铸剑炉，化作「器魄」。' },
      { speaker: '铸剑师', portrait: 'liu-tingchao', side: 'left', mood: 'sword', text: '拿器魄回藏剑阁给主兵「升星突破」，2★ 立刻解封 40 级上限，星威整档暴涨。往后高阶妖王也会直接掉器魄。' },
    ],
    onboarding: {
      mechanic: '铸剑炉炼魄与升星',
      firstStep: '在铸剑炉分解闲置旧武器换取「器魄」，再回藏剑阁为主兵升至 2★。',
      payoff: '星威 ×1.35 · 解封 Lv.40 强化上限',
      ctaLabel: '前往炼魄升星',
    },
  },

  beat_tower_ten_stele: {
    id: 'beat_tower_ten_stele',
    title: '镇妖碑震响',
    subtitle: '第 10 层破关 · 拓印扫荡与凝露',
    mood: 'lantern',
    beats: [
      { text: '第十层妖王伏诛，塔门石碑亮起第一道镇压金纹。山下窥伺的杂妖齐齐后退半里。', pause: 320 },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'smile', text: '把这层战绩「拓印」上碑，哪怕你下山闭关睡觉，灵石和战果也会按这层标准源源不断进账。' },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lamp', text: '碑顶还结了几滴「岁月凝露」——缺灵气或想立刻收一茬灵草，点一下顶栏凝露就能快进十五分钟。' },
    ],
    onboarding: {
      mechanic: '镇妖碑与拓印扫荡',
      firstStep: '点击【拓印第 10 层】锁定高阶挂机基准，并领取镇妖碑永久加成。',
      payoff: '挂机/离线收益大幅提档 · 灵草变异率 +10%',
      ctaLabel: '拓印第 10 层',
    },
  },

  beat_market_opening: {
    id: 'beat_market_opening',
    title: '灯火入山 · 万宝仙坊',
    subtitle: '筑基圆满 · 锁货与奇珍图鉴开启',
    mood: 'lantern',
    beats: [
      { text: '筑基圆满的气息刚稳，山外行商便提着铜灯找上门，铺开一卷盖满朱印的货单。', pause: 300 },
      { speaker: '青河掌柜', portrait: 'lu-qinghe', side: 'left', mood: 'smile', text: '道友如今也有了买得起好货的本钱。看到稀罕图纸或秘宝钱不够？别慌，点「锁定」，换摊刷新也不跑。' },
      { speaker: '青河掌柜', portrait: 'lu-qinghe', side: 'left', mood: 'lamp', text: '从今往后，斩妖王和开宝匣都会带出「寻仙令」——攒着来坊里寻宝定轨，或是下场打一局掌眼乘局，把商道掉率拉起来。' },
    ],
    onboarding: {
      mechanic: '万宝仙坊与商道效率',
      firstStep: '逛一圈仙坊货架，钱不够的稀缺奇货可先【锁定】跨刷新保留。',
      payoff: '解锁寻仙令与奇珍 · 商道深化可拉高爆率与半价奇货',
      ctaLabel: '进入万宝仙坊',
    },
  },

  beat_golden_core_alchemy: {
    id: 'beat_golden_core_alchemy',
    title: '地火成丹 · 控火丹房',
    subtitle: '金丹大道 · 灵草价值三倍跃迁',
    mood: 'incense',
    beats: [
      { text: '金丹落成，丹田神识骤宽。洞府攒下的药草终于等来真正的去处——地火炉盖嗡然弹开。', pause: 320 },
      { speaker: '芷药', portrait: 'zhiyao', side: 'left', mood: 'lamp', text: '生啃灵草太糟践东西了。进了地火炉，同样的青灵草炼成上品丹，药效和战力增益直接翻三倍。' },
      { speaker: '芷药', portrait: 'zhiyao', side: 'left', mood: 'smile', text: '盯紧进度条的金色区间，拿神识亲手「压炉」必出上品；往后锁妖塔深处的毒火域，也会开始长出罕见野生药材。' },
    ],
    onboarding: {
      mechanic: '控火压炉与战备丹',
      firstStep: '选一张灵草足够的丹方开炉，进金色窗口时点【神识压炉】炼出上品丹。',
      payoff: '灵草利用率 ×3 · 解锁塔前战备丹爆发',
      ctaLabel: '开炉炼丹',
    },
  },

  beat_refining_hall: {
    id: 'beat_refining_hall',
    title: '雷火刻骨 · 铭纹殿',
    subtitle: '副词条洗练与天劫铭文',
    mood: 'incense',
    beats: [
      { text: '寻常淬锋与升星已让你站稳脚跟，但真正拉开绝顶强弱的，是兵器骨子里刻下的词条与雷纹。', pause: 300 },
      { speaker: '铸剑师', portrait: 'liu-tingchao', side: 'left', mood: 'sword', text: '铭纹殿专管两件事：花灵石或「洗练石」刷出极品副词条，好词条还能上锁保住；等化神期，更可引九道真雷替主力兵刃刻上改写机制的铭文。' },
    ],
    onboarding: {
      mechanic: '词条洗练与器灵共鸣',
      firstStep: '挑一件主力法宝试洗一次副词条，新旧词条可自由对比取舍、绝不强覆。',
      payoff: '洗出极品词条大幅拉高战力与打宝效率',
      ctaLabel: '进入铭纹殿',
    },
  },

  beat_nascent_clones: {
    id: 'beat_nascent_clones',
    title: '一念分身 · 仰观星斗',
    subtitle: '元婴出窍 · 多线托管与护道星盘',
    mood: 'mist',
    beats: [
      { text: '元婴离窍那一息，半缕神识化作身影坐上蒲团，抬头又见残破星穹落下一束银辉。', pause: 320 },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lamp', text: '从现在起，你不必什么杂活都亲手盯。把分身派去后台扫塔、守丹炉、下山游历——一条产线变三条，收益成倍叠着滚。' },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'still', text: '手里的「悟道点」也能去问道星盘点星印、请护道大能随你入塔；若想重开更快，轮回台也已为你留门。' },
    ],
    onboarding: {
      mechanic: '元婴分身与问道星盘',
      firstStep: '立刻指派 2 具分身执行扫塔/守炉/游历，再去星盘点亮核心星印。',
      payoff: '多线自动产资源 · 解放重复手操',
      ctaLabel: '派遣分身',
    },
  },

  beat_deity_sect: {
    id: 'beat_deity_sect',
    title: '开山立旗 · 重山祖庭',
    subtitle: '化神尊者 · 收徒夺脉收香火',
    mood: 'blade',
    beats: [
      { text: '化神威压铺开百里，散修与流民沿山道叩门求师。山河图上，一条条无主灵脉正闪着金芒。', pause: 300 },
      { speaker: '清玄', portrait: 'qingxuan', side: 'left', mood: 'still', text: '一人之力终有尽头。立宗收徒，让弟子替你挖矿种田、镇守灵脉，再挑最能打的封为亲传首席——他会随你进塔厮杀。' },
    ],
    onboarding: {
      mechanic: '自建宗门与灵脉产线',
      firstStep: '给宗门立名、招收首批弟子分工，再亲临或派兵夺下第一条灵脉。',
      payoff: '新增香火与稳定灵脉进贡 · 首席护法助战',
      ctaLabel: '开山立宗',
    },
  },

  beat_void_pocket: {
    id: 'beat_void_pocket',
    title: '掌中封界 · 袖珍洞天核',
    subtitle: '炼虚初期 · 整座洞府叠进一格',
    mood: 'mist',
    beats: [
      { text: '你伸手一握，整座五方洞府的山泉、灵田与周天光流竟被压缩成掌心一颗琉璃光核。', pause: 320 },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'smile', text: '炼虚最痛快的一手来了：把旧洞府封成一颗只占 1 格的「袖珍洞天核」，再嵌回新阵盘里叠出二代洞天——灵气与道韵直接二次方起飞。' },
    ],
    onboarding: {
      mechanic: '袖珍洞天封装',
      firstStep: '在洞府大周天与产灵达标后点击【封装洞天核】，将旧阵完整带入新阵叠加。',
      payoff: '聚灵产出跨量级暴涨 · 开始稳定产出道韵',
      ctaLabel: '查看洞天核',
    },
  },

  beat_concord_laws: {
    id: 'beat_concord_laws',
    title: '天裂盗律 · 天道星盘',
    subtitle: '合体初期 · 道韵织法则改写规则',
    mood: 'lantern',
    beats: [
      { text: '天幕裂隙透下一缕金纹，凡间与上界的界膜已近在指尖。', pause: 300 },
      { speaker: '守灯人', portrait: 'lantern-keeper', side: 'left', mood: 'lamp', text: '把高阶闯塔、洞天核与香火攒下的「道韵」拿出来。在这里织入一道法则，再去实战或闭关触发一次印证真法，整套战斗与挂机规则都会为你改写。' },
    ],
    onboarding: {
      mechanic: '天道法则与真法印证',
      firstStep: '消耗道韵领悟并装入第一道法则，触发 1 次即可升级为生效真法。',
      payoff: '规则级增伤与离线/扫荡倍增',
      ctaLabel: '领悟法则',
    },
  },

  beat_mahayana_ascension: {
    id: 'beat_mahayana_ascension',
    title: '九霄叩门 · 太初飞升',
    subtitle: '大乘圆满 · 纪元传承与无尽深渊',
    mood: 'rain',
    beats: [
      { text: '九重天门压顶，残雷在云海深处翻滚。你翻到《长生录》最后几页，墨迹已浸透万重山河。', pause: 320 },
      { speaker: '老陈', portrait: 'keeper', side: 'left', mood: 'lamp', text: '凡间这一轮你走到底了。选好要带进下一纪元的传家法宝，撑过九霄仙劫，去看看墙外那片无尽混沌深渊吧。' },
    ],
    onboarding: {
      mechanic: '九霄飞升与仙源',
      firstStep: '选定纪元传承，备齐护法后点【引九霄仙劫】飞升太初真仙。',
      payoff: '解锁仙源天赋与无尽深渊',
      ctaLabel: '叩响仙门',
    },
  },
};
