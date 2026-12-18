// Existing import surface; only eager grants/combat facts stay with the world. Player-facing reads resolve at their scene.
export * from './natalCraft/growth/legacyRules';
export { isActiveNatalWeapon,gearFocusSummary } from './natalCraft/growth/workshopReads.ts?scene';
