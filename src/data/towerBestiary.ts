export const TOWER_BIOMES = {
  verdant: { name: '青冥外域', center: '#263a33', mid: '#192a28', edge: '#0a141a', accent: '#9acc97', ink: '#0a1814', form: 'leaves' },
  forest: { name: '灵雾古林', center: '#244036', mid: '#173129', edge: '#0b181a', accent: '#8bd8bb', ink: '#0b1918', form: 'leaves' },
  iron: { name: '玄铁重甲域', center: '#3d2c28', mid: '#2b2021', edge: '#170f17', accent: '#eb9776', ink: '#1a0f16', form: 'sparks' },
  glaze: { name: '净世琉璃域', center: '#26373b', mid: '#1b2933', edge: '#0e1624', accent: '#edcf8a', ink: '#10202a', form: 'dust' },
  king: { name: '不动明王域', center: '#382932', mid: '#291d28', edge: '#150f1c', accent: '#edab7b', ink: '#1d111c', form: 'sigils' },
  chaos: { name: '太古混沌渊', center: '#2d2845', mid: '#211d37', edge: '#110d20', accent: '#b79de4', ink: '#130e26', form: 'rifts' },
  abyss: { name: '无尽深渊', center: '#1f2b43', mid: '#171d33', edge: '#090e1c', accent: '#8aacdc', ink: '#0d1425', form: 'stars' },
} as const;

export type TowerBiome = keyof typeof TOWER_BIOMES;

export const TOWER_BEASTS = {
  grunt: { name: '巡塔妖卒', radius: 13, vitality: 1, speed: 1, touch: 9, swordFactor: 1, fill: '#252232', stroke: '#a48da8' },
  wolf: { name: '疾影妖狼', radius: 11, vitality: .76, speed: 1.46, touch: 10, swordFactor: 1, fill: '#183330', stroke: '#8bd8bb' },
  shield: { name: '玄甲盾妖', radius: 18, vitality: 1.65, speed: .68, touch: 11, swordFactor: .73, fill: '#362a25', stroke: '#d4b080' },
  archer: { name: '朱焰妖师', radius: 12, vitality: .81, speed: .88, touch: 7, swordFactor: 1, fill: '#43242a', stroke: '#e78b7d' },
  brood: { name: '噬灵蛊母', radius: 16, vitality: 1.1, speed: .82, touch: 9, swordFactor: 1, fill: '#35253f', stroke: '#b79bd6' },
  mite: { name: '噬灵小蛊', radius: 7, vitality: .2, speed: 1.16, touch: 4, swordFactor: 1, fill: '#312241', stroke: '#c4a6d9' },
} as const;

export type TowerBeast = keyof typeof TOWER_BEASTS;

const FORMATIONS: Record<TowerBiome, readonly TowerBeast[]> = {
  verdant: ['grunt', 'wolf', 'grunt', 'archer', 'grunt', 'brood', 'shield'],
  forest: ['wolf', 'archer', 'wolf', 'grunt', 'brood', 'wolf', 'archer'],
  iron: ['shield', 'grunt', 'wolf', 'shield', 'archer', 'brood', 'grunt'],
  glaze: ['archer', 'wolf', 'brood', 'grunt', 'archer', 'shield', 'wolf'],
  king: ['shield', 'brood', 'archer', 'grunt', 'shield', 'wolf', 'archer'],
  chaos: ['brood', 'wolf', 'archer', 'shield', 'brood', 'wolf', 'grunt'],
  abyss: ['wolf', 'shield', 'brood', 'archer', 'wolf', 'archer', 'shield'],
};

export function towerBeastAt(wave: number, spawnIndex: number, biome: TowerBiome): TowerBeast {
  if (wave === 1) return 'grunt';
  if (wave < 5) return spawnIndex % 4 === 2 ? 'wolf' : 'grunt';
  const formation = FORMATIONS[biome];
  return formation[(spawnIndex + wave - 5) % formation.length];
}

const TOWER_KINGS = [
  { name: '玄鳞妖蟒', verse: '蛇眠百载，醒吞一灯。' },
  { name: '赤煞虎王', verse: '松间无月，虎啸有焰。' },
  { name: '伏灯山魈', verse: '拾尽残灯，只照故人骨。' },
  { name: '镇狱玄甲将', verse: '玄甲无主，犹守崩天旧诏。' },
  { name: '吞铁古犀', verse: '嚼尽千兵，犹闻剑鸣。' },
  { name: '赤炉骨君', verse: '炉火熄于昨日，白骨炼至今宵。' },
  { name: '琉璃鸦后', verse: '一羽落尘，万灯俱碎。' },
  { name: '太古劫主', verse: '莲生枯血，佛渡无门。' },
  { name: '镜海蜃仙', verse: '镜中诸仙，皆欠人间一命。' },
  { name: '不动明王', verse: '此身镇天地，寸步不让。' },
  { name: '九幽骨龙', verse: '龙过幽关，长夜起潮。' },
  { name: '镇渊魔主', verse: '仙门落时，吾尚在门内。' },
  { name: '噬星蜮皇', verse: '星火入喉，亦是众生灯。' },
  { name: '渡劫尸仙', verse: '九雷皆过，惟余此骨。' },
  { name: '太古残帝', verse: '朕以残碑，封尽一界。' },
] as const;

export function towerKingAt(wave: number) {
  const index = Math.max(0, Math.floor(wave / 5) - 1);
  const king = TOWER_KINGS[index % TOWER_KINGS.length];
  const rank = Math.floor(index / TOWER_KINGS.length);
  return { name: rank ? `${king.name} · ${rank + 1}重` : king.name, verse: king.verse };
}
