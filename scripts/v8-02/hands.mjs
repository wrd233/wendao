// Actual Chromium contacts: hold the steering finger throughout a right-hand
// skill. Read projected positions, CSS and trusted events, never engine objects.
import assert from 'node:assert/strict';

const pad = '[data-ink=stick]';
const mode = '[data-ink=mode]';
const stage = '[data-ink-duel]';
const live = '[data-dream-view=live]';
const body = async (p, dream) => p.locator(dream ? live : stage).evaluate((host, dream) => {
  const field = host.querySelector('canvas');
  const r = field.getBoundingClientRect();
  const x = r.left + (dream ? r.width * Number(host.dataset.playerX) : Number(field.dataset.px));
  const y = r.top + (dream ? r.height * Number(host.dataset.playerY) : Number(field.dataset.py));
  const pad = host.querySelector('[data-ink=stick]');
  return {
    x: +x.toFixed(1), y: +y.toFixed(1), control: host.dataset.control, active: pad.dataset.active,
    moving: pad.dataset.moving, dashes: host.dataset.dashes, tick: host.dataset.tick,
    shift: ['--anchor-x', '--anchor-y', '--stick-x', '--stick-y'].map(k => pad.style.getPropertyValue(k)),
  };
}, dream);
const pilot = async (client, auto) => {
  const { p, use } = client;
  const button = p.locator(mode);
  if (await button.getAttribute('aria-pressed') !== String(auto)) await use(button);
  await p.locator(mode + '[aria-pressed=' + auto + ']').waitFor();
};
const centre = (p, selector) => p.locator(selector).evaluate(el => {
  const r = el.getBoundingClientRect();
  const x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
  if (!el.contains(document.elementFromPoint(x, y))) throw Error('控件受遮挡：' + el.getAttribute('aria-label'));
  return { x, y };
});

export async function grip(p) {
  const cdp = await p.context().newCDPSession(p);
  const send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const { x, y } = await centre(p, pad);
  const home = { x: x - 13, y: y + 9, id: 1 };
  const moved = { x: home.x + 33, y: home.y - 27, id: 1 };
  return {
    home, moved,
    press: () => send('touchStart', home),
    tremor: () => send('touchMove', { ...home, x: home.x + 2, y: home.y - 1 }),
    steer: () => send('touchMove', moved),
    strike: point => send('touchStart', moved, { ...point, id: 2 }),
    cancel: () => send('touchCancel'),
    release: () => send('touchEnd'),
    detach: () => cdp.detach(),
  };
}

async function mobile(client, dream) {
  const { p, check, snap, action } = client;
  const name = dream ? '幻境' : '登塔';
  const host = dream ? live : stage;
  const skill = dream ? '[data-ink=art]' : '[data-ink=dash]';
  const rects = await p.locator(host).evaluate(el => {
    const styles = ['canvas', '[data-ink=stick]', '[data-ink=art]'].map(k => {
      const node = el.querySelector(k);
      const { x, y, width, height } = node.getBoundingClientRect();
      const { touchAction, userSelect } = getComputedStyle(node);
      return { x, y, width, height, touchAction, userSelect };
    });
    return styles;
  });
  action(name + ' · 热区', { rects });
  check(rects.every(r => r.touchAction === 'none' && r.userSelect === 'none'), name + ' · 战场和双手区禁止页面手势');
  const [field, stick, art] = rects;
  check(stick.x + stick.width < 195 && stick.y > 620 && art.x > 195 && art.y > 620, name + ' · 左下摇杆右下技能');
  if (dream) check(stick.y + 1 >= field.y + field.height, '幻境摇杆热区完全在战场下方');
  await p.touchscreen.tap(field.x + field.width / 2, field.y + field.height / 2);
  const eventLog = await p.evaluateHandle(() => {
    const log = [];
    const monitor = event => log.push({
      event: event.type, trusted: event.isTrusted, finger: event.pointerId,
      control: event.target.closest('[data-ink]')?.dataset.ink,
    });
    const names = ['pointerdown', 'pointercancel', 'pointerup'];
    names.forEach(e => document.addEventListener(e, monitor, true));
    return () => { names.forEach(e => document.removeEventListener(e, monitor, true)); return log; };
  });
  const hand = await grip(p);
  try {
    await hand.press();
    await hand.tremor();
    await p.waitForTimeout(55);
    const start = await body(p, dream);
    check(start.control === 'auto' && start.active === 'true' && start.moving === 'false',
      name + ' · 中央触碰与微抖均不抢神识');
    check(start.shift.slice(0, 2).some(x => Math.abs(parseFloat(x)) > 2), name + ' · 按在偏心处，底盘随手偏移');
    await hand.steer();
    await p.locator(host + '[data-control=manual]').waitFor();
    await p.waitForTimeout(dream ? 330 : 165);
    const move = await body(p, dream);
    check(move.moving === 'true' && move.x > start.x && move.y < start.y, name + ' · 同一指接手并向右上移动');
    if (dream) {
      await snap('dream');
      await hand.release();
      await p.locator(pad + '[data-active=false]').waitFor();
      await p.locator(skill + '[data-ready=true]').waitFor({ timeout: 30000 });
      await hand.press();
      await hand.steer();
    }
    const right = await centre(p, skill);
    await hand.strike(right);
    if (dream) await p.locator(skill + '[data-ready=false]').waitFor({ timeout: 1600 });
    else await p.waitForFunction(n => +document.querySelector('[data-ink-duel]').dataset.dashes > n,
      +move.dashes, { timeout: 1600 });
    const hit = await body(p, dream);
    check(hit.active === 'true' && hit.moving === 'true', name + ' · 第二指按下已出招，第一指仍在移动');
    const gap = +Math.hypot(hit.x - hand.moved.x, hit.y - hand.moved.y).toFixed(1);
    check(gap > 72, name + ' · 实操左指离开人物至少 72px');
    await snap(dream ? 'dream-art' : 'stick');
    await hand.cancel();
    await p.locator(pad + '[data-active=false][data-moving=false]').waitFor();
    const released = await body(p, dream);
    check(released.shift.every(value => !value), name + ' · 取消后偏移归零');
    check(await p.evaluate(() => !scrollX && !scrollY && !getSelection()?.toString()), name + ' · 不滚屏、不选字');
    const log = await eventLog.evaluate(stop => stop());
    const contacts = log.filter(e => e.event === 'pointerdown').slice(-2);
    assert.deepEqual(contacts.map(e => e.control), ['stick', dream ? 'art' : 'dash']);
    check(contacts[0].finger !== contacts[1].finger && log.every(e => e.trusted) &&
      log.some(e => e.control === 'stick' && e.event === 'pointercancel'), name + ' · Chromium 原生双指与取消事件');
    action(name + ' · 双指', { start, move, hit, released, gap, log, left: hand.moved, right });
  } finally {
    await eventLog.dispose();
    await hand.detach();
  }
}

async function desktop(client, dream) {
  const { p, snap, check, action } = client;
  const host = dream ? live : stage;
  const start = await body(p, dream);
  await p.keyboard.down('ArrowUp');
  await p.keyboard.down('d');
  await p.locator(host + '[data-control=manual]').waitFor();
  await p.waitForTimeout(dream ? 350 : 160);
  const moved = await body(p, dream);
  check(moved.x > start.x && moved.y < start.y, '↑ + D 接管并右上移步 · ' + host);
  if (!dream) {
    await p.keyboard.press('Shift');
    await p.waitForFunction(n => +document.querySelector('[data-ink-duel]').dataset.dashes > n, +moved.dashes);
  }
  await snap(dream ? 'dream' : 'stick');
  await p.keyboard.up('ArrowUp');
  await p.keyboard.up('d');
  await pilot(client, true);
  const r = await p.locator(host + ' canvas').boundingBox();
  await p.mouse.move(r.x + r.width * .37, r.y + r.height * .57);
  await p.mouse.down();
  await p.locator(host + '[data-control=manual]').waitFor();
  await p.mouse.up();
  const end = await body(p, dream);
  check(end.control === 'manual', '鼠标可再次接手 · ' + host);
  action(dream ? '幻境 · 方向及鼠标' : '登塔 · 方向、极闪及鼠标', { start, moved, end });
}

export async function steering(client, dream) {
  await pilot(client, true);
  await client.p.waitForTimeout(230);
  if (client.touch) await mobile(client, dream); else await desktop(client, dream);
  await pilot(client, true);
  const after = await body(client.p, dream);
  client.check(after.control === 'auto', (dream ? '幻境' : '登塔') + ' · 一键交回神识');
}

// A secondary pointer has no synthetic click in Chromium. A player should
// still be able to call a halt without first letting go of the left thumb.
export async function twoHandPause(client) {
  const { p, action, check, phase, snap, use } = client;
  const hand = await grip(p);
  const pause = '[data-ink=pause]';
  const resume = '[data-ink=resume]';
  const right = await centre(p, pause);
  const trace = await p.evaluateHandle(() => {
    const events = [];
    const record = e => events.push({ type: e.type, trusted: e.isTrusted, primary: e.isPrimary, id: e.pointerId,
      key: e.target.closest('[data-ink]')?.dataset.ink });
    for (const name of ['pointerdown', 'pointerup', 'pointercancel']) document.addEventListener(name, record, true);
    return () => {
      for (const name of ['pointerdown', 'pointerup', 'pointercancel']) document.removeEventListener(name, record, true);
      return events;
    };
  });
  try {
    await hand.press();
    await hand.steer();
    await p.locator(pad + '[data-moving=true]').waitFor();
    const before = await body(p, false);
    await hand.strike(right);
    await p.waitForTimeout(180);
    const paused = await p.locator(resume).isVisible();
    const hit = await body(p, false);
    await snap('two-hand-pause');
    await hand.release();
    const events = await trace.evaluate(stop => stop());
    await trace.dispose();
    action('左手行走，右手暂停', { before, right, hit, paused, events });
    check(events.some(e => e.type === 'pointerdown' && e.key === 'pause' && e.trusted && !e.primary),
      '真实副指触到暂停键');
    if (phase === 'round1' && !paused) {
      action('待精修', { message: '移动时第二指无法暂停' });
      if (!await p.locator(resume).isVisible()) await use(pause);
    } else {
      check(paused && hit.active === 'false' && hit.moving === 'false', '右手暂停生效，左手不再漂移');
    }
  } finally {
    await hand.detach();
  }
}
