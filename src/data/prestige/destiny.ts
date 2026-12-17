function reading(mark: string, line: string, first: string, second?: string) {
  // Set the front of a narrow slip by whole benefits. Drawers use the same
  // words as one sentence, rather than a second set of numerical claims.
  const verses = second ? [first, second] : [first];
  return { mark, line, verses, effect: verses.join('，') };
}

export const fateReadings: Readonly<Record<string, ReturnType<typeof reading>>> = {
  destiny_toxic_body: reading('蛊', '常服丹药，就让丹毒助你迎敌。',
    '丹毒不碍破境，毒伤 ×2.2'),
  destiny_sword_fetus: reading('剑', '想早登高塔，先养一群飞剑。',
    '飞剑多两柄，飞剑伤害 ×1.5', '暴击率加 15 个百分点'),
  destiny_five_elements: reading('木', '先辟灵田，种药、修行两不误。',
    '灵气产出 ×1.8，灵田长势 +80%'),
  destiny_treasure_hunter: reading('璧', '爱寻古宝，就多走几趟秘境。',
    '秘境寻宝，掉落倍率 ×2'),
  destiny_thunder_body: reading('雷', '以雷淬器，再引雷破阵。',
    '落雷与老祖神通 ×1.65', '引雷用料、入场与护雷神识少三成'),
  destiny_pill_master: reading('丹', '从丹房起家，守炉多收丹。',
    '炼丹速度 ×1.5，神识底蕴 ×1.25', '试药或神识压炉多得一丹'),
  destiny_sect_ancestor: reading('印', '立宗聚香火，常遣分身出门。',
    '香火合击与法相战力 ×1.35', '分身游历省时 25%'),
  destiny_year_walker: reading('晷', '常隔夜回山，借凝露催熟药草。',
    '满效闭关多 6 小时，凝露 ×1.6', '灵田异变率加 8 个百分点'),
};

export function destinyAdvice(id: string) {
  return Object.hasOwn(fateReadings, id) ? fateReadings[id] :
    reading('星', '翻开星签，细看此生因缘。', '此签未有旧注');
}
