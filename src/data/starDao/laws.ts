import { LAW_MAP } from '../laws';

// 只换星穹与手记的题签。旧名「时印双账」和原有法则编号仍留在存档、图鉴与主线中。
export function lawName(id: string) {
  return id === 'mirror_imprint' ? '时印重光' : LAW_MAP[id]?.name ?? '无名星';
}

type StarSeal = {
  mark: string;
  system: string;
  line: string;
};

export const LAW_SEALS: Readonly<Record<string, StarSeal>> = {
  reverse_venom: { mark: '逆毒', system: '丹房 · 毒爆', line: '服丹留下的毒，也能养住下一式神通。' },
  inverted_elements: { mark: '倒悬', system: '洞府 · 五行', line: '从前水克火的地方，如今两气相扶。' },
  double_pupil: { mark: '重瞳', system: '锁妖塔 · 飞剑', line: '飞剑过处，旧伤上再落一道剑痕。' },
  sumeru_wheel: { mark: '岁轮', system: '闭关 · 凝露', line: '多留半日春光，满溢的灵气也多凝几滴。' },
  incense_mandate: { mark: '香火', system: '宗门 · 护宗合击', line: '弟子合力的一击，能引星光与天雷同落。' },
  wall_word: { mark: '破壁', system: '锁妖塔 · 深渊', line: '透过那一层硬甲，剑锋才落到实处。' },
  emerald_rebirth: { mark: '返生', system: '洞府 · 灵田', line: '一畦药熟，原株旁又生出一株。' },
  return_journey: { mark: '归途', system: '分身 · 游历', line: '归人袖里多一枝莲，信匣满了也带得回。' },
  astral_echo: { mark: '星轨', system: '锁妖塔 · 论道', line: '第一道光落定，余光又照见一人。' },
  thunder_reprise: { mark: '返照', system: '锁妖塔 · 神通', line: '雷落在几人身上，就有几缕余电归掌。' },
  mirror_imprint: { mark: '时印', system: '闭关 · 塔影', line: '沿着拓下的塔影，多走一趟旧路。' },
  life_guard: { mark: '护命', system: '锁妖塔 · 护身', line: '留一手神通，能在绝处换一息。' },
};
