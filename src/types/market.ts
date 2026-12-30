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
  // 旧卷没有这两册；首次赴会才记入原来的仙坊存档。
  ghost?: GhostLedger;
  gathering?: GatheringState;
}

export interface GhostReceipt {
  quality: import('../data/ghostMarket').GhostQuality;
  name: string;
  poem: string;
  reward: string;
  paid: number;
  method: 'buy' | 'bid' | 'pressure';
  dialogue: string;
}

export interface GhostGrudge {
  session: number;
  foe: string;
  item: string;
  text: string;
}

export interface GhostDeal {
  inspected?: boolean;
  round?: number;
  closed?: 'lost' | 'refused';
  receipt?: GhostReceipt;
}

/** 只记已发生的事；蒙尘物真身、原价与暗拍出价由当场种子复原。 */
export interface GhostLedger {
  session: number;
  seed: number;
  realm: number;
  deals: Record<number, GhostDeal>;
  grudges: GhostGrudge[];
}

export interface GatheringState {
  session: number;
  exchanged: Record<string, string>; // 本场已交割席位及收据
  favor: Record<string, number>;
  invitations: Record<string, number>; // 每位客商最早可赴私藏之约的场次
  embers: number;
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
  optionIds: [string, string, string] | [string, string];
}
