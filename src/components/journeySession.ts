import { createJourneyGuide } from '../engine/journeyGuidance/guide';
import { useWorldStore } from '../store/worldStore';
// The guide invalidates bound gestures on epoch and lifetime changes.
export const journey = createJourneyGuide(useWorldStore.getState);
