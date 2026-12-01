import {
  Compass, Flame, Gem, Grid2X2, Landmark, Leaf, Mountain, RotateCcw, ScrollText,
  Shield, Sparkles, Star, Sword, UsersRound, Wind, Zap, type LucideIcon,
} from 'lucide-react';
import { SCENE_LORE, type LoreIcon } from '../../data/lore';
import type { SceneIntroId } from '../../types/game';
import { SceneBackdrop } from '../visuals/SceneBackdrop';
import { InkSheet } from './InkSheet';

const ICONS: Record<LoreIcon, LucideIcon> = {
  wind: Wind, spark: Sparkles, sword: Sword, shield: Shield, leaf: Leaf, grid: Grid2X2,
  flame: Flame, gem: Gem, route: Compass, people: UsersRound, peak: Mountain,
  lightning: Zap, star: Star, cycle: RotateCcw, gate: Landmark, scroll: ScrollText,
};

export function SceneIntroSheet({ scene, onClose }: { scene: SceneIntroId; onClose: () => void }) {
  const lore = SCENE_LORE[scene];
  return (
    <InkSheet id={`${scene}:intro`} title={lore.name} eyebrow="初见开卷" onClose={onClose}>
      <figure className="scene-intro-art">
        <SceneBackdrop scene={scene} card />
        <figcaption>{lore.verse}</figcaption>
      </figure>
      <ol className="scene-intro-steps">
        {lore.steps.map(([icon, label]) => {
          const Icon = ICONS[icon];
          return <li key={label}><Icon size={19} aria-hidden="true" /><span>{label}</span></li>;
        })}
      </ol>
      <button className="ink-primary scene-intro-enter" onClick={onClose}>踏入此境</button>
    </InkSheet>
  );
}
