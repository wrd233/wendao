import type { DisclosureNodeId } from '../fiveDomainsContract'

// Permission still comes from disclosureEngine. These are only appearance edges.
export const INVITATION_FLOORS = {
  core_tower_cultivation: 0, star_call_altar: 10, gear_form_compare: 15,
  world_boss_1: 100, nascent_clones: 250, mahayana_ascension: 600,
} as const satisfies Partial<Record<DisclosureNodeId, number>>
export type InvitationId = keyof typeof INVITATION_FLOORS
export const INVITATIONS = Object.keys(INVITATION_FLOORS) as InvitationId[]
export const ACTIVE_GAP = 900_000, ROLLING_HOUR = 3_600_000, ROLLING_CAP = 3
