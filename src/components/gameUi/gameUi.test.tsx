import { expect, it } from 'vitest';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { build } from 'esbuild';
import { GameSlotGrid, StatDeltaRow, JadePopover, ActionForgeButton, VictoryLootTray } from './index';
import stage from '../relic/Stage.tsx?raw';
import gear from '../panels/GearPanel.tsx?raw';
import kit from '../panels/tower/TowerPreparation.tsx?raw';
import ribbon from '../panels/tower/BuildRibbon.tsx?raw';
import combat from '../panels/CombatPanel.tsx?raw';
import overlay from '../panels/tower/TowerOverlay.tsx?raw';
import quest from '../modals/QuestScrollSheet.tsx?raw';
import meridian from '../panels/MeridianPanel.tsx?raw';
import tribulation from '../modals/TribulationModal.tsx?raw';
import daoBody from '../modals/DaoBodySheet.tsx?raw';
import daoLadder from '../layout/DaoLadderSheet.tsx?raw';
import curated from '../modals/CuratedPickModal.tsx?raw';
import battleLoot from '../panels/tower/BattleLoot.tsx?raw';
import retreatActions from '../layout/RetreatActions.tsx?raw';
import cave from '../panels/CavePanel.tsx?raw';
import caveCampaign from '../panels/cave/Campaign.tsx?raw';
import alchemy from '../panels/AlchemyPanel.tsx?raw';
import refining from '../panels/RefiningPanel.tsx?raw';
import forgeHall from '../panels/ForgeHallPanel.tsx?raw';
import annalsHall from '../panels/AnnalsHallPanel.tsx?raw';
import market from '../panels/MarketPanel.tsx?raw';
import commonMarket from '../panels/market/CommonMarket.tsx?raw';
import nightMarket from '../panels/market/NightMarket.tsx?raw';
import seekingMarket from '../panels/market/SeekingMarket.tsx?raw';

for (const [name, source] of Object.entries({
  stage,
  gear,
  kit,
  ribbon,
  combat,
  overlay,
  quest,
  meridian,
  tribulation,
  daoBody,
  daoLadder,
  curated,
  battleLoot,
  retreatActions,
  cave,
  caveCampaign,
  alchemy,
  refining,
  forgeHall,
  annalsHall,
  market,
  commonMarket,
  nightMarket,
  seekingMarket,
})) {
  it(name + ' 主面板没有折叠条、下拉框与系统彩色 Emoji', () => {
    expect(source.match(/<\s*details/gi) ?? []).toHaveLength(0);
    expect(source).not.toMatch(/<select\b/i);
    expect(source).not.toMatch(/💎|🔥|⚔️|🛡️|✨/);
  });
}

const ranks = ['common', 'rare', 'epic', 'mythic', 'immortal'] as const;
const noop = () => {};
it('器匣保留完整名称、佩戴标识与唯一选中框', () => {
  const html = render(
    <GameSlotGrid
      label="器匣"
      selected="epic"
      onPick={noop}
      items={ranks.map((rank) => ({
        id: rank,
        rank,
        name: '太初玄天青竹剑',
        icon: '剑',
        badge: '+3',
        dot: 'worn',
      }))}
    />,
  );
  for (const rank of ranks) expect(html).toContain('data-grade="' + rank + '"');
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  expect(html).toContain('aria-label="太初玄天青竹剑 +3 已佩"');
  expect(html).toContain('data-dot="worn"');
});
it('三向对比及单位', () => {
  const html = render(
    <StatDeltaRow
      rows={[3, 1, 2].map((after) => ({
        label: String(after),
        before: 2,
        after,
        unit: '%',
        format: (n) => n.toFixed(1),
      }))}
    />,
  );
  for (const value of ['▲ 3.0%', '▼ 1.0%', '＝ 2.0%']) expect(html).toContain(value);
});
it('缺资禁用，费用保留', () => {
  const html = render(
    <ActionForgeButton affordable={false} cost="缺 12">
      强化
    </ActionForgeButton>,
  );
  expect(html).toContain('disabled=""');
  expect(html).toContain('data-short="true">缺 12');
});
it('初始玉简未展开，战利品平铺', () => {
  const html = render(
    <>
      <JadePopover title="来历">隐藏正文</JadePopover>
      <VictoryLootTray
        first
        floor={5}
        time="3 息"
        home={noop}
        next={noop}
        items={[{ id: 'a', name: '灵石', icon: '石', detail: '出处' }]}
      />
    </>,
  );
  expect(html).not.toMatch(/隐藏正文|出处/);
  for (const text of ['首胜', '第 5 层', '灵石', '归山', '再登下层', 'aria-haspopup="dialog"'])
    expect(html).toContain(text);
});

// The repository's default Vitest environment is Node. Use an external Playwright
// installation for native dialog focus, backdrop and keyboard semantics.
const pw = import.meta.env.VITE_UI_PW;
it.runIf(pw)(
  '方向键、回车、玉简 Esc 与遮罩、托盘点格及焦点归还',
  async () => {
    const { chromium } = await import(/* @vite-ignore */ pw);
    const bundle = await build({
      stdin: {
        resolveDir: '.',
        loader: 'tsx',
        contents: `
 import {createRoot} from 'react-dom/client'
 import {GameSlotGrid,JadePopover,VictoryLootTray} from './src/components/gameUi'
 const item={id:'a',name:'青竹剑',icon:'剑',detail:'来自锁妖塔'}
 createRoot(document.body).render(<>
  <GameSlotGrid label="器匣" items={[item,{...item,id:'b'}]} onPick={id=>document.title=id}/>
  <JadePopover staticReading title="说明">器物来历</JadePopover>
  <VictoryLootTray first floor={5} time="3 息" items={[item]} home={()=>{}}/>
 </>)
 `,
      },
      jsx: 'automatic',
      loader: { '.css': 'empty' },
      bundle: true,
      write: false,
    });
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      page.setDefaultTimeout(3000);
      await page.addScriptTag({ content: bundle.outputFiles[0].text });
      await page.locator('.ui-slot').first().press('ArrowRight');
      expect(await page.locator('details').count()).toBe(0);
      await page.keyboard.press('Enter');
      expect(await page.title()).toBe('b');
      for (const selector of ['.ui-info', '.ui-loot .ui-slot']) {
        const trigger = page.locator(selector);
        await trigger.click();
        expect(await page.locator('dialog[open]').innerText()).toContain(
          selector === '.ui-info' ? '器物来历' : '来自锁妖塔',
        );
        if (selector === '.ui-info') await page.keyboard.press('Escape');
        else await page.mouse.click(2, 2);
        await page.locator('dialog').waitFor({ state: 'detached' });
        expect(
          await page.evaluate((sel: string) => document.activeElement === document.querySelector(sel), selector),
        ).toBe(true);
      }
    } finally {
      await browser.close();
    }
  },
  20000,
);
