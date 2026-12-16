import type { OmenId, StarSign } from '../../engine/starDao/model';

export const STAR_SIGNS: { id: StarSign; title: string; note: string }[] = [
  { id: 'garden', title: '候露', note: '播种、草长或成熟，早些来信。' },
  { id: 'kiln', title: '听焰', note: '起火、温炉或成丹，早些来信。' },
  { id: 'tower', title: '照塔', note: '入塔、登层或重走旧路，早些来信。' },
];

export const omenLaws: Record<OmenId, readonly string[]> = {
  well: ['sumeru_wheel'],
  garden: ['emerald_rebirth', 'inverted_elements'],
  kiln: ['reverse_venom'],
  tower: ['wall_word', 'life_guard'],
  ferry: ['return_journey', 'incense_mandate'],
  bell: ['thunder_reprise', 'double_pupil'],
  star: ['astral_echo', 'mirror_imprint'],
};

export const counterpart: Record<OmenId, { subject: string; claim: string; unit: string }> = {
  well:   { subject: '岁月凝露', claim: '瓶里的凝露定比此刻多', unit: '滴' },
  garden: { subject: '在畦的药草', claim: '种着草的药畦定比此刻多', unit: '畦' },
  kiln:   { subject: '当世成丹', claim: '丹房定又有一炉成丹', unit: '炉' },
  tower:  { subject: '当世塔路', claim: '塔上定已更进一层', unit: '层' },
  ferry:  { subject: '夜渡当集验过的货', claim: '渡头验过的货定比此刻多', unit: '件' },
  bell:   { subject: '通达的经脉', claim: '周身定又通一穴', unit: '处' },
  star:   { subject: '点亮的星宿', claim: '天上定又亮了一宿', unit: '宿' },
};

/** The water, boats and lamps are local events in the star chart, never a
 * claim about a player's harvest, a victory or an actual market transaction.
 * Each testimony supplies a control that rules out one necessary condition. */
export interface Inquiry {
  prediction: string;
  claim: string;
  doubt: string;
  testimony: string;
  lesson: string;
  leaf: string;
}

export const eclipse: Inquiry = {
  prediction: '旧历圈出的那夜，井水仍会动。',
  claim: '必有月华',
  doubt: '或有地脉暗通',
  testimony: '那夜正逢月食。月色尽了，井水仍按旧历，起了一圈细纹。',
  lesson: '日子留着。至于那一圈水纹，容我另寻来处。',
  leaf: '渡头也有一口井。去看它，别只看水面，还要看缆绳。',
};

export const ferry: Inquiry = {
  prediction: '井水转浑，渡口今夜会涨水。',
  claim: '须渡头先落雨',
  doubt: '上游或已连阴数日',
  testimony: '河水先没了石阶。柳听潮提灯看了看，灯纸还是干的。过了一阵，才落下雨来。',
  lesson: '渡头晴着，也得问一句山里。',
  leaf: '船家还记得，涨水之前，船头朝岸挪了半尺。',
};

export const mooring: Inquiry = {
  prediction: '今夜，渡头的缆绳会早过雨声绷紧。',
  claim: '江上必先起风',
  doubt: '井下或已听见上游的水',
  testimony: '风旗垂着，缆绳先咬进了木桩。又一阵，篷上才响。柳听潮把灯提到了高处。',
  lesson: '一根绳早醒片刻，足够人收回一只脚。',
  leaf: '旧桩有两道勒痕。高的那一道，朝着一条早已改道的河。',
};

export const shoal: Inquiry = {
  prediction: '井沿的水痕一退，千里外的旧汊会露底。',
  claim: '沿岸诸井必一齐干涸',
  doubt: '或是水改了去路',
  testimony: '远方捎来一片河底的白石。支流断了。石上搁过一碗水，是从岸边旧井新汲的。',
  lesson: '千里有相应，也容一井不随。',
  leaf: '陆青禾在白石背面写了两个小字：尚甘。',
};

export const farBank: Inquiry = {
  prediction: '那滴井水收了泥色，远汊的旧桥脚会露出来。',
  claim: '必是整条大河将枯',
  doubt: '或有一支水独自远去',
  testimony: '远汊已断流。信上拓着桥脚的旧字；送信人却是乘着正河的满帆来的。',
  lesson: '一滴水认得自己的归路，不替百川作答。',
  leaf: '照桥脚的字再寻。二十里外，有人头一回往田里引了水。',
};

export const studies: Record<OmenId, Inquiry> = {
  well: {
    prediction: '明晨，井栏内侧会先结一层薄霜。',
    claim: '非要北风灌进来',
    doubt: '或是石缝先凉',
    testimony: '背风的井口盖了苇席。掀开时，席下已有一线白，席上倒暖。',
    lesson: '挡住一面风，才看清石头留住的寒意。',
    leaf: '来年换两块井砖。旧的留在原处，新的放在檐下。',
  },
  garden: {
    prediction: '今夕，畦边第一滴露会留到鸡鸣。',
    claim: '须有树荫护着',
    doubt: '或是叶背藏得住凉',
    testimony: '树下那滴早已落了。空地上，一片卷叶仍捧着水，鸡叫了两声才洒出来。',
    lesson: '明日再看叶形。别把一回相逢写作常理。',
    leaf: '有人用这滴水濡湿了秃笔，替一粒无名的种子写下日子。',
  },
  kiln: {
    prediction: '炉歇之后，瓦缝里还会透一线青。',
    claim: '炉底必留着明火',
    doubt: '或是釉色借了夜光',
    testimony: '炉里只余冷灰。以袖遮住天窗，那线青便退了；移开袖子，又在原处。',
    lesson: '冷炉也有光。下回定火候，不妨再听听炉腹。',
    leaf: '烧窑的老人把同样的青釉，抹在一只盛冷水的碗上。',
  },
  tower: {
    prediction: '檐角的铜鸟会先于塔铃回身。',
    claim: '必是敲钟人上了塔',
    doubt: '或是高处先得风',
    testimony: '塔梯上仍是一层平雪。铜鸟先回过身，半晌，铃才轻轻碰了一下。',
    lesson: '不见人的足迹，也听得到高处的动静。',
    leaf: '鸟尾下垫着一片旧铜，比铃舌薄得多。',
  },
  ferry: {
    prediction: '市散以前，河心会多出一点灯火。',
    claim: '必又来了一条船',
    doubt: '或是岸灯落水，分了影',
    testimony: '艄公收起篙来。岸上一人用手笼住灯，河心那一点也跟着灭了。',
    lesson: '点得清灯火，未必数得清归舟。',
    leaf: '听潮说，迎人时宁可多等一阵，切莫先数灯。',
  },
  bell: {
    prediction: '夜半长钟过后，空檐还会有一声。',
    claim: '须得钟槌再落一次',
    doubt: '或有山谷送声回来',
    testimony: '守钟人将槌横在膝上。余音散尽，檐下果然又有短短一声。',
    lesson: '记下两声之间，够人走几步。',
    leaf: '沿旧路走了七步。第八步，山壁从松梢间露了出来。',
  },
  star: {
    prediction: '斗柄过檐时，井底会少一颗星。',
    claim: '天上必也少了一颗',
    doubt: '或是井栏挡着一角',
    testimony: '俯身数，井底六颗；仰起脸，天上七颗。换到井的另一边，水里又有七颗。',
    lesson: '看不见的那一颗，也许只隔着一步。',
    leaf: '在井边留两个脚印。后来的人，记得两处都站一站。',
  },
};
