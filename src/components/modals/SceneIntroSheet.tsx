import {
  Compass, Flame, Gem, Grid2X2, Landmark, Leaf, Mountain, RotateCcw, ScrollText,
  Shield, Sparkles, Star, Sword, UsersRound, Wind, Zap, type LucideIcon,
} from 'lucide-react';
import { SCENE_LORE, type LoreIcon } from '../../data/lore';
import type { SceneIntroId } from '../../types/game';
import { SCENE_ART } from '../layout/SceneUi';
import { InkSheet } from './InkSheet';

const ICONS: Record<LoreIcon, LucideIcon> = {
  wind: Wind, spark: Sparkles, sword: Sword, shield: Shield, leaf: Leaf, grid: Grid2X2,
  flame: Flame, gem: Gem, route: Compass, people: UsersRound, peak: Mountain,
  lightning: Zap, star: Star, cycle: RotateCcw, gate: Landmark, scroll: ScrollText,
};

const STEP_NUMS = ['壹', '贰', '叁'] as const;

export function SceneIntroSheet({ scene, onClose }: { scene: SceneIntroId; onClose: () => void }) {
  const lore = SCENE_LORE[scene];
  return (
    <InkSheet id={`${scene}:intro`} title={lore.name} eyebrow="初见开卷" onClose={onClose}>
      <figure className="scene-intro-art">
        <img src={SCENE_ART[scene]} alt="" aria-hidden="true" className="scene-intro-bg" />
        <div className="scene-intro-vignette" aria-hidden="true" />
        <figcaption>{lore.verse}</figcaption>
      </figure>
      <ol className="scene-intro-steps">
        {lore.steps.map(([icon, label], index) => {
          const Icon = ICONS[icon];
          const sep = label.indexOf('：');
          const lead = sep > 0 ? label.slice(0, sep) : null;
          const body = sep > 0 ? label.slice(sep + 1) : label;
          return (
            <li key={label}>
              <span className="scene-intro-step-icon" aria-hidden="true">
                <Icon size={17} />
              </span>
              <div className="scene-intro-step-copy">
                {lead ? (
                  <>
                    <strong>{lead}</strong>
                    <span>{body}</span>
                  </>
                ) : (
                  <span>{body}</span>
                )}
              </div>
              <em className="scene-intro-step-num" aria-hidden="true">{STEP_NUMS[index]}</em>
            </li>
          );
        })}
      </ol>
      <button type="button" className="ink-primary scene-intro-enter" onClick={onClose}>踏入此境</button>
    </InkSheet>
  );
}
