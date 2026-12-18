// Chrome's observed navigation and resource transfers before the first gameplay input.
// Do not combine transferSize (includes protocol overhead) with asset body bytes.
export async function coldRecorder(page, origin) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  const traffic = new Map();
  function path(url) {
    const u = new URL(url);
    return u.origin === origin ? u.pathname : null;
  }
  const include = p => p && (p === '/' || p === '/index.html' || /\.(js|css)$/.test(p));
  cdp.on('Network.requestWillBeSent', e => {
    const p = path(e.request.url);
    if (include(p)) traffic.set(e.requestId, {
      path: p,
      kind: e.type,
      initiator: e.initiator.type,
      bodyChunkBytes: 0,
      received: false,
      finished: false
    });
  });
  cdp.on('Network.responseReceived', e => {
    const r = traffic.get(e.requestId);
    if (!r) return;
    const h = Object.fromEntries(Object.entries(e.response.headers).map(([k, v]) => [k.toLowerCase(), v]));
    Object.assign(r, {
      received: true,
      status: e.response.status,
      protocol: e.response.protocol,
      contentEncoding: h['content-encoding'] || 'identity',
      mime: e.response.mimeType,
      fromDiskCache: e.response.fromDiskCache,
      fromServiceWorker: e.response.fromServiceWorker
    });
  });
  cdp.on('Network.dataReceived', e => {
    const r = traffic.get(e.requestId);
    if (r) r.bodyChunkBytes += e.dataLength;
  });
  cdp.on('Network.loadingFinished', e => {
    const r = traffic.get(e.requestId);
    if (r) Object.assign(r, {
      finished: true,
      wireBytes: e.encodedDataLength
    });
  });
  cdp.on('Network.loadingFailed', e => {
    const r = traffic.get(e.requestId);
    if (r) r.failure = e.errorText;
  });
  return {
    async sample(stage) {
      const readTimings = () => {
        const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
        return entries.filter(e => {
          const u = new URL(e.name);
          return u.origin === location.origin && (u.pathname === '/' || u.pathname === '/index.html' || /\.(js|css)$/.test(u.pathname));
        }).map(e => ({
          path: new URL(e.name).pathname,
          type: e.entryType === 'navigation' ? 'navigation' : e.initiatorType,
          encodedBodyBytes: e.encodedBodySize,
          decodedBodyBytes: e.decodedBodySize,
          transferBytes: e.transferSize,
          startMs: Math.round(e.startTime),
          responseEndMs: Math.round(e.responseEnd)
        }));
      };
      // The test clock can replace the page-world performance facade. Read the
      // native navigation timeline in Chromium's own isolated JS world instead.
      const {
        frameTree
      } = await cdp.send('Page.getFrameTree');
      const {
        executionContextId
      } = await cdp.send('Page.createIsolatedWorld', {
        frameId: frameTree.frame.id,
        worldName: 'v821a-cold-timing'
      });
      const {
        result
      } = await cdp.send('Runtime.evaluate', {
        expression: '(' + String(readTimings) + ')()',
        contextId: executionContextId,
        returnByValue: true
      });
      const timings = Array.isArray(result.value) ? result.value : [];
      return {
        stage,
        cdp: [...traffic.values()].map(x => ({
          ...x
        })),
        timings,
        cdpBodyBytes: [...traffic.values()].reduce((n, e) => n + e.bodyChunkBytes, 0),
        cdpWireBytes: [...traffic.values()].reduce((n, e) => n + (e.wireBytes ?? 0), 0),
        timingAvailable: timings.length > 0,
        observedTimingBodies: timings.length ? timings.reduce((n, e) => n + e.encodedBodyBytes, 0) : null,
        browserWireEstimate: timings.length ? timings.reduce((n, e) => n + e.transferBytes, 0) : null,
        cdpIncomplete: [...traffic.values()].filter(x => !x.finished).map(x => x.path)
      };
    },
    close: () => cdp.detach()
  };
}
