import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import { CheckCircle2, FastForward, Gift, Shield, Sparkles, Swords, Wind } from 'lucide-react';
import {
  STARTER_GUARDIAN_BONUS_TOKENS,
  STARTER_GUARDIAN_CHOICE_IDS,
  type StarterGuardianChoiceId,
} from '../../data/playerLoopContract';
import { GUARDIAN_FACTIONS, GUARDIAN_ROLES, STAR_GUARDIAN_MAP } from '../../data/starGuardians';
import { STARTER_CEREMONY_COPY, STARTER_GUARDIAN_PITCHES } from '../../data/v11StoryCopy';
import { InkDialog } from '../modals/InkDialog';
import { GuardianPortrait } from '../panels/star/GuardianPortrait';
import './playerLoop.css';

export interface StarterGuardianModalProps {
  /** 可选默认高亮的首发护道人（默认武庸或龙公） */
  initialSelectedId?: StarterGuardianChoiceId;
  onPickStarterGuardian: (guardianId: StarterGuardianChoiceId) => void;
  onClose?: () => void;
  /** 默认以 InkDialog 展示；演播台内可设 false 直接内嵌渲染 */
  asDialog?: boolean;
  className?: string;
}

function PitchIcon({ id }: { id: StarterGuardianChoiceId }) {
  switch (id) {
    case 'long_gong':
      return <Shield size={15} aria-hidden="true" />;
    case 'wu_yong':
      return <Wind size={15} aria-hidden="true" />;
    case 'bo_qing':
      return <Swords size={15} aria-hidden="true" />;
  }
}

export function StarterGuardianModal({
  initialSelectedId = 'long_gong',
  onPickStarterGuardian,
  onClose,
  asDialog = true,
  className = '',
}: StarterGuardianModalProps) {
  const [selectedId, setSelectedId] = useState<StarterGuardianChoiceId>(initialSelectedId);
  const [introSkipped, setIntroSkipped] = useState(false);

  const selectedGuardian = STAR_GUARDIAN_MAP[selectedId];
  const selectedPitch = STARTER_GUARDIAN_PITCHES[selectedId];

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const idx = STARTER_GUARDIAN_CHOICE_IDS.indexOf(selectedId);
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedId(STARTER_GUARDIAN_CHOICE_IDS[(idx + 1) % STARTER_GUARDIAN_CHOICE_IDS.length]);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedId(
        STARTER_GUARDIAN_CHOICE_IDS[
          (idx - 1 + STARTER_GUARDIAN_CHOICE_IDS.length) % STARTER_GUARDIAN_CHOICE_IDS.length
        ],
      );
    }
  }

  const body = (
    <div className={`pl-starter ${className}`} data-starter-ceremony>
      {/* 顶部 3 句干脆初见短剧引子（可一键跳过） */}
      {!introSkipped && (
        <section className="pl-starter-intro" data-surface="lacquer" data-starter-intro>
          <div className="pl-starter-intro-head">
            <span className="pl-eyebrow">{STARTER_CEREMONY_COPY.eyebrow}</span>
            <button
              type="button"
              className="pl-skip-btn"
              data-starter-skip-intro
              onClick={() => setIntroSkipped(true)}
            >
              <FastForward size={13} aria-hidden="true" />
              {STARTER_CEREMONY_COPY.skipIntroLabel}
            </button>
          </div>
          <ol className="pl-intro-lines">
            {STARTER_CEREMONY_COPY.introLines.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ol>
        </section>
      )}

      {/* 首领即送 10 张请星令高亮徽章 */}
      <div className="pl-bonus-ribbon" role="note">
        <span className="pl-bonus-icon" aria-hidden="true">
          <Gift size={18} />
        </span>
        <div className="pl-bonus-copy">
          <strong>{STARTER_CEREMONY_COPY.bonusBannerTitle}（×{STARTER_GUARDIAN_BONUS_TOKENS}）</strong>
          <span>{STARTER_CEREMONY_COPY.bonusBannerDesc}</span>
        </div>
        <span className="pl-bonus-pill num-tabular">+{STARTER_GUARDIAN_BONUS_TOKENS} 请星令</span>
      </div>

      {/* 龙公 / 武庸 / 薄青 三张高辨识度立绘自选卡 */}
      <div
        className="pl-starter-grid"
        role="radiogroup"
        aria-label="首发五转护道人三选一"
        onKeyDown={handleKeyDown}
      >
        {STARTER_GUARDIAN_CHOICE_IDS.map((id) => {
          const cfg = STAR_GUARDIAN_MAP[id];
          const pitch = STARTER_GUARDIAN_PITCHES[id];
          const faction = GUARDIAN_FACTIONS[cfg.faction];
          const role = GUARDIAN_ROLES[cfg.role];
          const isSelected = id === selectedId;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              data-starter-choice={id}
              className={`pl-guardian-card ${isSelected ? 'is-selected' : ''}`}
              style={{ '--pl-accent': cfg.combat.color } as CSSProperties}
              onClick={() => setSelectedId(id)}
            >
              <div className="pl-guardian-card-top">
                <span className="pl-hook-badge">
                  <PitchIcon id={id} />
                  {pitch.hookBadge}
                </span>
                <span className="pl-rec-pill">{pitch.recommendLabel}</span>
              </div>

              <div className="pl-guardian-hero-row">
                <GuardianPortrait id={id} rank={0} size="lg" />
                <div className="pl-guardian-ident">
                  <strong className="pl-guardian-name">{cfg.name}</strong>
                  <span className="pl-guardian-sub">
                    {faction.short} · {role.short} · 五转大能
                  </span>
                  <div className="pl-strength-tags">
                    {pitch.strengthTags.map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                </div>
              </div>

              <p className="pl-guardian-pitch">{pitch.pitchLine}</p>

              <div className="pl-guardian-ult">
                <small>招牌大招 · {cfg.ultimateName}</small>
                <span>{cfg.ultimateDesc}</span>
              </div>

              <blockquote className="pl-guardian-quote">「{pitch.joinQuote}」</blockquote>

              <span className={`pl-select-indicator ${isSelected ? 'is-selected' : ''}`}>
                <CheckCircle2 size={14} aria-hidden="true" />
                {isSelected ? '已选中此大能' : '点击选择'}
              </span>
            </button>
          );
        })}
      </div>

      {/* 底部确认领走主按钮 */}
      <footer className="pl-starter-footer">
        <div className="pl-starter-picked-note">
          <span>已选：</span>
          <strong>{selectedGuardian.name}</strong>
          <small>（{selectedPitch.hookBadge} · {selectedPitch.recommendLabel}）</small>
        </div>
        <button
          type="button"
          className="pl-starter-confirm glow-gold-ready"
          data-starter-confirm
          onClick={() => onPickStarterGuardian(selectedId)}
        >
          <Sparkles size={16} aria-hidden="true" />
          {STARTER_CEREMONY_COPY.confirmPrefix}
          {selectedGuardian.name}
          {STARTER_CEREMONY_COPY.confirmSuffix}
        </button>
      </footer>
    </div>
  );

  if (!asDialog) return body;

  return (
    <InkDialog
      title={STARTER_CEREMONY_COPY.title}
      eyebrow={STARTER_CEREMONY_COPY.eyebrow}
      wide
      onClose={onClose}
    >
      <div className="ink-dialog-body">{body}</div>
    </InkDialog>
  );
}
