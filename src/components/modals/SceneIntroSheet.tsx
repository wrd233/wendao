import {
  Compass, Flame, Gem, Grid2X2, Landmark, Leaf, Mountain, RotateCcw, ScrollText,
  Shield, Sparkles, Star, Sword, UsersRound, Wind, Zap, type LucideIcon,
} from 'lucide-react';
import { SCENE_LORE, type LoreIcon } from '../../data/lore';
import type { SceneIntroId } from '../../types/game';
import { SCENE_ART } from '../layout/SceneUi';
import { CueText } from '../visuals/CueText';
import { InkSheet } from './InkSheet';

const ICONS: Record<LoreIcon, LucideIcon> = {
  wind: Wind, spark: Sparkles, sword: Sword, shield: Shield, leaf: Leaf, grid: Grid2X2,
  flame: Flame, gem: Gem, route: Compass, people: UsersRound, peak: Mountain,
  lightning: Zap, star: Star, cycle: RotateCcw, gate: Landmark, scroll: ScrollText,
};

const STEP_NUMS = ['壹', '贰', '叁'] as const;

export function SceneIntroSheet({ scene, firstVisit = false, onClose }: {
  scene: SceneIntroId;
  firstVisit?: boolean;
  onClose: () => void;
}) {
  const lore = SCENE_LORE[scene];
  const stepsList = (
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
              {lead && <strong>{lead}</strong>}
              <span><CueText text={body} /></span>
            </div>
            <em className="scene-intro-step-num" aria-hidden="true">{STEP_NUMS[index]}</em>
          </li>
        );
      })}
    </ol>
  );

  return (
    <InkSheet id={`${scene}:intro`} title={lore.name} eyebrow={firstVisit ? '初见开卷' : '玩法速查'} onClose={onClose}>
      {firstVisit ? (
        <>
          <figure className="scene-intro-art">
            <img src={SCENE_ART[scene]} alt="" aria-hidden="true" className="scene-intro-bg" />
            <div className="scene-intro-vignette" aria-hidden="true" />
            <figcaption>{lore.verse}</figcaption>
          </figure>
          {stepsList}
          <button type="button" className="ink-primary scene-intro-enter" onClick={onClose}>踏入此境</button>
        </>
      ) : (
        <>
          <section className="scene-guide-section" aria-label="核心作用">
            <h3>核心作用</h3>
            <p className="scene-guide-role"><CueText text={lore.role} /></p>
          </section>
          {scene === 'gear' && <p>印文为凡、灵、玄、天四品。座上亮星为星级，月外光弧为器灵等阶。点兵器鉴兵，试换只预览，换上后生效。</p>}
          {scene === 'cave' && <p>暖光标地眼。器下金菱每满三次升阶添一枚。观阵时顺箭头看受益方，实线相生、断线相克、金线共鸣。点建筑查看邻格贡献。</p>}
          <section className="scene-guide-section" aria-label="三步上手">
            <h3>三步上手</h3>
            {stepsList}
          </section>
          <section className="scene-guide-section" aria-label="避坑与进阶">
            <h3>避坑与进阶</h3>
            <ul className="sheet-list scene-guide-tips">
              {lore.tips.map((tip) => (
                <li key={tip}><CueText text={tip} /></li>
              ))}
              {lore.keyboard && <li className="scene-guide-keys">{lore.keyboard}</li>}
            </ul>
          </section>
          <button type="button" className="ink-primary scene-intro-enter" onClick={onClose}>收卷</button>
        </>
      )}
    </InkSheet>
  );
}
