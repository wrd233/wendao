import { createContext, useContext, type ReactNode } from 'react';
import { isSceneIntroId } from '../../data/lore';
import { SYSTEM_GUIDES } from '../../data/systemGuides';
import type { SystemId } from '../../types/game';
import type { QuestRoute } from '../../engine/questEngine';
import { TermText } from '../glossary/TermText';
import { SceneBackdrop } from '../visuals/SceneBackdrop';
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
  variant: SystemId | 'ascension';
  title: string;
  status?: ReactNode;
  children: ReactNode;
  tools?: ReactNode;
}) {
  const { openSheet } = useSceneUi();
  const systemKey: SystemId = variant === 'ascension' ? 'prestige' : variant;
  const guideSegments = SYSTEM_GUIDES[systemKey];

  return (
    <section className="game-scene" data-scene={variant} aria-label={title}>
      <header className="scene-header">
        <div className="scene-heading">
          <div className="scene-title">
            <h2>{title}</h2>
            {isSceneIntroId(systemKey) && <button type="button" className="scene-intro-seal" onClick={() => openSheet(`${systemKey}:intro`)}
              aria-label={`重温${title}开卷`} title="重温开卷"><span aria-hidden="true">?</span></button>}
          </div>
          {status && <div className="scene-status">{status}</div>}
        </div>
        {guideSegments && (
          <p className="scene-guide-plaque" aria-label="系统协作说明">
            {guideSegments.map((segment, index) => (
              segment.tone ? (
                <strong key={index} className={`guide-tone-${segment.tone}`}>
                  <TermText text={segment.text} />
                </strong>
              ) : (
                <span key={index}><TermText text={segment.text} /></span>
              )
            ))}
          </p>
        )}
      </header>
      <div className="scene-stage"><SceneBackdrop scene={variant} />{children}</div>
      {tools && <div className="scene-tools">{tools}</div>}
    </section>
  );
}
