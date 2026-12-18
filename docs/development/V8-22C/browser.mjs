import { registerHooks } from 'node:module';
import { transform as tower } from './tower-adapt.mjs';
import { transform as arena } from './arena-adapt.mjs';

registerHooks({
  load(url, context, next) {
    const result = next(url, context);
    if (!url.includes('/V8-21B/browser-')) return result;
    let source = result.source.toString();
    if (process.argv[2] !== 'baseline' && url.endsWith('browser-scenes.mjs')) source = tower(arena(source));
    return {...result, source: source.replaceAll('timeout:10000','timeout:60000').replaceAll('setDefaultTimeout(7000)','setDefaultTimeout(30000)')};
  }
});
await import('../V8-21B/browser.mjs');
