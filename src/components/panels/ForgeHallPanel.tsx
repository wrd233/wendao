import { useState } from 'react';
import { Flame, Hammer } from 'lucide-react';
import { isStock, matrix } from '../../data/natalCraft/lifetimeGrowth/templates';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { resolveUnifiedAsset } from '../../data/unifiedArtManifest';
import { CURRENCY_LOOPS } from '../../engine/equipmentDisclosure';
import { idleMinorRelics, relicDissolveEssence } from '../../engine/gearDepthEngine';
import { sacrificeBarriers } from '../../engine/natalCraft/growth';
import { readLifetime } from '../../engine/natalCraft/lifetime/core';
import { smithPrice24 } from '../../engine/natalCraft/growth/training';
import { useWorldStore } from '../../store/worldStore';
import * as api from '../../store/natalCraft';
import { inkSynth } from '../../audio/inkSynth';
import { formatNumber } from '../../utils/format';
import { useSceneUi } from '../layout/SceneUi';
import { bodyTrait } from '../relic/Smith';
import { explain, nameOf, stateOf } from '../relic/reading';
import { Action, JadeControl, JadeLedger, OneLine, SceneSeal } from '../system';
import '../../styles/scenes/armory.css';

type ForgeTab = 'dissolve' | 'smith';

export function ForgeHallPanel() {
  const state = useWorldStore();
  const { embeddedInDomain, returnToHub } = useSceneUi();
  const [tab, setTab] = useState<ForgeTab>('dissolve');
  const [note, setNote] = useState('');
  const [selectedSpecies, setSelectedSpecies] = useState('relic_wooden_sword');

  const book = api.listOriginals23();
  const lifetime = readLifetime(state);
  const minorRelics = idleMinorRelics(state, state.trackedGearSetId);
  const minorEssence = minorRelics.reduce((sum, id) => sum + relicDissolveEssence(state, id), 0);

  const reclaimableOriginals = book.items.filter(
    (o) =>
      sacrificeBarriers(state, lifetime, o).length === 0 &&
      /^smith:plain:[1-9]\d*$/.test(o.source) &&
      lifetime.items.some((x) => x.id !== o.id && x.species === o.species && x.owner === 'self' && x.phase === 'body'),
  );

  const stockSpecies = Array.from(
    new Set([
      'relic_wooden_sword',
      ...state.ownedRelics.filter(isStock),
      ...state.historicalRelics.filter(isStock),
    ]),
  );
  const activeSpecies = stockSpecies.includes(selectedSpecies) ? selectedSpecies : 'relic_wooden_sword';
  const plainPrice = smithPrice24('plain');
  const fieldPrice = smithPrice24('field');
  const directedPrice = smithPrice24('directed');

  function dissolveAllMinor() {
    if (!minorRelics.length) return;
    if (state.dissolveIdleMinorRelics()) {
      inkSynth.playChime(4);
      setNote(`已将 ${minorRelics.length} 件闲置旧兵化作 ${formatNumber(minorEssence)} 器魄`);
    }
  }

  function reclaimOne(objectId: string, label: string) {
    const q = api.previewOriginalAction23({ type: 'growth', action: { kind: 'reclaim', objectId } });
    if (!q.ok) {
      setNote(explain(q.reason));
      return;
    }
    const r = api.commitOriginalAction23(q.ticket, { deliberate: true });
    if (!r.ok) {
      setNote(explain(r.reason));
      return;
    }
    inkSynth.play({ kind: 'draw' });
    setNote(`已熔炼 ${label}，得器魄 +${r.receipt?.essenceReturned ?? 2}`);
  }

  function smithWeapon(method: 'plain' | 'field' | 'directed', keep: 'all' | 'special' = 'all') {
    const q = api.previewOriginalAction23({
      type: 'growth',
      action: { kind: 'smith', species: activeSpecies, method, keep },
    });
    if (!q.ok) {
      setNote(explain(q.reason));
      return;
    }
    const r = api.commitOriginalAction23(q.ticket, { deliberate: true });
    if (!r.ok) {
      setNote(explain(r.reason));
      return;
    }
    inkSynth.playChime(4);
    if (r.receipt?.target) {
      setNote(`炉成新坯 · ${RELIC_MAP[activeSpecies]?.name ?? activeSpecies}（${bodyTrait(activeSpecies, r.receipt.trait ?? 'ordinary', r.receipt.aspect27)}）`);
    } else {
      setNote(`未得异质，自动回炉化作器魄 +${r.receipt?.essenceReturned ?? 2}`);
    }
  }

  return (
    <section className="wd-subhall-stage" data-ui="v16" data-scene="armory" data-subhall="forge" aria-label="铸剑炉">
      {!embeddedInDomain && (
        <SceneSeal title="铸剑炉" back={{ label: '返回', onBack: returnToHub }} />
      )}

      <div className="wd-scroll-layout">
        <div className="wd-subhall-backdrop" aria-hidden="true">
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcSet="/art/scene-alchemy-p.webp" />
            <img className="wd-subhall-backdrop-art" src="/art/scene-alchemy.webp" alt="" />
          </picture>
          <div className="wd-subhall-backdrop-veil" />
        </div>

        <aside className="wd-scroll-left wd-subhall-rail-offset" data-local-scroll="" aria-label="寒山暗金炉">
          <div className="wd-subhall-card">
            <div className="wd-subhall-hero-box">
              <img
                src={resolveUnifiedAsset('building', 'bagua_furnace').src}
                style={{ width: 96, height: 96, objectFit: 'contain' }}
                alt=""
                aria-hidden="true"
                draggable={false}
              />
              <h3 className="wd-t4" style={{ margin: 0 }}>寒山暗金炉</h3>
              <p className="wd-t2 wd-num" style={{ margin: 0, color: 'var(--wd-quiet)' }}>
                器魄 {formatNumber(state.relicEssence ?? 0)} · 馆藏 {book.items.length} 件
              </p>
              <p className="wd-t1" style={{ margin: 0, color: 'var(--wd-quiet)' }}>
                熔炼闲置旧兵化为器魄，回藏剑阁助主兵升星破限。
              </p>
            </div>
          </div>
        </aside>

        <div className="wd-scroll-center">
          <div className="wd-subhall-scroll" data-local-scroll="">
            <div className="wd-subhall-card">
              <JadeControl
                kind="single"
                label="铸剑炉务"
                value={tab}
                options={[
                  { value: 'dissolve', label: '分解换器魄', subLabel: minorRelics.length > 0 ? `可炼 ${minorRelics.length} 件` : undefined },
                  { value: 'smith', label: '锻造新兵' },
                ]}
                onDraft={setTab}
              />
              {note && <OneLine kind="progress" value={note} />}
            </div>

            {tab === 'dissolve' ? (
              <>
                <div className="wd-subhall-card">
                  <div className="wd-subhall-card-head">
                    <h4 className="wd-t4" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Flame size={16} aria-hidden="true" />一键炼魄 · 闲置凡/灵器
                    </h4>
                    <span className="wd-subhall-tag wd-num" data-tone={minorRelics.length > 0 ? 'gold' : undefined}>
                      可炼 {minorRelics.length} 件
                    </span>
                  </div>
                  <p className="wd-t2" style={{ margin: 0, color: 'var(--wd-quiet)' }}>
                    {minorRelics.length > 0
                      ? `炼化 ${minorRelics.length} 件闲置旧兵，可立得 ${formatNumber(minorEssence)} 器魄。图鉴与定轨资格完好保留。`
                      : '当前行囊中暂无可批量炼魄的闲置凡/灵器。穿戴中、本命与已追踪套装件均受炉印保护。'}
                  </p>
                  <Action
                    tone={minorRelics.length > 0 ? 'battle' : 'secondary'}
                    fullWidth
                    verb="一键分解"
                    price={minorRelics.length > 0 ? `立得 +${formatNumber(minorEssence)} 器魄` : undefined}
                    state={minorRelics.length === 0 ? 'disabled' : 'idle'}
                    onIntent={dissolveAllMinor}
                  />
                </div>

                {reclaimableOriginals.length > 0 && (
                  <div className="wd-subhall-card">
                    <div className="wd-subhall-card-head">
                      <h4 className="wd-t4" style={{ margin: 0 }}>平锻余坯 · 逐件回炉</h4>
                      <span className="wd-subhall-tag wd-num">{reclaimableOriginals.length} 件</span>
                    </div>
                    <div className="wd-subhall-list">
                      {reclaimableOriginals.map((item) => (
                        <div key={item.id} className="wd-subhall-row">
                          <div className="wd-subhall-row-meta">
                            <strong className="wd-t2">{nameOf(item)}</strong>
                            <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                              {stateOf(item)} · 未投入 · 回炉可得 2 器魄
                            </span>
                          </div>
                          <Action
                            tone="secondary"
                            size="compact"
                            verb="化作器魄"
                            onIntent={() => reclaimOne(item.id, nameOf(item))}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="wd-subhall-card">
                <div className="wd-subhall-card-head">
                  <h4 className="wd-t4" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Hammer size={16} aria-hidden="true" />择器谱 · 另铸新坯
                  </h4>
                  <span className="wd-subhall-tag">{matrix[activeSpecies as keyof typeof matrix] ?? '灵材'}</span>
                </div>

                <JadeControl
                  kind="single"
                  label="选择铸造器谱"
                  value={activeSpecies}
                  options={stockSpecies.map((sp) => ({
                    value: sp,
                    label: RELIC_MAP[sp]?.name ?? sp,
                  }))}
                  onDraft={setSelectedSpecies}
                />

                <p className="wd-t2" style={{ margin: 0, color: 'var(--wd-quiet)' }}>
                  以灵石与灵草另铸一柄 {RELIC_MAP[activeSpecies]?.name ?? activeSpecies}。平锻必得新坯，炉火试炼可搏先天异质，未中则自动回炉返还器魄。
                </p>

                <div className="wd-subhall-list">
                  <div className="wd-subhall-row">
                    <div className="wd-subhall-row-meta">
                      <strong className="wd-t2">平锻新坯</strong>
                      <span className="wd-t1 wd-num" style={{ color: 'var(--wd-quiet)' }}>
                        灵石 {plainPrice.stones} · 灵草 {plainPrice.units} 株 · 必得素坯
                      </span>
                    </div>
                    <Action
                      tone="battle"
                      size="compact"
                      verb="平锻"
                      state={!book.canWrite || state.spiritStones < plainPrice.stones ? 'disabled' : 'idle'}
                      onIntent={() => smithWeapon('plain', 'all')}
                    />
                  </div>
                  <div className="wd-subhall-row">
                    <div className="wd-subhall-row-meta">
                      <strong className="wd-t2">炉火寻质</strong>
                      <span className="wd-t1 wd-num" style={{ color: 'var(--wd-quiet)' }}>
                        灵石 {fieldPrice.stones} · 灵草 {fieldPrice.units} 株 · 寻先天异质，余坯自动炼魄
                      </span>
                    </div>
                    <Action
                      tone="rite"
                      size="compact"
                      verb="寻质铸兵"
                      state={!book.canWrite || state.spiritStones < fieldPrice.stones ? 'disabled' : 'idle'}
                      onIntent={() => smithWeapon('field', 'special')}
                    />
                  </div>
                  {state.realmIndex >= 2 && (
                    <div className="wd-subhall-row">
                      <div className="wd-subhall-row-meta">
                        <strong className="wd-t2">筑基精锻（保底异质）</strong>
                        <span className="wd-t1 wd-num" style={{ color: 'var(--wd-quiet)' }}>
                          灵石 {directedPrice.stones} · 灵草 {directedPrice.units} 株 · 更高异质率
                        </span>
                      </div>
                      <Action
                        tone="rite"
                        size="compact"
                        verb="精锻入袋"
                        state={!book.canWrite || state.spiritStones < directedPrice.stones ? 'disabled' : 'idle'}
                        onIntent={() => smithWeapon('field', 'all')}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <aside className="wd-scroll-right wd-subhall-rail-offset" data-local-scroll="" aria-label="炉火资粮">
          <JadeLedger
            mode="inline"
            subject="铸剑资粮"
            snapshot={`灵石 ${formatNumber(Math.floor(state.spiritStones))} · 器魄 ${formatNumber(state.relicEssence ?? 0)}`}
            sections={[
              {
                id: 'forge-loops',
                title: '来处与用处',
                content: (
                  <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }} className="wd-t2">
                    <p style={{ margin: 0, color: 'var(--wd-quiet)' }}>
                      <strong style={{ color: 'var(--wd-ink)' }}>灵石：</strong>{CURRENCY_LOOPS.spiritStones?.oneLiner}
                    </p>
                    <p style={{ margin: 0, color: 'var(--wd-quiet)' }}>
                      <strong style={{ color: 'var(--wd-ink)' }}>器魄：</strong>{CURRENCY_LOOPS.relicEssence?.oneLiner}
                    </p>
                  </div>
                ),
              },
            ]}
          />
        </aside>
      </div>
    </section>
  );
}
