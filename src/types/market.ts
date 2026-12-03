import type { DaoClueSource } from './game';
export type MarketRarity = 'common' | 'rare' | 'epic' | 'mythic';
export type TreasureKind = 'relic' | 'technique';
export type TreasureCurrency = 'token' | 'stones';
export type BazaarPayment = 'stones' | 'spirit';
export type BazaarCategory = 'seed' | 'pill' | 'scroll' | 'technique' | 'token' | 'codex' | 'blueprint' | 'curated' | 'spirit-fire' | 'reforge-stone' | 'relic-blank' | 'curio' | 'star-core';

export interface BazaarSlot {
  productId: string;
  category: BazaarCategory;
  rarity: MarketRarity;
  price: number;
  discount: number;
  bonusCopy: boolean;
  locked: boolean;
  sold: boolean;
}

export interface BazaarState {
  slots: BazaarSlot[];
  oddity?: { slot: BazaarSlot; expiresAt: number; clueSource?: DaoClueSource };
  rerollCount: number;
  freeRerolls: number;
  seeds: Record<string, number>;
  scrolls: Record<string, number>;
  blueprints: Record<string, number>; // 首份解锁建造，复本增加对应建筑产出
}

export interface GachaState {
  pityEpic: number;
  pityMythic: number;
  totalDraws: number;
  heavenShards: number;
  upRelicId: string | null;
  upTechniqueId: string | null;
  upMissRelic: number;
  upMissTechnique: number;
}

export interface DrawResultItem {
  itemId: string;
  kind: TreasureKind;
  rarity: MarketRarity;
  isNew: boolean;
  fromStar: number;
  toStar: number;
  shardsGained: number;
  recalled: boolean;
  brokePhantom: boolean;
  fromRefine: number;
  toRefine: number;
  onTarget?: true;
}

export interface CuratedPick {
  optionIds: [string, string, string];
}
