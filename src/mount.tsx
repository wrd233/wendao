import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// V16 isolated design system layers must declare @layer order before any legacy stylesheet.
import './styles/system/index.css';
// Load base shell styles BEFORE App so fiveDomains.css always wins over legacy full-screen scene rules.
import './styles/ink-theme.css';
import './styles/game-shell.css';
import App from './App';

import { SAVE_KEY } from './engine/saveEngine';
import { saveSession } from './store/saveSession';
import { useWorldStore as useGameStore } from './store/worldStore';

export function mount(host: HTMLElement) {
  window.addEventListener('storage', event => {
    if ((event.key === SAVE_KEY || event.key === null) && event.newValue !== saveSession.original()) {
      useGameStore.setState({ saveStatus: 'stale' });
    }
  });
  createRoot(host).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
