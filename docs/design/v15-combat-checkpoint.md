# V15 战斗线跨窗口检查点
1. 分支 `v15/codex-combat`，起点 `51d7993656ea3dc5174e6cc88e0febb79cbb471f`。
2. 已推送 M1 `3d9be4c6a19b9728c7ec8645d36047fc5a55df6d`。
3. 已推送 M2 `dd99ed607ee46e1bfc41cb323f72576ff71e4d59`。
4. 续跑前查 `git status -sb` 及远端 SHA，保留未提交的 M3 进度。
5. 在独立 worktree 用 Node 24，执行手册为 `docs/v15-dispatch/02_codex2_combat.md`。
6. 不改 worldStore、saveEngine、types/game、经济与历史档案。
7. M1 已清理三处迁移读取，接线入口 `src/engine/combatBudget/quote.ts`。
8. M2 入口在 `src/engine/towerInk/{ticketLedger,observation,practiceArena}.ts`。
9. 试演无结算，真实 Store 接线留给 Wave 2。
10. M3 已追到 14G2 第 65 关 tick 5029 追锋触发装备 10% 斩杀。
11. 复现实验用 `node scripts/research/v15-combat/reproduce.mjs`。
12. 已跑七域压力、608 静态点、116 场边界、冷 16 热 320 次报价。
13. 378 对复测，旧 33 条剩 4 条，19 条新增，未见胜转败。
14. 首轮全量 355 文件，16 组拆分后零超时，最长子例 2338 ms。
15. 下一步核查完整连闯第 65 关与百层档第 101 关 643 tick 基线。
16. 经济结算 5 条基线失败保留给 Codex 1，禁止改经济文件。
17. M3 复跑 typecheck、全量 Vitest、build 后立即提交推送。
18. M4 再按手册跑三项及 diff，核对白名单和远端，交接限 120 行。
19. 有后续提交时以 `v15-combat-handoff.md` 和远端分支为准。
