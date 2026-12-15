// Keep the three manuscripts out of the cabinet and the first screen.
// Read the exact UTF-8 text checked by tiandao/validate.mjs, not a bundled
// object with duplicate keys or unusual number spellings already discarded.
export const BUILTIN_ARCS = [
  {
    id: 'night-ferry', title: '夜渡旧债', cover: 'rain', count: 6,
    teaser: '十张船票，一船空座。今夜偏不许渡人。',
    load: async () => (await import('./night-ferry.json?raw')).default,
  },
  {
    id: 'pine-furnace', title: '松炉假方', cover: 'incense', count: 5,
    teaser: '北岸出了两张同名的方子。假的那张，谁也舍不得烧。',
    load: async () => (await import('./pine-furnace.json?raw')).default,
  },
  {
    id: 'second-lamp', title: '隔世一灯', cover: 'snow', count: 6,
    teaser: '山脚有家糊灯铺，肯接来世的生意。',
    load: async () => (await import('./second-lamp.json?raw')).default,
  },
] as const;
