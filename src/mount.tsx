import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
// Keep only the mountain, shell and always-live rituals on the first request.
// Scene-specific sheets travel with their panels (layout/prefetch.ts).
import './styles/ink-theme.css';
import './styles/game-shell.css';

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
