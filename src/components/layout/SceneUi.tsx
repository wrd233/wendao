import { createContext, useContext, type ReactNode } from 'react';
import type { QuestRoute } from '../../engine/questEngine';
import type { SceneSheet } from './sceneRouting';

interface SceneUi {
  sheet: SceneSheet | null;
  guide: QuestRoute | null;
  openSheet: (sheet: SceneSheet) => void;
  closeSheet: () => void;
}

export const SceneUiContext = createContext<SceneUi | null>(null);

export function useSceneUi() {
  const value = useContext(SceneUiContext);
  if (!value) throw new Error('Scene UI provider is missing');
  return value;
}

export function SceneFrame({ variant, title, status, children, tools }: {
  variant: string;
  title: string;
  status?: ReactNode;
  children: ReactNode;
  tools?: ReactNode;
}) {
  return (
    <section className="game-scene" data-scene={variant} aria-label={title}>
      <header className="scene-heading"><h2>{title}</h2>{status && <div className="scene-status">{status}</div>}</header>
      <div className="scene-stage">{children}</div>
      {tools && <div className="scene-tools">{tools}</div>}
    </section>
  );
}
