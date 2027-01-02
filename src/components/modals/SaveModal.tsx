import { Clipboard, Copy } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { INK_PRESETS, inkSynth } from '../../audio/inkSynth';
import type { InkMix } from '../../audio/inkTypes';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { saveSession } from '../../store/saveSession';
import { CloudSealSection } from './CloudSealSection';
import { PowerPwaSection } from './PowerPwaSection';
import { getPowerMode, subscribePower } from '../../utils/powerProfile';
import { cloudErrorMessage, restoreLocalBackup } from '../../cloud/client';
import { Action, JadeControl, OneLine, SilkScroll } from '../system';
import '../../styles/scenes/settings.css';

const pages = [['cloud', '云存档'], ['power', '声音与画质'], ['local', '本地存档']] as const;
type Page = typeof pages[number][0];

const tracks = [
  ['ambient', '环境音', '雨雪 · 流水'],
  ['music', '背景音乐', '古琴 · 仙乐'],
  ['effects', '操作音效', '点击 · 剑鸣'],
] as const;
const presets = [['all', '全部开启'], ['effects', '仅留音效'], ['mute', '静音']] as const;

// A mute never overwrites the levels; an all-zero mix never flips the switch.
// Only an explicit change of the master needs to write the game save.
function setSound(on: boolean) {
  const state = useGameStore.getState();
  if (state.soundEnabled !== on) state.toggleSound();
}

export function SoundMixer() {
  const enabled = useGameStore(s => s.soundEnabled);
  const shake = useGameStore(s => s.screenShakeEnabled);
  const still = useSyncExternalStore(subscribePower, getPowerMode) === 'still';
  const mix = useSyncExternalStore(inkSynth.subscribeMix, inkSynth.getMix);
  const hint = !enabled ? '开声后可试听' : tracks.some(([id]) => mix[id]) ? '拨弦试听' : '轻拨便有声';
  const selected = !enabled ? 'mute' : (presets.find(([id]) =>
    id !== 'mute' && tracks.every(([key]) => mix[key] === INK_PRESETS[id][key]))?.[0] ?? 'all');

  function choose(id: typeof presets[number][0]) {
    if (id === 'mute') return setSound(false);
    inkSynth.setMix(INK_PRESETS[id]);
    setSound(true);
    inkSynth.preview(id === 'all' ? 'music' : 'effects');
  }

  function tune(track: keyof InkMix, value: number) {
    inkSynth.setMix({ ...inkSynth.getMix(), [track]: value });
    if (enabled && value > 0) inkSynth.preview(track);
  }

  return (
    <section className="wd-settings-card" aria-label="山中声息" data-muted={!enabled}>
      <div className="wd-settings-card-head">
        <h3>山中声息</h3>
        <span className="wd-settings-sub">{hint}</span>
      </div>

      <JadeControl
        kind="toggle"
        label="震屏反馈"
        hint={still ? '极静护眼下暂歇' : '切换后立即生效'}
        immediate
        disabled={still}
        value={!still && shake}
        onLabel="已开"
        offLabel={still ? '暂歇' : '已关'}
        onDraft={() => useGameStore.getState().toggleScreenShake()}
      />

      <JadeControl
        kind="single"
        label="一键调声"
        value={selected}
        options={presets.map(([id, name]) => ({
          value: id,
          label: name,
          dataAttrs: {
            'data-ink-preset': id,
            'data-ink-mute': id === 'mute' ? 'preset' : undefined,
          },
        }))}
        onDraft={(next) => choose(next)}
      />

      {tracks.map(([id, name, example]) => {
        const value = Math.round(mix[id] * 100);
        return (
          <JadeControl
            key={id}
            kind="range"
            label={name}
            hint={example}
            min={0}
            max={100}
            step={1}
            unit="%"
            value={value}
            ariaValueText={`${value}%`}
            dataAttrs={{ 'data-ink-track': id }}
            onDraft={(next) => tune(id, next / 100)}
          />
        );
      })}
    </section>
  );
}

function StoryPreferenceSection() {
  const skip = useGameStore((s) => !!s.storyJournal?.skipStoryBeats);
  return (
    <section className="wd-settings-card" aria-label="剧情演出偏好">
      <div className="wd-settings-card-head">
        <h3>剧情演出偏好</h3>
        <span className="wd-settings-sub">所有玩法均按境界与实力解锁，略过短剧不卡任何系统</span>
      </div>
      <JadeControl
        kind="single"
        label="剧情模式选择"
        value={skip ? 'skip' : 'full'}
        options={[
          { value: 'full', label: '完整短剧（默认）', dataAttrs: { 'data-story-pref': 'full' } },
          { value: 'skip', label: '略过自动剧情', dataAttrs: { 'data-story-pref': 'skip' } },
        ]}
        onDraft={(next) => useGameStore.getState().setSkipStoryBeats(next === 'skip')}
      />
    </section>
  );
}

export function SaveModal({ onClose }: { onClose: () => void }) {
  const status = useGameStore((state) => state.saveStatus);
  const soundEnabled = useGameStore((state) => state.soundEnabled);
  const [requested, setPage] = useState<Page>(() => status === 'ready' ? 'cloud' : 'local');
  const page = status !== 'ready' && requested === 'cloud' ? 'local' : requested;
  const [writing, setWriting] = useState(false);
  const [backup, setBackup] = useState('');
  const [incoming, setIncoming] = useState('');
  const [message, setMessage] = useState('');
  const [confirming, setConfirming] = useState(false);
  const output = useRef<HTMLTextAreaElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  // Keep the drawer readable above mobile soft keyboard without affecting other dialogs.
  useEffect(() => {
    const viewport = window.visualViewport;
    const drawer = input.current?.closest('dialog');
    if (!drawer || !viewport) return;
    const fit = () => {
      const space = window.innerHeight - viewport.height;
      const typing = viewport.scale === 1 && space > 90;
      drawer.style.setProperty('--jade-lift', typing ? Math.max(0, space - viewport.offsetTop) + 'px' : '');
      drawer.style.setProperty('--jade-height', typing ? viewport.height + 'px' : '');
      const field = document.activeElement;
      if (field?.matches('input, textarea') && drawer.contains(field)) {
        field.scrollIntoView({ block: 'center' });
      }
    };
    viewport.addEventListener('resize', fit);
    return () => viewport.removeEventListener('resize', fit);
  }, []);

  async function copyBackup() {
    const code = useGameStore.getState().exportSaveBase64();
    setBackup(code);
    try {
      await navigator.clipboard.writeText(code);
      setMessage('存档码已复制。');
    } catch {
      output.current?.focus();
      output.current?.select();
      setMessage('剪贴板不可写。可在导出框内全选并复制。');
    }
  }

  async function pasteBackup() {
    try {
      setIncoming(await navigator.clipboard.readText());
      setMessage('');
    } catch {
      input.current?.focus();
      setMessage('请在导入框内用系统快捷键粘贴。');
    }
  }

  async function readBackupFile(file: File) {
    try {
      setIncoming(await file.text());
      setMessage(`已读取 ${file.name}。`);
    } catch {
      setMessage('无法读取备份文件。');
    }
  }

  function importBackup() {
    const store = useGameStore.getState();
    try {
      if (store.saveStatus === 'ready' && restoreLocalBackup(incoming)) return;
    } catch (error) {
      setMessage(cloudErrorMessage(error));
      return;
    }
    if (store.importSaveBase64(incoming)) {
      onClose();
      return;
    }
    setMessage(useGameStore.getState().saveStatus === 'unavailable'
      ? '本地存储不可写，导入尚未生效。'
      : '无法读取这份存档。请检查是否完整及版本是否受支持。');
  }

  function choose(next: Page) {
    if (writing || (next === 'cloud' && status !== 'ready')) return;
    setConfirming(false);
    setPage(next);
  }

  function step(key: string, from: Page) {
    const choices = pages.filter(([id]) => id !== 'cloud' || status === 'ready');
    const index = choices.findIndex(([id]) => id === from);
    const last = choices.length - 1;
    const target = key === 'Home' ? 0 : key === 'End' ? last
      : key === 'ArrowLeft' ? (index + last) % choices.length : (index + 1) % choices.length;
    const [next] = choices[target];
    choose(next);
    document.getElementById('save-tab-' + next)?.focus({ preventScroll: true });
  }

  function recover(read: () => string | null, found: string, missing: string) {
    try {
      const raw = read();
      if (raw) setIncoming(raw);
      setMessage(raw ? found : missing);
    } catch {
      setMessage('暂不能读取本机旧卷，请留好手中的存档码。');
    }
  }

  const locked = writing && page === 'cloud';

  return (
    <SilkScroll
      eyebrow="藏经玉匣"
      title="存档与设置"
      purpose="brief"
      closePolicy={locked ? 'locked' : 'dismissible'}
      onClose={locked ? undefined : onClose}
      sheetId="shell:save"
    >
      <div data-ui="v16" data-scene="settings">
        {/* 小屏与设置抽屉首行固定放置声印开关，与主界面声印同源 */}
        <div className="wd-settings-mute-row" data-settings-first-row="sound-mute">
          <JadeControl
            kind="toggle"
            label="声印静音"
            hint={soundEnabled ? '山中声息开启，切换立即生效' : '当前已静音，切换立即生效'}
            immediate
            value={soundEnabled}
            onLabel="声音开"
            offLabel="已静音"
            dataAttrs={{ 'data-ink-mute': 'settings' }}
            onDraft={() => useGameStore.getState().toggleSound()}
          />
        </div>

        <div role="tablist" className="wd-settings-tabs" aria-label="藏经玉匣">
          {pages.map(([id, label]) => (
            <button
              key={id}
              id={'save-tab-' + id}
              className="wd-settings-tab"
              data-save-tab={id}
              type="button"
              role="tab"
              aria-controls={'save-pane-' + id}
              aria-selected={page === id}
              tabIndex={page === id ? 0 : -1}
              disabled={locked || (id === 'cloud' && status !== 'ready')}
              onClick={() => choose(id)}
              onKeyDown={event => {
                if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
                  event.preventDefault();
                  step(event.key, id);
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div
          role="tabpanel"
          id="save-pane-cloud"
          aria-labelledby="save-tab-cloud"
          className="wd-settings-pane"
          hidden={page !== 'cloud'}
        >
          {page === 'cloud' && <CloudSealSection onWriting={setWriting} />}
        </div>

        <div
          role="tabpanel"
          id="save-pane-power"
          aria-labelledby="save-tab-power"
          className="wd-settings-pane"
          hidden={page !== 'power'}
        >
          {page === 'power' && (
            <PowerPwaSection>
              <SoundMixer />
              <StoryPreferenceSection />
            </PowerPwaSection>
          )}
        </div>

        <div
          role="tabpanel"
          id="save-pane-local"
          aria-labelledby="save-tab-local"
          className="wd-settings-pane"
          hidden={page !== 'local'}
        >
          {status !== 'ready' && (
            <OneLine
              kind="blocker"
              value={
                status === 'stale'
                  ? '另一页已更新存档。本页已停存，可先导出本页进度。'
                  : status === 'invalid'
                    ? '存档无法读取，已保护原码。关闭后仅临时试玩，进度不会保存。'
                    : '本地存储暂不可写。请复制一份备份码保留进度。'
              }
            />
          )}

          {status !== 'ready' && (
            <div className="wd-settings-row">
              <Action tone="battle" size="compact" verb="读取最新存档" onIntent={() => location.reload()} />
              {status === 'invalid' && (
                <>
                  <Action
                    tone="secondary"
                    size="compact"
                    verb="导出原码到下框"
                    onIntent={() => setBackup(saveSession.original() ?? '')}
                  />
                  <Action
                    tone="secondary"
                    size="compact"
                    verb="找回上次存档"
                    onIntent={() => recover(saveSession.previous, '已填入上一份存档，请确认导入。', '尚无可用的旧卷。')}
                  />
                </>
              )}
            </div>
          )}

          <section className="wd-settings-card" aria-label="导出当前进度">
            <div className="wd-settings-card-head">
              <h3>导出当前进度</h3>
              <Action
                tone="secondary"
                size="compact"
                icon={<Copy size={15} aria-hidden="true" />}
                verb="复制存档"
                onIntent={() => void copyBackup()}
              />
            </div>
            <JadeControl
              kind="text"
              id="save-export"
              label="备份码"
              hideLabel
              ariaLabel="导出当前进度"
              multiline
              rows={2}
              readOnly
              textareaRef={output}
              value={backup}
              placeholder="点击复制后显示备份码"
              onDraft={() => {}}
            />
          </section>

          <section className="wd-settings-card" aria-label="从备份恢复">
            <div className="wd-settings-card-head">
              <h3>从备份恢复</h3>
            </div>
            <div className="wd-settings-row">
              {status === 'ready' && (
                <Action
                  tone="secondary"
                  size="compact"
                  verb="找回替换前进度"
                  onIntent={() => recover(
                    saveSession.beforeReplace,
                    '已填入替换前的存档。若恢复的是引云前的旧卷，本机会忘记道印，请先另存四词。',
                    '还没有替换记录。',
                  )}
                />
              )}
              <Action
                tone="secondary"
                size="compact"
                icon={<Clipboard size={15} aria-hidden="true" />}
                verb="粘贴存档码"
                onIntent={() => void pasteBackup()}
              />
              <JadeControl
                kind="file"
                label="读取备份文件"
                buttonLabel="读取备份文件"
                accept=".json,.txt,application/json,text/plain"
                onFile={(file) => void readBackupFile(file)}
              />
            </div>
            <JadeControl
              kind="text"
              id="save-import"
              label="备份码或存档全文"
              hideLabel
              ariaLabel="从备份恢复"
              multiline
              rows={3}
              spellCheck={false}
              textareaRef={input}
              value={incoming}
              placeholder="粘贴备份码或存档全文"
              onDraft={(next) => {
                setIncoming(next);
                setMessage('');
              }}
            />
            <Action
              tone="battle"
              size="compact"
              fullWidth
              verb="导入并替换当前进度"
              state={!incoming.trim() || status === 'stale' ? 'disabled' : 'idle'}
              onIntent={importBackup}
            />
          </section>

          {message && (
            <p role="status" className="wd-settings-status">{message}</p>
          )}

          {import.meta.env.DEV && (
            <section className="wd-settings-card" aria-label="试演 · 模拟闭关">
              <div className="wd-settings-card-head">
                <h3>试演 · 模拟闭关</h3>
              </div>
              <div className="wd-settings-row">
                {[[1 / 6, '10 分钟'], [2, '2 小时'], [8, '8 小时'], [24, '24 小时'], [36, '36 小时']].map(([hours, label]) => (
                  <Action
                    key={label}
                    tone="secondary"
                    size="compact"
                    verb={label}
                    onIntent={() => {
                      useGameStore.getState().simulateOfflineHours(Number(hours));
                      onClose();
                    }}
                  />
                ))}
              </div>
            </section>
          )}

          <section className="wd-settings-card wd-settings-danger" aria-label="重置存档">
            {confirming ? (
              <>
                <p className="wd-t2">确定清空本世与历世进度？确认后将从炼气初期重新开始。</p>
                <div className="wd-settings-row">
                  <Action tone="secondary" size="compact" verb="取消" onIntent={() => setConfirming(false)} />
                  <Action
                    tone="secondary"
                    size="compact"
                    verb="确认重置"
                    loss="不可恢复"
                    state={status === 'stale' ? 'disabled' : 'idle'}
                    onIntent={() => {
                      useGameStore.getState().hardReset();
                      onClose();
                    }}
                  />
                </div>
              </>
            ) : (
              <Action
                tone="secondary"
                size="compact"
                verb="重置存档"
                loss="清空历世"
                state={status === 'stale' ? 'disabled' : 'idle'}
                onIntent={() => {
                  setMessage('');
                  setConfirming(true);
                }}
              />
            )}
          </section>
        </div>
      </div>
    </SilkScroll>
  );
}
