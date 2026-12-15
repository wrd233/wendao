import { Clipboard, Copy, Volume2, Vibrate } from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { saveSession } from '../../store/saveSession';
import { InkDialog } from './InkDialog';

export function SaveModal({ onClose }: { onClose: () => void }) {
  const status = useGameStore((state) => state.saveStatus);
  const soundEnabled = useGameStore((state) => state.soundEnabled);
  const shakeEnabled = useGameStore((state) => state.screenShakeEnabled);
  const [originalJourney] = useState(saveSession.originalJourney);
  const [backup, setBackup] = useState('');
  const [incoming, setIncoming] = useState('');
  const [message, setMessage] = useState('');
  const [confirming, setConfirming] = useState(false);
  const output = useRef<HTMLTextAreaElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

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
    if (store.importSaveBase64(incoming)) {
      onClose();
      return;
    }
    setMessage(useGameStore.getState().saveStatus === 'unavailable'
      ? '本地存储不可写，导入尚未生效。'
      : '无法读取这份存档。请检查是否完整及版本是否受支持。');
  }

  return (
    <InkDialog eyebrow="藏经玉匣" title="存档与设置" onClose={onClose} sheetId="shell:save">
      <div className="ink-dialog-body space-y-5">
        <div className="flex gap-2 flex-wrap">
          <button aria-pressed={soundEnabled} className="ink-action" onClick={useGameStore.getState().toggleSound}>
            <Volume2 size={16} /> 音效 {soundEnabled ? '开' : '关'}
          </button>
          <button aria-pressed={shakeEnabled} className="ink-action" onClick={useGameStore.getState().toggleScreenShake}>
            <Vibrate size={16} /> 震屏 {shakeEnabled ? '开' : '关'}
          </button>
        </div>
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
            <button className="ink-action" onClick={() => {
              const raw = saveSession.previous();
              if (raw) setIncoming(raw);
              setMessage(raw ? '已填入上一份快照，请确认导入。' : '尚无可用快照。');
            }}>找回上次快照</button>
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
              {status === 'ready' && <button className="ink-action" onClick={() => {
                const raw = saveSession.beforeReplace();
                if (raw) setIncoming(raw);
                setMessage(raw ? '已填入最近一次导入或重置前的存档，确认导入后恢复。' : '还没有导入或重置记录。');
              }}>找回替换前进度</button>}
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
            placeholder="粘贴存档码或 JSON 存档" onChange={(event) => { setIncoming(event.target.value); setMessage(''); }} />
          <button className="ink-primary" onClick={importBackup} disabled={!incoming.trim() || status === 'stale'}>导入并替换当前进度</button>
        </section>
        {message && <p role="status" className="text-sm text-[#f1cc9c]">{message}</p>}
        {import.meta.env.DEV && (
          <section className="save-reset">
            <h3 className="text-[#c7c0b0] text-sm">调试 · 模拟闭关</h3>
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
                <button className="ink-action" onClick={() => setConfirming(false)}>取消</button>
                <button className="ink-action save-destructive" onClick={() => { useGameStore.getState().hardReset(); onClose(); }}>确认重置</button>
              </div>
            </>
          ) : <button className="ink-action save-destructive" disabled={status === 'stale'} onClick={() => setConfirming(true)}>重置存档</button>}
        </div>
      </div>
    </InkDialog>
  );
}
