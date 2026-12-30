import { useState } from 'react';
import type { Student } from '../../engine/chronicle/livesTypes';
import { InkAvgTheatre } from './InkAvgTheatre';
import { parting } from './StoryCues';
import type { Scene } from './StoryRite';

export interface PartingProps {
  scene: Scene;
  speaker: Pick<Student, 'name' | 'persona'>;
  bequest?: string;
  interval: string;
  close: () => void;
}

/** Only the rendering crosses the threshold. Leaving this scene never runs
 * the rebirth command, deals another hand or delivers a second gift. */
export default function StoryParting({ speaker, bequest, interval, close }: PartingProps) {
  const [direction] = useState(() => parting(speaker, bequest, interval));
  return <InkAvgTheatre {...direction} onClose={close} closeLabel="入世" />;
}
