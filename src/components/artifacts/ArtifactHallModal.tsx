import { useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { ArrowUpCircle, Check, Lock, Sparkles, Star } from 'lucide-react';
import {
  ARTIFACT_UPGRADE_CRYSTAL_COST,
  MAX_ARTIFACT_STARS,
  REINCARNATION_ARTIFACTS,
  REINCARNATION_ARTIFACT_MAP,
  type ReincarnationArtifactId,
  type ReincarnationArtifactSpec,
  type ReincarnationArtifactState,
} from '../../data/playerLoopContract';
import {
  ARTIFACT_CEREMONY_COPY,
  ARTIFACT_COLLECTION_BONDS,
  ARTIFACT_STORY_COPY,
  ARTIFACT_TIER_LABELS,
} from '../../data/v11StoryCopy';
import { SilkScroll } from '../system';
import '../../styles/scenes/artifacts.css';
import './artifacts.css';

export interface ArtifactHallModalProps {
  artifactState: ReincarnationArtifactState;
  /** 当前持有的镇世魂晶，用于已拥有神器的 1★→5★ 升星 */
  crystals: number;
  /** auto: 有待选神器自动进 3 选 1 仪式，否则进 9 件常驻图鉴 */
  mode?: 'auto' | 'ceremony' | 'codex';
  onPickArtifact: (id: ReincarnationArtifactId) => void;
  onUpgradeArtifact: (id: ReincarnationArtifactId) => void;
  onClose?: () => void;
  /** 默认以 InkDialog 展示；演播台内可设 false 直接内嵌渲染 */
  asDialog?: boolean;
  className?: string;
}

/** 格式化单件神器 1★~5★ 核心数值变化 */
function formatArtifactStarMetric(spec: ReincarnationArtifactSpec, star: number): string {
  const idx = Math.max(0, Math.min(spec.starValues.length - 1, star - 1));
  const val = spec.starValues[idx];
  switch (spec.id) {
    case 'ten_thousand_swords_box':
      return `旧层伤害 ×${val.toFixed(2).replace(/\.00$/, '.0')}`;
    case 'spring_autumn_mirror':
      return `挂机速度 ×${val.toFixed(1)}`;
    case 'star_myriad_seal':
      return `护道全属性 +${Math.round(val * 100)}%`;
    case 'heaven_palm_bottle':
      return `练功大阵 ×${val.toFixed(2).replace(/0$/, '')}`;
    case 'demon_blood_gourd':
      return `劫池保底 +${val.toFixed(2).replace(/0$/, '')}×`;
    case 'kunlun_forge_anvil':
      return `武器上限 +${Math.round(val)} 级`;
    case 'primordial_dao_stele':
      return `七道经验 ×${val.toFixed(1)}`;
    case 'world_bell':
      return `破机制效率 ×${val.toFixed(1)}`;
    case 'eternal_chronicle':
      return `每件神器 +${Math.round(val * 100)}%`;
  }
}

/** 九件太古神器专属水墨金章矢量图标 */
export function ArtifactGlyph({ id, size = 38 }: { id: ReincarnationArtifactId; size?: number }) {
  switch (id) {
    case 'ten_thousand_swords_box':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
          <rect x="9" y="13" width="22" height="20" rx="3" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="2" />
          <path d="M14 24V7l2-2 2 2v17M20 24V5l2-2 2 2v19M26 24V9l2-2 2 2v15" fill="none" stroke="#fff2c2" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'spring_autumn_mirror':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r="13" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="20" cy="20" r="8" fill="none" stroke="#fff2c2" strokeWidth="1.5" strokeDasharray="3 2" />
          <path d="M20 12v8l5 3" fill="none" stroke="#fff2c2" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'star_myriad_seal':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
          <polygon points="20,5 24,15 35,16 26,23 29,34 20,28 11,34 14,23 5,16 16,15" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="20" cy="20" r="3.2" fill="#fff2c2" />
        </svg>
      );
    case 'heaven_palm_bottle':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
          <path d="M17 7h6v5c4 3 6 7 6 12 0 5-4 9-9 9s-9-4-9-9c0-5 2-9 6-12V7Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2.1" />
          <path d="M20 17c-2.5 3-3 5.5 0 8 3-2.5 2.5-5 0-8Z" fill="#d9fff4" />
        </svg>
      );
    case 'demon_blood_gourd':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
          <path d="M20 7c3.5 0 6 2.4 6 5.4 0 2-1.2 3.6-2.5 4.4 3.5 1.5 6 4.8 6 8.8 0 4.8-4.2 8.4-9.5 8.4s-9.5-3.6-9.5-8.4c0-4 2.5-7.3 6-8.8-1.3-.8-2.5-2.4-2.5-4.4C14 9.4 16.5 7 20 7Z" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="2.1" />
          <path d="M16 17h8" stroke="#ffe599" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'kunlun_forge_anvil':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
          <path d="M6 16h28l-3 6h-5l3 10H11l3-10H9l-3-6Z" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M14 11l6-4 6 4" fill="none" stroke="#fff2c2" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'primordial_dao_stele':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
          <path d="M13 8l7-3 7 3v25H13V8Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M17 14h6M17 19h6M17 24h6M10 33h20" stroke="#e4f4ff" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'world_bell':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
          <path d="M20 7c-5.5 0-9 4.2-9 10.5L8 29h24l-3-11.5C29 11.2 25.5 7 20 7Z" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <circle cx="20" cy="31.5" r="2.6" fill="#fff2c2" />
        </svg>
      );
    case 'eternal_chronicle':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
          <rect x="8" y="9" width="24" height="22" rx="3" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2.1" />
          <path d="M14 9v22M26 9v22M17 16h6M17 22h6" stroke="#fff4d2" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
  }
}

function StarRow({ stars, max = MAX_ARTIFACT_STARS }: { stars: number; max?: number }) {
  return (
    <span className="art-star-row" aria-label={`${stars} 星（满 ${max} 星）`}>
      {Array.from({ length: max }).map((_, idx) => (
        <Star
          key={idx}
          size={13}
          aria-hidden="true"
          className={idx < stars ? 'art-star is-lit' : 'art-star'}
          fill={idx < stars ? 'currentColor' : 'none'}
        />
      ))}
    </span>
  );
}

export function ArtifactHallModal({
  artifactState,
  crystals,
  mode = 'auto',
  onPickArtifact,
  onUpgradeArtifact,
  onClose,
  asDialog = true,
  className = '',
}: ArtifactHallModalProps) {
  const isCeremony =
    mode === 'ceremony' || (mode === 'auto' && artifactState.pendingChoices.length > 0);

  const choices = useMemo<readonly ReincarnationArtifactSpec[]>(() => {
    if (artifactState.pendingChoices.length > 0) {
      return artifactState.pendingChoices
        .map((id) => REINCARNATION_ARTIFACT_MAP[id])
        .filter((x): x is ReincarnationArtifactSpec => Boolean(x));
    }
    return REINCARNATION_ARTIFACTS.slice(0, 3);
  }, [artifactState.pendingChoices]);

  const ownedIds = useMemo(
    () =>
      (Object.keys(artifactState.owned) as ReincarnationArtifactId[]).filter(
        (id) => (artifactState.owned[id] ?? 0) > 0,
      ),
    [artifactState.owned],
  );
  const ownedCount = ownedIds.length;

  const [ceremonySelected, setCeremonySelected] = useState<ReincarnationArtifactId>(
    choices[0]?.id ?? 'ten_thousand_swords_box',
  );
  const [codexSelected, setCodexSelected] = useState<ReincarnationArtifactId>(
    ownedIds[0] ?? REINCARNATION_ARTIFACTS[0].id,
  );

  useEffect(() => {
    if (choices.length > 0 && !choices.some((c) => c.id === ceremonySelected)) {
      setCeremonySelected(choices[0].id);
    }
  }, [choices, ceremonySelected]);

  function handleCeremonyKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (choices.length <= 1) return;
    const idx = choices.findIndex((c) => c.id === ceremonySelected);
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setCeremonySelected(choices[(idx + 1) % choices.length].id);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setCeremonySelected(choices[(idx - 1 + choices.length) % choices.length].id);
    }
  }

  const activeSpec = REINCARNATION_ARTIFACT_MAP[codexSelected] ?? REINCARNATION_ARTIFACTS[0];
  const activeCopy = ARTIFACT_STORY_COPY[activeSpec.id];
  const activeStars = artifactState.owned[activeSpec.id] ?? 0;
  const activeOwned = activeStars > 0;
  const isMaxStar = activeStars >= MAX_ARTIFACT_STARS;
  const upgradeCost =
    activeOwned && !isMaxStar ? ARTIFACT_UPGRADE_CRYSTAL_COST[activeStars] ?? 0 : 0;
  const canUpgrade = activeOwned && !isMaxStar && crystals >= upgradeCost;

  const ceremonyPickedSpec = REINCARNATION_ARTIFACT_MAP[ceremonySelected] ?? choices[0];

  const body = isCeremony ? (
    <div data-ui="v16" data-scene="artifacts" className={`art-ceremony ${className}`} data-artifact-mode="ceremony">
      {/* 墨金裂屏仪式横幅 */}
      <header className="art-ceremony-hero" data-surface="lacquer">
        <svg className="art-crack-svg" viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true">
          <path
            d="M0 78 L112 52 L175 68 L280 28 L352 54 L468 22 L600 48"
            fill="none"
            stroke="#f5c967"
            strokeOpacity="0.45"
            strokeWidth="2.2"
          />
          <path
            d="M175 68 L215 110 M280 28 L296 86 M468 22 L442 94"
            fill="none"
            stroke="#5ad6b0"
            strokeOpacity="0.35"
            strokeWidth="1.5"
          />
        </svg>
        <div className="art-ceremony-hero-inner">
          <span className="art-eyebrow">{ARTIFACT_CEREMONY_COPY.eyebrow}</span>
          <h3>{ARTIFACT_CEREMONY_COPY.ceremonyHeadline}</h3>
          <p>{ARTIFACT_CEREMONY_COPY.ceremonySub}</p>
        </div>
      </header>

      {/* 三枚悬空太古神器自选卡 */}
      <div
        className="art-choice-grid"
        role="radiogroup"
        aria-label="三选一太古神器"
        onKeyDown={handleCeremonyKeyDown}
      >
        {choices.map((spec) => {
          const copy = ARTIFACT_STORY_COPY[spec.id];
          const tier = ARTIFACT_TIER_LABELS[spec.tier];
          const isPicked = spec.id === ceremonySelected;
          return (
            <button
              key={spec.id}
              type="button"
              role="radio"
              aria-checked={isPicked}
              data-artifact-choice={spec.id}
              className={`art-choice-card ${isPicked ? 'is-selected' : ''}`}
              style={{ '--art-color': spec.color } as CSSProperties}
              onClick={() => setCeremonySelected(spec.id)}
            >
              <div className="art-choice-top">
                <span className="art-tier-pill">{tier.badge}</span>
                <span className="art-role-pill">{spec.tag}</span>
              </div>

              <div className="art-glyph-medallion">
                <ArtifactGlyph id={spec.id} size={42} />
              </div>

              <strong className="art-choice-name">{spec.name}</strong>
              <p className="art-choice-quote">「{copy.revealQuote}」</p>

              {/* 1★ vs 5★ 质变对比框 */}
              <div className="art-star-compare">
                <div className="art-star-box is-one">
                  <span>1★ 开局即效</span>
                  <p>{copy.thrill1Star}</p>
                </div>
                <div className="art-star-box is-five">
                  <span>5★ 终极质变</span>
                  <p>{copy.thrill5Star}</p>
                </div>
              </div>

              <span className="art-best-for">{copy.bestFor}</span>
            </button>
          );
        })}
      </div>

      {/* 底部“选定入魂”确认区 */}
      <footer className="art-ceremony-footer">
        <div className="art-ceremony-picked-hint">
          <span>已选中：</span>
          <strong>{ceremonyPickedSpec.name}</strong>
          <small>（1★ 开局即永久生效 · 绝不封印）</small>
        </div>
        <button
          type="button"
          className="art-confirm-btn glow-gold-ready"
          data-artifact-confirm
          onClick={() => onPickArtifact(ceremonyPickedSpec.id)}
        >
          <Sparkles size={16} aria-hidden="true" />
          {ARTIFACT_CEREMONY_COPY.confirmPickLabel}（{ceremonyPickedSpec.name}）
        </button>
      </footer>
    </div>
  ) : (
    <div data-ui="v16" data-scene="artifacts" className={`art-codex ${className}`} data-artifact-mode="codex">
      {/* 顶栏收藏数 + 魂晶余额 */}
      <header className="art-codex-header" data-surface="lacquer">
        <div>
          <span className="art-eyebrow">跨世永久收藏 · 永不封印</span>
          <h3>太古轮回神器图鉴</h3>
          <p>{ARTIFACT_CEREMONY_COPY.codexSubtitle}</p>
        </div>
        <div className="art-codex-counters">
          <div className="art-counter-pill num-tabular">
            <small>已收录</small>
            <strong>{ownedCount} / {REINCARNATION_ARTIFACTS.length} 件</strong>
          </div>
          <div className="art-counter-pill is-crystal num-tabular">
            <small>镇世魂晶</small>
            <strong>{crystals}</strong>
          </div>
        </div>
      </header>

      {/* 3 / 6 / 9 收藏羁绊条 */}
      <section className="art-bonds-strip" aria-label="太古神器收藏羁绊">
        {ARTIFACT_COLLECTION_BONDS.map((bond) => {
          const active = ownedCount >= bond.count;
          const remaining = Math.max(0, bond.count - ownedCount);
          return (
            <div
              key={bond.count}
              data-artifact-bond={bond.count}
              className={`art-bond-pill ${active ? 'is-active' : ''}`}
            >
              <div className="art-bond-head">
                <strong className="num-tabular">{bond.count} 件 · {bond.name}</strong>
                <span>
                  {active ? (
                    <>
                      <Check size={12} aria-hidden="true" />
                      已激活
                    </>
                  ) : (
                    `差 ${remaining} 件`
                  )}
                </span>
              </div>
              <small>{bond.shortBonus}</small>
            </div>
          );
        })}
      </section>

      {/* 9 件神器网格 + 右侧/下方升星详情台 */}
      <div className="art-codex-layout">
        <div className="art-codex-grid" role="listbox" aria-label="九件太古神器" data-local-scroll>
          {REINCARNATION_ARTIFACTS.map((spec) => {
            const stars = artifactState.owned[spec.id] ?? 0;
            const owned = stars > 0;
            const selected = spec.id === activeSpec.id;
            return (
              <button
                key={spec.id}
                type="button"
                role="option"
                aria-selected={selected}
                data-artifact-item={spec.id}
                className={`art-grid-tile ${owned ? 'is-owned' : 'is-unowned'} ${selected ? 'is-selected' : ''}`}
                style={{ '--art-color': spec.color } as CSSProperties}
                onClick={() => setCodexSelected(spec.id)}
              >
                <span className="art-tile-glyph">
                  <ArtifactGlyph id={spec.id} size={30} />
                </span>
                <strong className="art-tile-name">{spec.name}</strong>
                <span className="art-tile-tag">{spec.tag}</span>
                {owned ? (
                  <StarRow stars={stars} />
                ) : (
                  <span className="art-tile-lock">
                    <Lock size={11} aria-hidden="true" />
                    第 {spec.minRebirthIndex} 世入池
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* 选中神器详情与 1★→5★ 升星台 */}
        <aside className="art-detail-card" style={{ '--art-color': activeSpec.color } as CSSProperties}>
          <div className="art-detail-head">
            <span className="art-detail-glyph">
              <ArtifactGlyph id={activeSpec.id} size={40} />
            </span>
            <div className="art-detail-titles">
              <div className="art-detail-badges">
                <span className="art-tier-pill">{ARTIFACT_TIER_LABELS[activeSpec.tier].label}</span>
                <span className="art-role-pill">{activeSpec.tag}</span>
              </div>
              <h4>{activeSpec.name}</h4>
              {activeOwned ? (
                <StarRow stars={activeStars} />
              ) : (
                <span className="art-unowned-note">尚未收入囊中 · 第 {activeSpec.minRebirthIndex} 世轮回可自选</span>
              )}
            </div>
          </div>

          <p className="art-detail-quote">「{activeCopy.revealQuote}」</p>

          <div className="art-star-compare">
            <div className="art-star-box is-one">
              <span>1★ 初始效果</span>
              <p>{activeCopy.thrill1Star}</p>
            </div>
            <div className="art-star-box is-five">
              <span>5★ 满星质变</span>
              <p>{activeCopy.thrill5Star}</p>
            </div>
          </div>

          {activeOwned && (
            <div className="art-upgrade-box">
              <div className="art-upgrade-metric num-tabular">
                <span>当前 {activeStars}★：<strong>{formatArtifactStarMetric(activeSpec, activeStars)}</strong></span>
                {!isMaxStar && (
                  <span className="is-next">
                    下一星 {activeStars + 1}★：<strong>{formatArtifactStarMetric(activeSpec, activeStars + 1)}</strong>
                  </span>
                )}
              </div>

              <button
                type="button"
                className="art-upgrade-btn"
                data-artifact-upgrade={activeSpec.id}
                disabled={!canUpgrade}
                onClick={() => onUpgradeArtifact(activeSpec.id)}
              >
                <ArrowUpCircle size={16} aria-hidden="true" />
                {isMaxStar
                  ? '已臻 5★ 圆满'
                  : canUpgrade
                    ? `升至 ${activeStars + 1}★（消耗 ${upgradeCost} 镇世魂晶）`
                    : `魂晶不足（需 ${upgradeCost} · 缺 ${upgradeCost - crystals}）`}
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );

  if (!asDialog) return body;

  return (
    <SilkScroll
      title={ARTIFACT_CEREMONY_COPY.title}
      eyebrow={isCeremony ? ARTIFACT_CEREMONY_COPY.eyebrow : `已藏 ${ownedCount}/9 件 · 镇世魂晶 ${crystals}`}
      wide
      onClose={onClose}
    >
      {body}
    </SilkScroll>
  );
}
