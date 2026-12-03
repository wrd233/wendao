import type { QuestRoute } from '../../engine/questEngine';
import type { SystemId } from '../../types/game';

export type SceneSheet = `${SystemId | 'shell'}:${string}`;

/** The scene owns its detail surfaces. Quest anchors stay stable across layouts. */
export function sheetForGuide({ system, anchor }: QuestRoute): SceneSheet | null {
  switch (system) {
    case 'meridian':
      return anchor.startsWith('meridian-') && anchor !== 'meridian-spirit' ? 'meridian:map' : null;
    case 'cave':
      if (anchor === 'pocket-seal' || anchor === 'pocket-prepare') return 'cave:pocket';
      if (anchor.startsWith('pocket-place-')) return `cave:pocket-core:${anchor.slice('pocket-place-'.length)}`;
      if (anchor.startsWith('cave-building-')) return `cave:building:${anchor.slice('cave-building-'.length)}`;
      if (anchor.startsWith('cave-seed-')) return `cave:seed:${anchor.slice('cave-seed-'.length)}`;
      return null;
    case 'gear':
      return anchor.startsWith('gear-technique-') ? `gear:technique:${anchor.slice('gear-technique-'.length)}` : null;
    case 'alchemy':
      if (anchor === 'furnace-fierce') return 'alchemy:settings';
      if (anchor === 'furnace-ingredients') return 'alchemy:recipes';
      if (anchor === 'alchemy-experiment') return 'alchemy:experiment';
      return null;
    case 'clones':
      if (anchor === 'journey-letter') return 'clones:letters';
      return anchor.startsWith('clone-job-') ? `clones:job:${anchor.slice('clone-job-'.length)}` : null;
    case 'sect':
      if (anchor === 'sect-recruit') return 'sect:disciples';
      if (anchor === 'sect-first-job') return 'sect:first-disciple';
      return anchor === 'sect-manifest' ? 'sect:expedition' : null;
    case 'refining':
      return anchor === 'refine-start' ? 'refining:payment' : null;
    case 'laws':
      return anchor === 'law-essence' ? 'laws:income' :
        anchor.startsWith('law-weave-') ? `laws:seal:${anchor.slice('law-weave-'.length)}` : null;
    case 'prestige':
      return anchor === 'ascend-start' ? 'prestige:ascension:start' : anchor.startsWith('immortal-talent-')
        ? `prestige:ascension:talent:${anchor.slice('immortal-talent-'.length)}` : null;
    default:
      return null;
  }
}

export function sheetBelongsToScene(sheet: SceneSheet | null, active: SystemId): boolean {
  return !!sheet && (sheet.startsWith('shell:') || sheet.startsWith(`${active}:`));
}
