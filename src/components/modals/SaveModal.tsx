import { Clipboard, Copy, Vibrate, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent } from 'react';
import { INK_PRESETS, inkSynth } from '../../audio/inkSynth';
import type { InkMix } from '../../audio/inkTypes';
import '../../audio/SoundMixer.css';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { saveSession } from '../../store/saveSession';
import { InkDialog } from './InkDialog';
import { CloudSealSection } from './CloudSealSection';
import { PowerPwaSection } from './PowerPwaSection';
import { getPowerMode, subscribePower } from '../../utils/powerProfile';
import { cloudErrorMessage, restoreLocalBackup } from '../../cloud/client';
import './SaveModal.css';

const pages = [['cloud', '云阁道印'], ['power', '声息与画质'], ['local', '本地玉匣']] as const;
type Page = typeof pages[number][0];

const tracks = [
  ['ambient', '山河风物', '雨雪 · 江潮'],
  ['music', '松风丝竹', '古琴 · 清磬'],
  ['effects', '金石行止', '剑鸣 · 翻卷'],
] as const;
const presets = [['all', '清听全开'], ['effects', '仅留金石'], ['mute', '静默无声']] as const;

// A mute never overwrites the levels; an all-zero mix never flips the switch.
// Only an explicit change of the master needs to write the game save.
function setSound(on: boolean) {
  const state = useGameStore.getState();
  if (state.soundEnabled !== on) state.toggleSound();
}

function SoundMixer() {
  const enabled = useGameStore(s => s.soundEnabled);
  const shake = useGameStore(s => s.screenShakeEnabled);
  const still = useSyncExternalStore(subscribePower, getPowerMode) === 'still';
  const mix = useSyncExternalStore(inkSynth.subscribeMix, inkSynth.getMix);
  const Icon = enabled ? Volume2 : VolumeX;
  const hint = !enabled ? '开声后可试听' : tracks.some(([id]) => mix[id]) ? '拨弦试听' : '轻拨便有声';
  const selected = !enabled ? 'mute' : presets.find(([id]) =>
    id !== 'mute' && tracks.every(([key]) => mix[key] === INK_PRESETS[id][key]))?.[0];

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

  return <section className="ink-mixer" aria-label="山中声息" data-muted={!enabled}>
    <header>
      <h3>山中声息<small>{hint}</small></h3>
      <button type="button" data-ink-mute="settings" aria-pressed={enabled}
        onClick={useGameStore.getState().toggleSound}><Icon size={16} aria-hidden /> 声音 {enabled ? '开' : '关'}</button>
      <button type="button" disabled={still} aria-pressed={!still && shake} onClick={useGameStore.getState().toggleScreenShake}>
        <Vibrate size={16} aria-hidden /> 震屏 {still ? '暂歇' : shake ? '开' : '关'}
      </button>
    </header>
    <div className="ink-tunings" role="group" aria-label="一键调声">
      {presets.map(([id, name]) => <button key={id} type="button" data-ink-preset={id}
        aria-pressed={id === selected} data-ink-mute={id === 'mute' ? 'preset' : undefined}
        onClick={() => choose(id)}>
        {name}
      </button>)}
    </div>
    {tracks.map(([id, name, example]) => {
      const value = Math.round(mix[id] * 100);
      return <label key={id}>
        <span>{name}<small>{example}</small></span>
        <input type="range" data-ink-track={id} aria-label={name} aria-valuetext={value + '%'}
          min={0} max={100} step={1} value={value} style={{ backgroundSize: value + '% 2px, 100% 2px' }}
          onChange={event => tune(id, event.currentTarget.valueAsNumber / 100)} />
        <span aria-hidden="true">{value}%</span>
      </label>;
    })}
  </section>;
}

function StoryPreferenceSection() {
  const skip = useGameStore((s) => !!s.storyJournal?.skipStoryBeats);
  return (
    <section className="ink-mixer" aria-label="剧情演出偏好">
      <header>
        <h3>
          剧情演出偏好
          <small>所有玩法均按境界与实力解锁，略过短剧不卡任何系统</small>
        </h3>
      </header>
      <div className="ink-tunings" role="group" aria-label="剧情模式选择">
        <button
          type="button"
          data-story-pref="full"
          aria-pressed={!skip}
          onClick={() => useGameStore.getState().setSkipStoryBeats(false)}
        >
          完整短剧（默认）
        </button>
        <button
          type="button"
          data-story-pref="skip"
          aria-pressed={skip}
          onClick={() => useGameStore.getState().setSkipStoryBeats(true)}
        >
          略过自动剧情
        </button>
      </div>
    </section>
  );
}

export function SaveModal({ onClose }: { onClose: () => void }) {
  const status = useGameStore((state) => state.saveStatus);
  const [requested, setPage] = useState<Page>(() => status === 'ready' ? 'cloud' : 'local');
  const page = status !== 'ready' && requested === 'cloud' ? 'local' : requested;
  const [writing, setWriting] = useState(false);
  const [originalJourney] = useState(saveSession.originalJourney);
  const [backup, setBackup] = useState('');
  const [incoming, setIncoming] = useState('');
  const [message, setMessage] = useState('');
  const [confirming, setConfirming] = useState(false);
  const output = useRef<HTMLTextAreaElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // On phones that overlay the keyboard, dvh stays as tall as the page.
  // Move just this drawer above the keys, leaving zoom and other sheets alone.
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

  async function readBackupFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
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
    <InkDialog eyebrow="藏经玉匣" title="存档与设置" onClose={locked ? undefined : onClose} sheetId="shell:save">
      <div className="jade-save">
        <div role="tablist" className="jade-tabs" aria-label="藏经玉匣">
          {pages.map(([id, label]) => <button key={id} id={'save-tab-' + id} data-save-tab={id}
            type="button" role="tab" aria-controls={'save-pane-' + id} aria-selected={page === id}
            tabIndex={page === id ? 0 : -1} disabled={locked || (id === 'cloud' && status !== 'ready')}
            onClick={() => choose(id)}
            onKeyDown={event => {
              if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
                event.preventDefault();
                step(event.key, id);
              }
            }}>{label}</button>)}
        </div>
        <div role="tabpanel" id="save-pane-cloud" aria-labelledby="save-tab-cloud" className="jade-pane"
          hidden={page !== 'cloud'} data-local-scroll>
          {page === 'cloud' && <CloudSealSection onWriting={setWriting} />}
        </div>
        <div role="tabpanel" id="save-pane-power" aria-labelledby="save-tab-power" className="jade-pane"
          hidden={page !== 'power'} data-local-scroll>
          {page === 'power' && <PowerPwaSection><SoundMixer /><StoryPreferenceSection /></PowerPwaSection>}
        </div>
        <div role="tabpanel" id="save-pane-local" aria-labelledby="save-tab-local" className="jade-pane jade-local"
          hidden={page !== 'local'} data-local-scroll>
          {status !== 'ready' && (
            <p role="status" className="text-sm text-[#f4a79b]">
              {status === 'stale' ? '另一页已更新存档。本页已停存，可先导出本页进度。' :
                status === 'invalid' ? '存档无法读取，已保护原码。关闭后仅临时试玩，进度不会保存。'
                : '本地存储暂不可写。请复制一份备份码保留进度。'}
            </p>
          )}
          {status !== 'ready' && <div className="sheet-actions">
            <button className="ink-primary" onClick={() => location.reload()}>读取最新存档</button>
            {status === 'invalid' && <>
              <button className="ink-action" onClick={() => setBackup(saveSession.original() ?? '')}>导出原码到下框</button>
              <button className="ink-action" onClick={() => recover(saveSession.previous,
                '已填入上一份存档，请确认导入。', '尚无可用的旧卷。')}>找回上次存档</button>
            </>}
          </div>}
          <section className="save-tools">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="save-export">导出当前进度</label>
              <button className="ink-action" onClick={copyBackup}><Copy size={15} /> 复制存档</button>
            </div>
            <textarea id="save-export" ref={output} value={backup} rows={2} readOnly placeholder="点击复制后显示备份码" />
          </section>
          <section className="save-tools">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="save-import">从备份恢复</label>
              <div className="flex flex-wrap gap-2">
                {status === 'ready' && <button className="ink-action" onClick={() => recover(saveSession.beforeReplace,
                  '已填入替换前的存档。若恢复的是引云前的旧卷，本机会忘记道印，请先另存四词。', '还没有替换记录。')}>找回替换前进度</button>}
                {originalJourney && <button className="ink-action" onClick={() => {
                  setIncoming(originalJourney);
                  setMessage('已填入归山前的旧存档，确认导入后恢复。');
                }}>找回旧存档</button>}
                <button className="ink-action" onClick={pasteBackup}><Clipboard size={15} /> 粘贴存档码</button>
                <button className="ink-action" onClick={() => fileInput.current?.click()}>读取备份文件</button>
              </div>
            </div>
            <input ref={fileInput} type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={readBackupFile} />
            <textarea id="save-import" ref={input} value={incoming} rows={3} spellCheck={false}
              placeholder="粘贴备份码或存档全文" onChange={(event) => { setIncoming(event.target.value); setMessage(''); }} />
            <button className="ink-primary" onClick={importBackup} disabled={!incoming.trim() || status === 'stale'}>导入并替换当前进度</button>
          </section>
          {message && <p role="status" className="text-sm text-[#f1cc9c]">{message}</p>}
          {import.meta.env.DEV && (
            <section className="save-reset">
              <h3 className="text-[#c7c0b0] text-sm">试演 · 模拟闭关</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {[[1 / 6, '10 分钟'], [2, '2 小时'], [8, '8 小时'], [24, '24 小时'], [36, '36 小时']].map(([hours, label]) => (
                  <button key={label} className="ink-action" onClick={() => { useGameStore.getState().simulateOfflineHours(Number(hours)); onClose(); }}>
                    {label}
                  </button>
                ))}
              </div>
            </section>
          )}
          <div className="save-reset">
            {confirming ? (
              <>
                <p>确定清空本世与历世进度？确认后将从炼气初期重新开始。</p>
                <div className="flex gap-2">
                  <button className="ink-action" autoFocus onClick={() => setConfirming(false)}>取消</button>
                  <button className="ink-action save-destructive" disabled={status === 'stale'} onClick={() => { useGameStore.getState().hardReset(); onClose(); }}>确认重置</button>
                </div>
              </>
            ) : <button className="ink-action save-destructive" disabled={status === 'stale'} onClick={() => { setMessage(''); setConfirming(true); }}>重置存档</button>}
          </div>
        </div>
      </div>
    </InkDialog>
  );
}
