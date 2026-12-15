import { createRoot } from 'react-dom/client'
import { HeavenPage } from './HeavenPage'

const root = document.getElementById('heaven')
if (!root) throw Error('找不到问鼎长生页面挂载点')
const slot = new URLSearchParams(location.search).get('slot') ?? undefined
createRoot(root).render(<HeavenPage slot={slot} />)
