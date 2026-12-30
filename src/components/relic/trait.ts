export const trait = (name: string) =>
  (
    ({
      ordinary: '素身',
      stout: '厚节',
      swift: '轻疾',
      'storm-knot': '雷节',
      twin: '双生',
      linger: '留丝',
      reach: '长引',
      anvil: '沉锋',
      lunge: '突进',
      near: '近照',
      far: '远照',
      still: '凝露',
      spray: '散雾',
      pin: '镇钉',
      field: '布阵',
    }) as Record<string, string>
  )[name];
