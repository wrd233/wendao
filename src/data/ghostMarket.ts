export type GhostForm = 'sword' | 'ding' | 'slip' | 'seed' | 'star' | 'map';
export type GhostQuality = 'true' | 'fake' | 'flawed' | 'legend';
type Reading = readonly [vein: string, inscription: string, identity: string, verse: string, product: string];

export interface Mask {
  form: GhostForm;
  name: string;
  rumor: string;
  surface: string;
  codex: string;
  reading: Record<GhostQuality, Reading>;
  // 暗拍同器形另藏重宝；两种身价共用一个底价，不让标价泄底。
  auction: Record<'true' | 'legend', readonly [identity: string, product: string, verse: string]>;
}

// 器形是摊主所言，落袋的是器中可以取用的那一件。报价始终取真品的常市价。
export const GHOST_LOTS: readonly Mask[] = [
  {
    form: 'sword', name: '听雨残锋', rumor: '巷口捞来的半截剑，下雨天会叫。', surface: '灯过剑脊，细线长三寸。', codex: 'codex_curio_sword_rubbing',
    reading: {
      true: ['雨声从缺口里来。', '旧刻连作剑阁的檐铃。', '听风剑阁拓', '折剑枕苔三十雨，一声犹叩旧山门。', 'blueprint:wind_bell_pavilion'],
      fake: ['铁锈沾指，刃里无声。', '三寸雷纹，一笔朱漆。', '朱漆瓦刀', '昨夜桥头裁伞骨，今朝也敢称干将。', 'seed:crimson_ginseng'],
      flawed: ['裂口有雷，却已走散。', '断处只余一页听松剑诀。', '半阕听松铭', '雨里双飞燕，一翅落孤舟。', 'scroll:tech_wind_edge'],
      legend: ['细线拒光，剑意反照。', '鞘里藏鞘，内刻温剑古法。', '藏玉剑髓', '不见持剑人，空池养明月。', 'blueprint:jade_temper_pool'],
    },
    auction: { true: ['百步回锋图', 'blueprint:sword_corridor', '长廊百步无人迹，夜夜青锋自往还。'], legend: ['雷池问剑图', 'blueprint:thunder_hall', '从来剑底藏雷雨，今日开门借九霄。'] },
  },
  {
    form: 'ding', name: '抱灰小鼎', rumor: '熬过七年苦药，唯有这撮灰是甜的。', surface: '一足熏黑，腹中尚有余温。', codex: 'codex_curio_red_elixir',
    reading: {
      true: ['余火先冷后麻。', '鼎腹凝着霜雷的丹衣。', '霜雷旧蜕', '霜落寒砧白，雷藏一粒青。', 'pill:frost_thunder_pill'],
      fake: ['甜气只在鼎沿。', '抹的麦糖，底下是锅灰。', '糖衣茶铫', '不是丹砂留客醉，隔篱正好卖糖人。', 'seed:crimson_ginseng'],
      flawed: ['丹衣漏气，药香已薄。', '鼎耳尚存两枚赤血参种。', '漏火参囊', '半炉成宿烬，两粒待春泥。', 'seed:crimson_ginseng'],
      legend: ['灰冷，香却绕过指尖。', '三重蜡封，藏着一梦。', '梦还丹匣', '当时煎药人，犹在梦中坐。', 'pill:hidden_reverie_pill'],
    },
    auction: { true: ['丹客遗筹', 'curio:merchant_weights', '归舟不问丹多少，分与寒江一秤星。'], legend: ['七转丹心', 'star-core:alchemy_core', '借来星子七分火，炼作人间一寸春。'] },
  },
  {
    form: 'slip', name: '问潮玉简', rumor: '摆渡人说，字要在落潮时读。', surface: '两行细篆，中隔一道水痕。', codex: 'codex_tech_earth_manual',
    reading: {
      true: ['水痕随潮退，字脚未动。', '倒读正合镇魂碑阵。', '伏涛碑记', '潮头千尺雪，到此寂无声。', 'blueprint:soul_stele'],
      fake: ['字脚一齐向下淌。', '墨还没干，末行是酒钱。', '酒家欠帖', '两瓮桃花债，劳君记到今。', 'seed:crimson_ginseng'],
      flawed: ['前半沉稳，后半哑了。', '玉简已传过道，只余土诀残文。', '断流残章', '前人携意去，留字镇江心。', 'scroll:tech_earth_manual'],
      legend: ['潮去潮来，字多一行。', '背面藏着传功石的阵眼。', '潮生阵枢', '一字沉江底，千山应水声。', 'blueprint:aura_monolith'],
    },
    auction: { true: ['江平码', 'curio:merchant_weights', '过尽千帆分两岸，一枚铜权称江平。'], legend: ['沉江库契', 'curio:old_vault_key', '旧锁沉江三百载，今宵还待一人开。'] },
  },
  {
    form: 'seed', name: '隔岁莲子', rumor: '有人在北岸莲滩，拾过会结霜的种。', surface: '乌衣微皱，托在掌心生凉。', codex: 'codex_herb_nether_lotus',
    reading: {
      true: ['凉意循着芽眼入掌。', '莲衣包兰，兰心有露。', '兰胎莲蜕', '寄身莲叶下，含露候春深。', 'seed:jade_dew_orchid'],
      fake: ['浸了井水，冷在壳上。', '黑豆染漆，洗洗能熬粥。', '北岸乌豆', '本该锅里见，缘何上玉盘。', 'seed:crimson_ginseng'],
      flawed: ['内芽折了，外种无伤。', '夹缝里剩下赤血参种。', '双生参子', '折芽嫌夜短，别有一枝春。', 'seed:crimson_ginseng'],
      legend: ['脐眼吞灯，露凝成紫。', '毒脉九重，正是九幽莲胎。', '幽池莲胎', '种向幽泉底，开时月也黑。', 'seed:nether_lotus'],
    },
    auction: { true: ['莲衣藏珠', 'star-core:fortune_core', '莲衣剥尽秋江白，掌上犹留一颗星。'], legend: ['枯荣并蒂阵', 'blueprint:taiji_pool', '半池花落半池开，来岁春风不必催。'] },
  },
  {
    form: 'star', name: '漏夜星丸', rumor: '卖星的人，从不肯在晴夜抬头。', surface: '青黑一粒，照见两点白芒。', codex: 'codex_core_sword_core',
    reading: {
      true: ['两点先后明灭，脉如丹息。', '外是星铁，内有破境真丹。', '星衣破障丸', '摘得银河一寸光，为君照破旧关山。', 'pill:star_breakthrough_pill'],
      fake: ['白芒跟着灯芯走。', '两点鱼鳞贴在泥丸上。', '泥里双星', '昨宵河里鲫，今日斗中星。', 'seed:crimson_ginseng'],
      flawed: ['余芒收在一道细缝里。', '星核已空，缝里藏着莲种。', '陨星莲房', '星落不归天，春生水面圆。', 'seed:ancient_star_lotus'],
      legend: ['星芒向里照，露出七处刻痕。', '二十八宿之下，另起一座观星台。', '北斗天阶', '踏尽天边七级阶，星河低过手中杯。', 'blueprint:celestial_observatory'],
    },
    auction: { true: ['藏金宿', 'star-core:fortune_core', '星星似小钱，散在万顷田。'], legend: ['天河心宿', 'star-core:constellation_core', '一宿遥应万宿明，照见扁舟在画屏。'] },
  },
  {
    form: 'map', name: '无桥残图', rumor: '图上少一座桥，水中却有倒影。', surface: '半张旧绢，岸边一圈淡墨。', codex: 'codex_tech_formation',
    reading: {
      true: ['墨线围铜，地气只进不出。', '那道桥影是聚宝盆的盆沿。', '聚泉图', '一江入寸盏，不渡旧行人。', 'blueprint:treasure_basin'],
      fake: ['把纸翻过来，墨色竟更新。', '旧账裱反了，桥是算筹。', '河鲜价目', '小虾三文半，大桥不值钱。', 'seed:crimson_ginseng'],
      flawed: ['阵眼已缺，土脉尚存。', '绢边记着半卷土诀。', '断桥地书', '断桥分两岸，泥上有前文。', 'scroll:tech_earth_manual'],
      legend: ['落水处隐隐有雷声。', '桥背刻着引雷阁全图。', '雷过石梁图', '画里不见桥，桥头惊蛰早。', 'blueprint:thunder_pavilion'],
    },
    auction: { true: ['九霄渡引', 'blueprint:thunder_hall', '纸薄能承千里电，雷来不误渡江人。'], legend: ['阴阳两岸', 'blueprint:taiji_pool', '一桥连两岸，桥下日月生。'] },
  },
];

export const GHOST_SELLERS = [
  { name: '瞎眼程', hello: '你看货，我听你心跳。', yield: '好耳力。再低，我可要听船钱了。', last: '行，算你替我掌过一回眼。', refuse: '听不见，听不见。收摊！' },
  { name: '缝雾娘', hello: '只看一眼，雾可就散了。', yield: '针脚也给你瞧出来了，少收些。', last: '罢了，给我留根穿针的线。', refuse: '再拆一针，这买卖就散啦。' },
  { name: '温半两', hello: '舍半两酒，结一回缘。', yield: '这话不假。能不能留口酒钱？', last: '你赢。余下的我兑水喝。', refuse: '连碗都端走？不卖，吃酒去。' },
  { name: '柳听潮', hello: '潮走货就走，别叫江水替你挑。', yield: '有眼力。船已离岸，可敢再谈？', last: '留你个渡口，往后还来。', refuse: '这一桨下去，咱们两清。' },
];

export const GHOST_BIDDERS = [
  { name: '横刀客', quote: '押上这趟镖银，够不够？', again: '桥窄。你我果然又碰上了。', grudge: '今日让道，下回可别走独木桥。' },
  { name: '白鹭庵主', quote: '庵前少一盏灯，我肯多给。', again: '还要拿威风压我这盏灯么？', grudge: '好个威风。庵里从此不为你点灯。' },
  { name: '鹤衣童子', quote: '师父说，茶钱不许动。', again: '师父，正是这个人！', grudge: '我认得你的气息，师父也会认得。' },
  { name: '北岸钱九', quote: '小舟压得低，船底是现银。', again: '旧账且搁下，今日只论价。', grudge: '北岸的船，多半识我的旗号。' },
];
