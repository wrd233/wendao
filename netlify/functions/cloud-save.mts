import { getStore } from '@netlify/blobs';
import type { Config, Context } from '@netlify/functions';
import { cloudHandler, type CloudStore } from '../../src/cloud/server.ts';

export const config: Config = {
  path: '/api/cloud-save',
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip'], action: 'rate_limit' },
};

const handle = cloudHandler();

function blobs(deploy: Context['deploy']): CloudStore {
  const live = deploy.context === 'production' && deploy.published;
  if (!live && !/^[a-zA-Z0-9_-]{1,80}$/.test(deploy.id)) throw new Error('Unknown deploy');
  const name = live ? 'wendao-cloud-seals' : 'wendao-preview-' + deploy.id;
  const store = getStore({ name, consistency: 'strong' });
  return {
    async read(key) {
      const entry = await store.getWithMetadata(key, { type: 'text', consistency: 'strong' });
      if (!entry) return null;
      if (!entry.etag) throw new Error('Missing version');
      const data: unknown = JSON.parse(entry.data);
      return { etag: entry.etag, data };
    },
    async write(key, etag, record) {
      const condition = etag === null ? { onlyIfNew: true } : { onlyIfMatch: etag };
      return (await store.setJSON(key, record, condition)).modified;
    },
  };
}

export default function cloudSave(request: Request, context: Context) {
  return handle(request, context.ip, () => blobs(context.deploy));
}
