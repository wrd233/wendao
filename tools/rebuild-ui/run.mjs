import { parseArgs } from 'node:util';
import { buildR10, startDev, startPreview } from './server.mjs';

const usage = 'node tools/rebuild-ui/run.mjs build | dev [--port 47061] | preview [--port 47062]';
const { values, positionals } = parseArgs({
  options: { port: { type: 'string' } },
  allowPositionals: true,
});
const [command] = positionals;
if (positionals.length !== 1 || !['build', 'dev', 'preview'].includes(command)) {
  throw new Error(usage);
}

if (command === 'build') {
  if (values.port !== undefined) throw new Error(usage);
  await buildR10({ auditDefault: true });
  console.log('生产预览（重新构建）：node tools/rebuild-ui/run.mjs preview --port 47062');
} else {
  const port = Number(values.port ?? (command === 'dev' ? 47061 : 47062));
  if (!Number.isInteger(port) || port < 1 || port > 65535 || port === 5173 || port === 4173) {
    throw new Error('请选择 1–65535 的空闲端口，不共用经典版 5173 / 4173。');
  }
  const service = command === 'dev' ? await startDev(port) : await startPreview(await buildR10(), port);
  const stop = async () => {
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
    await service.close();
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  console.log('成熟版 · 问鼎长生 R10 · ' + command + ': ' + service.url);
  console.log('仅监听本机，Ctrl+C 停止。');
}
