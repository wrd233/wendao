import { audit, profiles } from './driver.mjs';
await audit('baseline', async one => {
  for (const profile of profiles) {
    await one(profile, 'old', { v20: profile[2] }, async ({ shot, use, button, ready, check, read }) => {
      await shot('lamp');
      await use('[data-hub-entry=gates]', '游历山门');
      await use(button('轮回台'), '轮回台');
      await ready('[data-guide=prestige-rebirth]');
      await shot('altar');
      await use('[data-guide=prestige-rebirth]', '兵解重修');
      await ready('[data-sheet="prestige:confirm"]');
      await shot('farewell');
      await use(button('确认兵解重修'), '确认兵解');
      await ready('[data-guide=destiny-choice]');
      await use('[data-guide=destiny-choice] button:first-child', '择命');
      await use(button('择此命格'), '应命');
      await use('.scene-back-btn', '归山');
      await ready('.hub-mountain');
      const s = await read();
      check(s.reincarnationCount === 1 && !!s.activeDestinyId, '兵解、择命');
      await shot('home');
    });
  }
});
