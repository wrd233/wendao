import { useSyncExternalStore } from 'react';
import { useWorldStore } from '../store/worldStore';
import './update.css';

interface InstallRequest extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface Window {
    inkInstall?: InstallRequest;
  }
}

const subscribers = new Set<() => void>();
let enabled = false;
let justInstalled = false;
function snapshot() {
  const installed = justInstalled || window.matchMedia('(display-mode: standalone)').matches ||
    'standalone' in navigator && navigator.standalone === true;
  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const installHint = apple ? '在浏览器轻点「分享」，再选「添加到主屏幕」。'
    : '在浏览器菜单中选「添加到主屏幕」或「安装」。';
  return { enabled, installed, canInstall: !installed && !!window.inkInstall, installHint };
}
let state: ReturnType<typeof snapshot> | undefined;
function publish() {
  state = snapshot();
  subscribers.forEach(listener => listener());
}
function subscribe(fn: () => void) {
  subscribers.add(fn);
  return () => { subscribers.delete(fn); };
}

export function usePwa() {
  return useSyncExternalStore(subscribe, () => state ??= snapshot());
}

export async function installPwa() {
  const request = window.inkInstall;
  if (!request) return false;
  delete window.inkInstall;
  publish();
  try {
    await request.prompt();
    return (await request.userChoice).outcome === 'accepted';
  } catch {
    return false;
  }
}

export async function clearPwaCache() {
  try {
    // Let the worker fence off pending image writes. Never delete boot code,
    // the offline document, saves or unrelated caches on this origin.
    const worker = navigator.serviceWorker?.controller;
    if (worker && typeof MessageChannel !== 'undefined') {
      const cleared = await new Promise<boolean>(resolve => {
        const { port1, port2 } = new MessageChannel();
        const timeout = window.setTimeout(() => finish(false), 2500);
        function finish(ok: boolean) {
          window.clearTimeout(timeout);
          port1.close();
          resolve(ok);
        }
        port1.onmessage = event => finish(event.data === true);
        worker.postMessage({ type: 'CLEAR_ART' }, [port2]);
      });
      if (cleared) return true;
    }
    // No controller or a previous worker without the clearing protocol.
    const names = (await caches.keys()).filter(name => name.startsWith('wendao:ink:v1:') && name.endsWith(':art'));
    await Promise.all(names.map(name => caches.delete(name)));
    return true;
  } catch {
    return false;
  }
}

function canLeave() {
  return !document.hidden && navigator.onLine &&
    !!document.querySelector('.app-shell[data-update-ready] .hub-mountain:not([data-watching=true])')?.getClientRects().length &&
    !document.querySelector('dialog[open],[aria-modal=true],.quiet-return,.save-warning,.quest-receipt') &&
    useWorldStore.getState().saveStatus === 'ready';
}

function saveForUpdate() {
  if (!canLeave()) return false;
  useWorldStore.getState().saveNow();
  return canLeave();
}

function warmFirstVisit(controller: ServiceWorker) {
  const displayed = Array.from(document.images)
    .filter(image => image.complete && image.naturalWidth)
    .map(image => image.currentSrc)
    .filter(url => url.startsWith(location.origin + '/art/'));
  const used = performance.getEntriesByType('resource')
    .map(entry => entry.name)
    .filter(url => url.startsWith(location.origin + '/assets/'));
  const paths = [...displayed, ...used].map(url => url.slice(location.origin.length));
  controller.postMessage({ type: 'WARM_VIEW', paths: [...new Set(paths)] });
}

// Called after mounting and drawing. A waiting worker never reloads a tab on
// its own. Only the initiating, still-safe writer may refresh its own page.
export function startPwa() {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const workers = navigator.serviceWorker;
  let registration: ServiceWorkerRegistration | undefined;
  let requested: ServiceWorker | undefined;
  let note: HTMLButtonElement | undefined;
  let lastCheck = Date.now();

  const standalone = window.matchMedia('(display-mode: standalone)');
  standalone.addEventListener('change', publish, { signal });
  window.addEventListener('appinstalled', () => {
    justInstalled = true;
    delete window.inkInstall;
    publish();
  }, { signal });
  window.addEventListener('beforeinstallprompt', publish, { signal });
  publish();

  function ready() {
    if (signal.aborted) return;
    enabled = !!registration?.active;
    publish();
    if (!registration?.waiting || !workers.controller) {
      note?.remove();
      note = undefined;
      return;
    }
    if (note) return;
    note = document.createElement('button');
    note.type = 'button';
    note.dataset.inkUpdate = '';
    note.textContent = '仙山已换新卷 · 轻点更新';
    note.addEventListener('click', () => {
      if (!registration?.waiting || !saveForUpdate()) return;
      requested = registration.waiting;
      requested.postMessage({ type: 'SKIP_WAITING' });
    }, { signal });
    document.body.append(note);
  }

  function watchInstall() {
    const next = registration?.installing;
    next?.addEventListener('statechange', () => {
      if (next.state === 'installed' || next.state === 'redundant') window.setTimeout(ready, 0);
    }, { signal });
  }

  async function register() {
    if (!workers || !window.isSecureContext || signal.aborted) return;
    try {
      workers.addEventListener('controllerchange', () => {
        const active = workers.controller;
        if (active && requested === active && saveForUpdate()) {
          window.location.reload();
          return;
        }
        requested = undefined;
        ready();
        if (active) warmFirstVisit(active);
      }, { signal });
      registration = await workers.register('/sw.js', { scope: '/', updateViaCache: 'none' });
      if (signal.aborted) return;
      watchInstall();
      registration.addEventListener('updatefound', watchInstall, { signal });
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && navigator.onLine && Date.now() - lastCheck >= 3600000) {
          lastCheck = Date.now();
          void registration?.update().catch(() => {});
        }
      }, { signal });
      ready();
      void workers.ready.then(ready);
    } catch {
      enabled = !!workers.controller;
      if (!signal.aborted) publish();
    }
  }

  const cancel = 'requestIdleCallback' in window
    ? (() => {
      const id = window.requestIdleCallback(() => void register(), { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    })()
    : (() => {
      const id = setTimeout(() => void register(), 250);
      return () => clearTimeout(id);
    })();
  return () => {
    lifetime.abort();
    cancel();
    note?.remove();
  };
}
