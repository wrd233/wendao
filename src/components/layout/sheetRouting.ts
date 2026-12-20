import { ODDITY_SLOT_INDEX } from '../../data/bazaar';
import type { QuestRoute } from '../../engine/questEngine';
import type { SystemId } from '../../types/game';

export type SceneSheet = `${SystemId | 'shell'}:${string}`;

/** The scene owns its detail surfaces. Quest anchors stay stable across layouts. */
export function sheetForGuide({ system, anchor }: QuestRoute): SceneSheet | null {
  switch (system) {
    case 'meridian':
      if (anchor === 'meridian-overclock') return 'meridian:overclock';
      return anchor === 'meridian-routes' ? 'meridian:map' : null;
    case 'cave':
      if (anchor === 'pocket-seal' || anchor === 'pocket-prepare') return 'cave:pocket';
      if (anchor === 'cave-layout') return 'cave:layout';
      if (anchor === 'cave-expansion') return 'cave:expansion';
      if (anchor === 'cave-wonders') return 'cave:wonders';
      if (anchor.startsWith('pocket-place-')) return `cave:pocket-core:${anchor.slice('pocket-place-'.length)}`;
      if (anchor.startsWith('cave-building-')) return `cave:building:${anchor.slice('cave-building-'.length)}`;
      if (anchor.startsWith('cave-seed-')) return `cave:seed:${anchor.slice('cave-seed-'.length)}`;
      return null;
    case 'combat':
      return anchor === 'tower-insight' || anchor.startsWith('kit-compare-') ? 'combat:prepare' : null;
    case 'gear':
      if (anchor === 'sword-arts' || anchor === 'sword-spirits' || anchor === 'sword-scrolls' || anchor === 'sword-tomb') {
        return `gear:${anchor}`;
      }
      if (anchor.startsWith('loot-relic-')) return `gear:relic:${anchor.slice('loot-relic-'.length)}`;
      return anchor.startsWith('gear-technique-') ? `gear:technique:${anchor.slice('gear-technique-'.length)}` : null;
    case 'alchemy':
      if (anchor === 'furnace-fierce') return 'alchemy:settings';
      if (anchor === 'furnace-ingredients') return 'alchemy:recipes';
      if (anchor === 'alchemy-experiment') return 'alchemy:experiment';
      if (anchor === 'alchemy-clues') return 'alchemy:clues';
      if (anchor === 'alchemy-fires') return 'alchemy:fires';
      if (anchor === 'alchemy-pills') return 'alchemy:pills';
      if (anchor === 'alchemy-battle-0') return 'alchemy:battle:0';
      return null;
    case 'market':
      if (anchor === 'market-oddity') return `market:slot:${ODDITY_SLOT_INDEX}`;
      return anchor === 'market-reserve' ? 'market:reserve' : null;
    case 'codex':
      if (anchor === 'codex-synergies') return 'codex:synergies';
      if (anchor === 'codex-resonances') return 'codex:resonances';
      return anchor === 'codex-milestones' ? 'codex:milestones' : null;
    case 'talents':
      return anchor === 'talents-cores' ? 'talents:cores' : null;
    case 'clones':
      if (anchor === 'clone-notices' || anchor === 'journey-letter' || anchor === 'clone-rescue') return 'clones:letters';
      return anchor.startsWith('clone-job-') ? `clones:job:${anchor.slice('clone-job-'.length)}` : null;
    case 'sect':
      if (anchor === 'sect-defense') return 'sect:defense';
      if (anchor === 'sect-recruit' || anchor === 'sect-disciples') return 'sect:disciples';
      if (anchor === 'sect-first-job') return 'sect:first-disciple';
      if (anchor === 'sect-tournament') return 'sect:tournament';
      if (anchor === 'sect-legacy') return 'sect:legacy';
      if (anchor.startsWith('sect-disciple-')) return `sect:disciple:${anchor.slice('sect-disciple-'.length)}`;
      if (anchor.startsWith('sect-vein-')) return `sect:vein:${anchor.slice('sect-vein-'.length)}`;
      return anchor === 'sect-manifest' ? 'sect:expedition' : null;
    case 'refining':
      return anchor === 'refine-start' ? 'refining:payment' : null;
    case 'laws':
      return anchor === 'law-essence' ? 'laws:income' :
        anchor.startsWith('law-weave-') ? `laws:seal:${anchor.slice('law-weave-'.length)}` : null;
    case 'prestige':
      if (anchor === 'rebirth-preview') return 'prestige:preview';
      if (anchor === 'ascend-ranks') return 'prestige:ascension:ranks';
      return anchor === 'ascend-start' ? 'prestige:ascension:start' : anchor.startsWith('immortal-talent-')
        ? `prestige:ascension:talent:${anchor.slice('immortal-talent-'.length)}` : null;
    default:
      return null;
  }
}

export function sheetBelongsToScene(sheet: SceneSheet | null, active: SystemId): boolean {
  return !!sheet && (sheet.startsWith('shell:') || sheet.startsWith(`${active}:`));
}
