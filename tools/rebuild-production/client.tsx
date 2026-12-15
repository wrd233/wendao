import { startProduction } from '../../src/rebuild/features/production'

declare const __G07_ONLY__: boolean
const host = document.getElementById('root')!
if (typeof __G07_ONLY__ === 'undefined') host.textContent = '请从独立山居入口打开。'
else startProduction(host)
