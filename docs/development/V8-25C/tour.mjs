import { createRequire } from 'node:module';
import { preview } from 'vite';
import { resolve } from 'node:path';
import fs from 'node:fs';
const [dist, out, fixtures, ...only] = process.argv.slice(2);
const server = await preview({
  configFile: false,
  publicDir: false,
  build: { outDir: resolve(dist) },
  preview: { host: '127.0.0.1', port: 0 },
});
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
const browser = await createRequire(import.meta.url)(process.env.PW_PATH).chromium.launch();
fs.mkdirSync(out, { recursive: true });
const rows = process.env.DESKTOP_ONLY
  ? JSON.parse(fs.readFileSync(out + '/tour.json')).filter((x) => x.prefix.startsWith('phone'))
  : [];
try {
  for (const phone of process.env.DESKTOP_ONLY ? [false] : [true, false])
    for (const file of ['sword', 'sect0']) {
      const state = JSON.parse(fs.readFileSync(fixtures + '/' + file + '.v21.json'));
      state.unlockedSystems = [...new Set([...state.unlockedSystems, 'arena', 'combat', 'gear'])];
      state.sceneIntrosSeen = state.unlockedSystems;
      for (const id of only.length ? only : ['quest', 'retreat', 'arena', 'combat', 'gear']) {
        const ctx = await browser.newContext({
          viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
          isMobile: phone,
          hasTouch: phone,
          serviceWorkers: 'block',
          reducedMotion: 'reduce',
        });
        const p = await ctx.newPage();
        const prefix = (phone ? 'phone' : 'desktop') + '-' + file + '-' + id;
        const row = { prefix, errors: [], inputs: [] };
        rows.push(row);
        p.setDefaultTimeout(45000);
        p.on('pageerror', (e) => row.errors.push(e.message));
        p.on('console', (e) => {
          if (e.type() === 'error') row.errors.push(e.text());
        });
        await p.clock.setFixedTime(state.lastSavedAt + (id === 'retreat' ? 28800000 : 0));
        await p.addInitScript(
          (s) => localStorage.setItem('wendao_changsheng_save_v1', JSON.stringify(s)),
          state,
        );
        const click = async (selector) => {
          row.inputs.push(selector);
          await p.locator(selector).first()[phone ? 'tap' : 'click']();
        };
        const shot = async (suffix) => {
          await p.waitForTimeout(500);
          await p.screenshot({ path: out + '/' + prefix + suffix + '.jpg', quality: 85 });
          row[suffix || 'text'] = await p.locator('body').innerText();
        };
        try {
          await p.goto(origin);
          if (id === 'retreat') await p.getByText('出关简报', { exact: true }).first().waitFor();
          else {
            await p.waitForSelector('.hub-mountain');
            await p.waitForTimeout(600);
            if (id === 'quest') await click('button:has-text("仙途录"):visible');
            else {
              const dock = '[data-hub-entry=dock-' + id + ']:visible';
              if (await p.locator(dock).count()) await click(dock);
              else {
                await click('[data-hub-entry=gates]');
                await click('[data-route=' + id + ']');
              }
              await p.waitForSelector(id === 'gear' ? '.zz' : '.scene-info-btn');
              if (id === 'combat') {
                if (!(await p.locator('[data-tower=prepare]').isVisible()))
                  await click('[data-tower=options]');
                await click('[data-tower=prepare]');
                await p.waitForSelector('[data-tower=ready]');
              }
            }
          }
          await shot('');
          if (id === 'combat' && !process.env.SKIP_BATTLE) {
            await click('[data-tower=ready]');
            await click('[data-guide=tower-enter]');
            await p.waitForSelector('[data-tower=retry],[data-tower=rematch]', { timeout: 150000 });
            await shot('-result');
          }
        } catch (e) {
          row.errors.push(e.message.slice(0, 250));
          await shot('-failure');
        }
        console.log(prefix, row.errors);
        await ctx.close();
        fs.writeFileSync(out + '/tour.json', JSON.stringify(rows, null, 2));
      }
    }
} finally {
  await browser.close();
  await server.close();
}
if (rows.some((r) => r.errors.length)) process.exitCode = 1;
