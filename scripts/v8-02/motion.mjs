// Deliberately stall only this navigation (not a performance measurement).
// The player must be able to leave before the chunk arrives and immediately
// return via another doorway, without losing focus or opening two sheets.
async function challenge(client, reduced) {
  await client.fresh(reduced);
  const { p, use, check, action, snap, touch, phase } = client;
  const verify = (ok, message) => {
    if (!ok && phase === 'round1') action('待精修', { message, reduced });
    else check(ok, message);
  };
  let release;
  let held = false;
  const wait = new Promise(resolve => { release = resolve; });
  const origin = new URL(p.url()).origin;
  const panel = url => url.origin === origin && /^\/assets\/CombatPanel-[^/]+\.js$/.test(url.pathname);
  await p.route(panel, async route => {
    held = true;
    await wait;
    await route.continue();
  }, { times: 1 });
  const focused = selector => p.evaluate(sel => document.activeElement?.matches(sel), selector);
  const paper = p.locator('dialog[open]');
  const scene = p.locator('.game-scene[data-scene=combat]');
  const door = p.locator('.scene-opening .scene-back-btn');
  try {
    await Promise.all([p.waitForRequest(request => panel(new URL(request.url()))), use('.peak-combat')]);
    await door.waitFor();
    if (!reduced) await snap('slow-arrival', 270);
    verify(await focused('#active-system') && held, '塔门未开时，焦点已离开旧画卷');
    await use(door);
    await p.locator('.hub-mountain').waitFor();
    verify(await focused('.peak-combat'), '分包未到也能归山，回到原山门');
  } finally {
    release();
  }

  await use('[data-hub-entry="dock-combat"]');
  await scene.waitFor();
  await use('.scene-info-btn');
  await paper.waitFor();
  if (!reduced) await snap('tower-help', 250);
  const hints = await paper.locator('.scene-guide-tips').innerText();
  verify(hints.includes('交给神识') && hints.includes('WASD') === !touch,
    touch ? '触屏提示摇杆接手，不塞键盘速查' : '桌面保留键盘速查和托管说明');
  const motion = await p.evaluate(() => {
    const ms = value => Math.round(parseFloat(value) * 1000);
    const time = selector => ms(getComputedStyle(document.querySelector(selector)).animationDuration);
    const shade = getComputedStyle(document.querySelector('.v5-shell'), '::after');
    return {
      entry: time('.game-scene'), route: time('[data-tower-floor]'), sheet: time('dialog[open]'),
      wash: ms(shade.transitionDuration), passesInput: shade.pointerEvents === 'none',
    };
  });
  action('转场时长（CSS 毫秒）', { ...motion, reduced });
  verify([motion.entry, motion.route, motion.sheet, motion.wash].every(ms =>
    reduced ? ms === 0 : ms >= 160 && ms <= 240) && (reduced || motion.passesInput),
  reduced ? '减少动态不播放切页、纸页或墨幕动画' : '场景、塔门、速查与墨幕 160–240ms，墨幕不截点击');
  if (!touch) {
    const heading = await paper.locator('h2').first().boundingBox();
    await p.mouse.move(heading.x + 10, heading.y + heading.height / 2);
    await p.mouse.down();
    await p.mouse.move(4, 4, { steps: 4 });
    await p.mouse.up();
    verify(await paper.count() === 1, '从纸内拖到纸外不等于关闭');
  }
  if (touch) await p.touchscreen.tap(4, 4);
  else await p.keyboard.press('Escape');
  await paper.waitFor({ state: 'detached' });
  verify(await focused('.scene-info-btn'), '合卷只退一层，焦点回到问号');
  // Don't wait for a transition or Playwright's button-stability delay.
  const back = await scene.locator('.scene-back-btn').boundingBox();
  const center = [back.x + back.width / 2, back.y + back.height / 2];
  if (touch) await p.touchscreen.tap(...center);
  else await p.mouse.click(...center);
  await p.locator('.hub-mountain').waitFor();
  verify(await focused('[data-hub-entry="dock-combat"]') && await paper.count() === 0,
    '合卷立即点归山，焦点回到灵犀坞而非同名山门');

  if (reduced) return;
  const landmark = '[data-hub-entry="meridian"]';
  const meridian = p.locator('.game-scene[data-scene=meridian]');
  await use(landmark);
  await meridian.waitFor();
  const targets = await meridian.locator('.scene-back-btn,.scene-info-btn').evaluateAll(buttons => buttons.map(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return { title: el.ariaLabel, width, height, hit: el.contains(document.elementFromPoint(x + width / 2, y + height / 2)) };
  }));
  action('经脉顶栏', { targets });
  verify(await focused('#active-system') && targets.length === 2 &&
    targets.every(t => t.width >= 44 && t.height >= 44 && t.hit), '经脉入场有焦点，归山与速查均可点且至少 44px');
  if (touch) await use(meridian.locator('.scene-back-btn'));
  else await p.keyboard.press('Escape');
  await p.locator('.hub-mountain').waitFor();
  verify(await focused(landmark), '离开经脉回到原山门');
}

export async function checkMotion(client) {
  for (const reduced of [false, true]) {
    try {
      await challenge(client, reduced);
    } catch (error) {
      if (client.phase !== 'round1') throw error;
      client.action('转场首轮诊断', { reduced, error: String(error) });
    }
  }
}
