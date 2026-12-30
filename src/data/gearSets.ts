import { catalogue } from "./natalCraft/catalog/runtime25.ts";
type Data = typeof import("./natalCraft/catalog/gearSets");
export const LEGENDARY_EFFECTS = catalogue[7] as Data["LEGENDARY_EFFECTS"];
export const GEAR_SETS = catalogue[8] as Data["GEAR_SETS"];
export type { EquipmentSlot, RelicSlot, EquippedBySlot, LegendaryEffect, GearSetId } from "./natalCraft/catalog/gearSets";
export const RELIC_SLOTS = ["weapon","armor","artifact","ornament"] as const; export const EQUIPMENT_SLOTS=[...RELIC_SLOTS,"natal"] as const;
export const GEAR_SET_PIECES: Data["GEAR_SET_PIECES"] = GEAR_SETS.flatMap(set=>set.pieces.map(([id,name,effect,existing],i)=>({id,name,effect,existing,slot:RELIC_SLOTS[i],setId:set.id,stat:set.stat,value:set.value,wave:set.wave+i*2,archetype:set.archetype})));
