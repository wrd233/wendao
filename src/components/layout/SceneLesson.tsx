import { useWorldStore } from '../../store/worldStore';
import { Compass, X } from 'lucide-react';
import { CueText } from '../visuals/CueText';
import { SpotlightCoach } from '../swordDeck/SpotlightCoach';
import { useSceneUi } from './SceneUi';
import type { SpotlightRequest } from './useSpotlight';
import './lesson.css';
import { GuidedPractice } from './GuidedPractice';

export default function SceneLesson({
  activeGuide,
  title,
}: {
  activeGuide: SpotlightRequest;
  title: string;
}) {
  const { sheet, followGuide, dismissGuide } = useSceneUi();
  const receiving = useWorldStore(
    (s) =>
      activeGuide.system === 'alchemy' &&
      activeGuide.anchor === 'furnace-start' &&
      !!s.alchemy.batch?.autoWarm,
  );
  if (activeGuide.course)
    return <GuidedPractice key={activeGuide.course} title={title} request={activeGuide} />;
  const canRelocate = !!activeGuide.sheet && sheet !== activeGuide.sheet;
  if (!activeGuide.sheet && activeGuide.anchor)
    return sheet ? null : (
      <SpotlightCoach
        passive
        reveal={activeGuide.anchor==='tower-enter'?'.vt-foe':activeGuide.anchor?.startsWith('meridian-')?'.pulse-read > span':undefined}
        step={'scene-' + activeGuide.anchor}
        title={activeGuide.anchor==="tower-enter"?"入塔后可随时接手":activeGuide.stepHint && activeGuide.stepHint!==activeGuide.hint ? activeGuide.hint : title}
        selector=".guide-spotlight"
        hint={activeGuide.anchor==='tower-enter' ? '推摇杆接手，红弧合拢前极闪。' : receiving ? '先点接火，沿用炉中药。看到金窗再压炉。' : activeGuide.stepHint || activeGuide.hint}
        onSkip={dismissGuide}
      />
    );
  return (
    <div className="scene-guide-banner" role="status" aria-live="polite">
      <Compass size={15} aria-hidden="true" />
      <p className="scene-guide-banner-text">
        <CueText text={activeGuide.stepHint ?? activeGuide.hint} />
      </p>
      <div className="scene-guide-banner-actions">
        {canRelocate && (
          <button
            type="button"
            className="ink-action scene-guide-locate"
            onClick={() => followGuide(activeGuide)}
          >
            定位
          </button>
        )}
        <button
          type="button"
          className="scene-guide-dismiss"
          onClick={dismissGuide}
          aria-label="关闭引路条"
          title="关闭引路条"
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
