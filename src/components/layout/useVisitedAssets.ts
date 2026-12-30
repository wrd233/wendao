import { useEffect } from 'react';

// A tap may load a scene and its audio before the worker controls the tab.
// Only offer public, already requested assets to the worker's allowlist.
export function useVisitedAssets() {
  useEffect(() => {
    const workers = navigator.serviceWorker;
    if (!workers || !navigator.onLine) return;
    let observer: PerformanceObserver | undefined;
    const send = (urls: string[]) => {
      const paths = urls
        .filter(url => url.startsWith(location.origin + '/assets/'))
        .map(url => url.slice(location.origin.length))
        .filter(path => /^\/assets\/[\w.-]+\.(js|css|svg)$/.test(path));
      const files = [...new Set(paths)];
      for (let i = 0; i < files.length; i += 32) {
        workers.controller?.postMessage({ type: 'WARM_VIEW', paths: files.slice(i, i + 32) });
      }
    };
    const warm = () => {
      const visited = performance.getEntriesByType('resource');
      if (visited.length) return send(visited.map(entry => entry.name));

      // Resource Timing can be empty even with a buffered observer. Vite
      // leaves links for static dependencies, but not dynamic sound imports.
      const links = document.querySelectorAll<HTMLLinkElement>(
        'link[rel="modulepreload"],link[rel="stylesheet"]',
      );
      const known = new Set(Array.from(links, link => link.href));
      send([...known]);
      if (typeof PerformanceObserver === 'undefined' ||
          !PerformanceObserver.supportedEntryTypes?.includes('resource')) return;
      observer = new PerformanceObserver(list => {
        observer?.disconnect();
        send(list.getEntries().map(entry => entry.name).filter(url => !known.has(url)));
      });
      observer.observe({ type: 'resource', buffered: true });
    };
    if (workers.controller) warm();
    else workers.addEventListener('controllerchange', warm, { once: true });
    return () => {
      workers.removeEventListener('controllerchange', warm);
      observer?.disconnect();
    };
  }, []);
}
