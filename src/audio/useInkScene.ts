import { useEffect } from 'react';
import { inkSynth } from './inkSynth';
import type { InkScene } from './inkTypes';

const rank = { base: 0, foreground: 1, dialogue: 2 } as const;
type Layer = keyof typeof rank;
type Voice = { scene: InkScene; layer: Layer; duck: boolean };
const voices = new Set<Voice>();
let queued = false;
let heard: InkScene = 'mountain';
let quiet = false;

// React may mount a child before its parent, or replace an entire stage in
// one commit. Publish only the final mix; never fade through a phantom scene.
function schedule() {
  if (queued) return;
  queued = true;
  queueMicrotask(() => {
    queued = false;
    let top: Voice | undefined;
    let duck = false;
    for (const voice of voices) {
      if (!top || rank[voice.layer] >= rank[top.layer]) top = voice;
      duck ||= voice.duck;
    }
    const next = top?.scene ?? 'mountain';
    if (next !== heard) inkSynth.setScene(heard = next);
    if (quiet !== duck) inkSynth.setDialogue(quiet = duck);
  });
}

export function enterInkScene(scene: InkScene, layer: Layer, duck = layer === 'dialogue') {
  const voice = { scene, layer, duck };
  voices.add(voice);
  schedule();
  return () => { if (voices.delete(voice)) schedule(); };
}

export function useInkScene(scene: InkScene | null, layer: Layer = 'foreground', duck = layer === 'dialogue') {
  useEffect(() => scene ? enterInkScene(scene, layer, duck) : undefined, [scene, layer, duck]);
}
