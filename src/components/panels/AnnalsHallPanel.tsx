import { useState } from 'react';
import { BookOpen, Flame, Lock, Shield, Unlock } from 'lucide-react';
import { NATAL_FORGE_TIERS } from '../../data/gearDepth';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { resolveUnifiedItemArt } from '../../data/unifiedArtManifest';
import { originalGrade } from '../../engine/natalCraft/growth';
import { enhanceCapFor } from '../../engine/natalCraft/growth/training';
import { useWorldStore } from '../../store/worldStore';
import * as api from '../../store/natalCraft';
import { inkSynth } from '../../audio/inkSynth';
import { formatNumber } from '../../utils/format';
import { useSceneUi } from '../layout/SceneUi';
import { Annals } from '../relic/Annals';
import { Portrait } from '../relic/Portrait';
import { bodyTrait } from '../relic/Smith';
import { explain, mark as originalMark, nameOf, source, stateOf, type Piece } from '../relic/reading';
import { Action, JadeControl, JadeLedger, ObjectSlot, OneLine, SceneSeal, type ObjectGrade } from '../system';
import '../../styles/scenes/armory.css';

type AnnalsTab = 'history' | 'contract' | 'heirloom';

const grade = (x: Piece): ObjectGrade => (['rare', 'epic', 'legendary', 'mythic'] as const)[originalGrade(x)];

export function AnnalsHallPanel() {
  const state = useWorldStore();
  const { embeddedInDomain, returnToHub } = useSceneUi();
  const book = api.listOriginals23();
  const [tab, setTab] = useState<AnnalsTab>('history');
  const [selectedId, setSelectedId] = useState<string | undefined>(book.contract ?? book.slots.weapon ?? book.items[0]?.id);
  const [titleDraft, setTitleDraft] = useState('');
  const [note, setNote] = useState('');

  const o = book.items.find((x) => x.id === selectedId) ?? book.items[0];

  function runLifeAction(
    label: string,
    kind: 'bind' | 'switch' | 'release' | 'renew' | 'lock' | 'unlock' | 'carry' | 'uncarry',
  ) {
    if (!o) return;
    const q = api.previewOriginalAction23({ type: 'life', action: { kind, id: o.id } });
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
    setNote(`${label} · 已成`);
  }

  function runRename() {
    if (!o || !titleDraft.trim()) return;
    const trimmed = titleDraft.trim();
    const q = api.previewOriginalAction23({
      type: 'life',
      action: { kind: 'rename', id: o.id, name: trimmed },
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
    setTitleDraft('');
    inkSynth.play({ kind: 'draw' });
    setNote(`已亲笔题名：${trimmed}`);
  }

  function runConsecrate() {
    if (!o) return;
    const q = api.previewOriginalAction23({ type: 'growth', action: { kind: 'consecrate', objectId: o.id } });
    if (!q.ok) {
      setNote(explain(q.reason));
      return;
    }
    const r = api.commitOriginalAction23(q.ticket, { deliberate: true });
    if (!r.ok) {
      setNote(explain(r.reason));
      return;
    }
    const forged = api.listOriginals23().items.find(item => item.id === o.id);
    if (r.duplicate || !forged || forged.forge <= o.forge) {
      setNote('本命祭炼未升阶。');
      return;
    }
    inkSynth.playChime(5);
    setNote(`本命祭炼 · 进境至 ${NATAL_FORGE_TIERS[forged.forge]?.name ?? '第 ' + forged.forge + ' 阶'}`);
  }

  const bound = !!o && book.contract === o.id;
  const owned = !!o && stateOf(o) === '真品';
  const cap = o ? enhanceCapFor(o, state) : 20;

  return (
    <section className="wd-subhall-stage" data-ui="v16" data-scene="armory" data-subhall="annals" aria-label="器传阁">
      {!embeddedInDomain && (
        <SceneSeal title="器传阁" back={{ label: '返回', onBack: returnToHub }} />
      )}

      <div className="wd-scroll-layout">
        <div className="wd-subhall-backdrop" aria-hidden="true">
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcSet="/art/scene-alchemy-p.webp" />
            <img className="wd-subhall-backdrop-art" src="/art/scene-alchemy.webp" alt="" />
          </picture>
          <div className="wd-subhall-backdrop-veil" />
        </div>

        <aside className="wd-scroll-left wd-subhall-rail-offset" data-local-scroll="" aria-label="当前阅卷兵刃">
          {o && (
            <div className="wd-subhall-card">
              <div className="wd-subhall-hero-box">
                <div style={{ width: 112, height: 136, position: 'relative', display: 'grid', placeItems: 'center' }}>
                  <Portrait o={o} bound={bound} />
                </div>
                <h3 className="wd-t4" style={{ margin: 0 }}>{nameOf(o)}</h3>
                <span className="wd-t1 wd-num" style={{ color: 'var(--wd-quiet)' }}>
                  {o.stars}★ · 强化 {o.enhance ?? 0}/{cap} · {bodyTrait(o.species, o.innate, o.aspect27)}
                </span>
                <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                  {originalMark(o)} · {source(o)}{o.used > 0 ? ` · 同行 ${o.used} 战` : ''}
                </span>
              </div>
              {book.items.length > 1 && (
                <div className="wd-subhall-tile-grid" role="group" aria-label="切换阅卷兵刃">
                  {book.items.map((x) => (
                    <ObjectSlot
                      key={x.id}
                      id={x.id}
                      name={nameOf(x)}
                      shortName={nameOf(x)}
                      art={resolveUnifiedItemArt('relic', x.species).src}
                      grade={grade(x)}
                      size={48}
                      selected={x.id === o.id}
                      count={`+${x.enhance ?? 0}`}
                      state={book.contract === x.id ? 'equipped' : 'owned'}
                      onSelect={() => { setSelectedId(x.id); setNote(''); }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </aside>

        <div className="wd-scroll-center">
          <div className="wd-subhall-scroll" data-local-scroll="">
            <div className="wd-subhall-card">
              <JadeControl
                kind="single"
                label="器传阁分卷"
                value={tab}
                options={[
                  { value: 'history', label: '兵器履历' },
                  { value: 'contract', label: '本命绑定' },
                  { value: 'heirloom', label: '锁定传承' },
                ]}
                onDraft={setTab}
              />
              {note && <OneLine kind="progress" value={note} />}
            </div>

            {!o ? (
              <div className="wd-subhall-card">
                <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>阁中尚无录册兵刃。</p>
              </div>
            ) : (
              <>
                {tab === 'history' && (
                  <>
                    <div className="wd-subhall-card">
                      <div className="wd-subhall-card-head">
                        <h4 className="wd-t4" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <BookOpen size={15} aria-hidden="true" />亲笔题名 · {nameOf(o)}
                        </h4>
                        {o.name && <span className="wd-subhall-tag" data-tone="jade">已题名</span>}
                      </div>
                      <JadeControl
                        kind="text"
                        label="为兵刃题名"
                        placeholder="为这柄兵刃题写名号（至多十二字）"
                        value={titleDraft}
                        onDraft={(val) => setTitleDraft(val.slice(0, 12))}
                        onSubmit={runRename}
                      />
                      <Action
                        tone="battle"
                        size="compact"
                        verb="落墨题名"
                        state={!owned || !titleDraft.trim() ? 'disabled' : 'idle'}
                        onIntent={runRename}
                      />
                    </div>

                    <div className="wd-subhall-card">
                      <div className="wd-subhall-card-head">
                        <h4 className="wd-t4" style={{ margin: 0 }}>器身纪要与历劫旧影</h4>
                        <span className="wd-subhall-tag wd-num">留痕 {o.scars.length} 道</span>
                      </div>
                      <Annals key={o.id} o={o} replay={() => setNote('旧影已映入识海')} />
                    </div>
                  </>
                )}

                {tab === 'contract' && (
                  <div className="wd-subhall-card">
                    <div className="wd-subhall-card-head">
                      <h4 className="wd-t4" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Flame size={15} aria-hidden="true" />以此身 · 伴此器
                      </h4>
                      <span className="wd-subhall-tag" data-tone={bound ? 'gold' : undefined}>
                        {bound ? NATAL_FORGE_TIERS[o.forge]?.name ?? '本命初契' : '未结契'}
                      </span>
                    </div>
                    <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                      {bound
                        ? '本命道契已连。卸下仍留契，可在此继续祭炼或解契。'
                        : state.realmIndex < 2
                          ? '需修至筑基期，方可立下本命道契。'
                          : !o.used
                            ? '需携此兵亲赴一战，方能感应器心立契。'
                            : '机缘已足，可与此器结下本命道契。'}
                    </p>
                    <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                      <Action
                        tone={bound ? 'secondary' : 'rite'}
                        size="compact"
                        verb={bound ? '解除本命' : book.contract ? '改立本命契' : '与此器立契'}
                        state={!owned || (!bound && (state.realmIndex < 2 || !o.used)) ? 'disabled' : 'idle'}
                        onIntent={() =>
                          runLifeAction(
                            bound ? '解除本命' : book.contract ? '改立本命契' : '本命立契',
                            bound ? 'release' : book.contract ? 'switch' : o.bonded ? 'renew' : 'bind',
                          )
                        }
                      />
                      {bound && (
                        <Action tone="battle" size="compact" verb="本命祭炼" onIntent={runConsecrate} />
                      )}
                    </div>
                  </div>
                )}

                {tab === 'heirloom' && (
                  <>
                    <div className="wd-subhall-card">
                      <div className="wd-subhall-card-head">
                        <h4 className="wd-t4" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <Shield size={15} aria-hidden="true" />珍品锁印
                        </h4>
                        <span className="wd-subhall-tag" data-tone={o.locked ? 'jade' : undefined}>
                          {o.locked ? '已锁定' : '未锁定'}
                        </span>
                      </div>
                      <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                        锁定后的兵刃在铸剑炉中绝不会被误化为器魄。
                      </p>
                      <Action
                        tone="battle"
                        size="compact"
                        icon={o.locked ? <Unlock size={14} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />}
                        verb={o.locked ? '解除锁定' : '锁定此兵'}
                        state={!owned ? 'disabled' : 'idle'}
                        onIntent={() => runLifeAction(o.locked ? '解除锁定' : '锁定珍品', o.locked ? 'unlock' : 'lock')}
                      />
                    </div>

                    <div className="wd-subhall-card">
                      <div className="wd-subhall-card-head">
                        <h4 className="wd-t4" style={{ margin: 0 }}>历世见证与器谱</h4>
                        <span className="wd-subhall-tag wd-num">第 {state.reincarnationCount + 1} 世</span>
                      </div>
                      <p className="wd-t2 wd-num" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                        已入谱器物 {formatNumber(state.historicalRelics.length)} 件 · 护道传承{' '}
                        {formatNumber(state.inheritedRelicIds.length)} 件 · 虚影待醒 {formatNumber(state.phantomRelicIds.length)} 件。
                      </p>
                      {state.historicalRelics.length > 0 && (
                        <div className="wd-subhall-list">
                          {state.historicalRelics.slice(0, 8).map((sp) => (
                            <div key={sp} className="wd-subhall-row">
                              <div className="wd-subhall-row-meta">
                                <strong className="wd-t2">{RELIC_MAP[sp]?.name ?? sp}</strong>
                                <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                                  {state.inheritedRelicIds.includes(sp)
                                    ? '历世护道传承'
                                    : state.ownedRelics.includes(sp)
                                      ? '本世在阁'
                                      : '前世留名'}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        <aside className="wd-scroll-right wd-subhall-rail-offset" data-local-scroll="" aria-label="历世器谱总览">
          <JadeLedger
            mode="inline"
            subject="器传总览"
            snapshot={`历世器谱 ${state.historicalRelics.length} 件 · 护道传承 ${state.inheritedRelicIds.length} 件`}
            sections={[
              {
                id: 'annals-meta',
                title: '录册兵刃',
                content: (
                  <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                    在左册或藏剑阁选定兵刃后，可亲笔题名、结立本命道契并锁定珍品防误熔。
                  </p>
                ),
              },
            ]}
          />
        </aside>
      </div>
    </section>
  );
}
