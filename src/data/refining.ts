import { catalogue } from "./natalCraft/catalog/runtime25.ts";
type Data = typeof import("./natalCraft/catalog/refining");
export const REFINING_TIERS = catalogue[15] as Data["REFINING_TIERS"];
export const INSCRIPTIONS = catalogue[16] as Data["INSCRIPTIONS"];
export type { RefiningTier, InscriptionConfig } from "./natalCraft/catalog/refining";
export const INSCRIPTION_MAP: Data["INSCRIPTION_MAP"]=Object.fromEntries(INSCRIPTIONS.map(x=>[x.id,x]));
export const REFINING_TIER_MAP: Data["REFINING_TIER_MAP"]=Object.fromEntries(REFINING_TIERS.map(x=>[x.id,x]));
