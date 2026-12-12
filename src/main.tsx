import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/ink-theme.css';
import './styles/game-shell.css';
import './styles/wave1-polish.css';
import './styles/wave2-scenes.css';
import './styles/wave3-endgame.css';
import './styles/journey.css';

import { SAVE_KEY } from './engine/saveEngine';
import { saveSession } from './store/saveSession';
import { useGameStore } from './store/useGameStore';

const root = createRoot(document.getElementById('root')!);
function mount() {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

// Hold one writer for the document lifetime. A second tab must reload after
// the first closes so it cannot resume with a stale clock or pending battle.
if (!navigator.locks || new URLSearchParams(location.search).get('sandbox') === 'sect-rts') mount();
else void navigator.locks.request(SAVE_KEY, { ifAvailable: true }, async lock => {
  if (!lock) {
    root.render(<main className="save-busy"><h1>另一页正在修行</h1>
      <p>本页已暂停。请关闭原页，再读取最新进度。</p>
      <button className="ink-primary" onClick={() => location.reload()}>读取最新存档</button></main>);
    return;
  }
  mount();
  await new Promise<void>(resolve => window.addEventListener('pagehide', () => resolve(), { once: true }));
});
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
window.addEventListener('storage', event => {
  if ((event.key === SAVE_KEY || event.key === null) && event.newValue !== saveSession.original()) {
    useGameStore.setState({ saveStatus: 'stale' });
  }
});
import './styles/landscapes.css';
import './styles/spirit.css';
