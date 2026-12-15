import { createRoot } from 'react-dom/client'
import { WorldFeature } from '../../src/rebuild/features/world'

// A refresh may reopen a volume. The URL carries only a view name, never
// player state, a branch pointer, an imported file or a preview confirmation.
const hash = location.hash.slice(1)
const initialVolume = hash === 'book' || hash === 'migration' ? hash : 'map'
createRoot(document.getElementById('world-root')!).render(
  <WorldFeature initialVolume={initialVolume} onVolume={volume => history.replaceState(null, '', '#' + volume)} />,
)
