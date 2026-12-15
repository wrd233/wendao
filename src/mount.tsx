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
import { useWorldStore as useGameStore } from './store/worldStore';

import './styles/landscapes.css';
import './styles/spirit.css';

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
