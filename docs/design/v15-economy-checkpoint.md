# V15 经济线接续记录
1. 工作树 /Users/wangrundong/work/wendao-v15/codex-economy，分支 v15/codex-economy。
2. 起点 51d7993656ea3dc5174e6cc88e0febb79cbb471f，按 docs/v15-dispatch/01_codex1_economy.md 顺序施工。
3. M1 已推送 b99d0f02ebe0c79c059f7b55f1f1cdd5fd08b981，结算 5 个真红灯已修。
4. M2 已推送 182de0cc65ebc2c8a78b5e46d5c6616e039c6512，V22 硬切、原子云恢复、双端新档刷新已验。
5. M3 已推送 cb9f922e0dc31182eb3e9d04fde5afc5bc20dc00，542 测试通过，初缘 P50 21、P99 50。
6. 用户已允许最小直接依赖及相关测试，不再等待 M2 授权。
7. 禁改 Codex 2 全部独占路径和 src/cloud/recovery.ts，后者基线 blob 为 e702c838db8feeb9ff79a3e4d43e6fc6ce8740cb。
8. 保留 types/game.ts 占位，不改 investment.ts 适配，Wave 2 统一切换。
9. 每条命令先 export PATH="/opt/homebrew/opt/node@24/bin:$PATH"。
10. M4 已完成，完整提交号运行 git log -1 --format=%H -- scripts/research/v15-economy/rates.csv。
11. 器魄 F65 每 90 分钟 6，F200 每 8 小时 34，自动消费按主兵剩余升星价保留。
12. 历史常规 13 修后 80 级五星，主动 41 D30 第 26 世 F51，两者均复现并校准。
13. 16 组回放已收齐，脚本与四张 CSV 在 scripts/research/v15-economy，复跑见其 README.md。
14. M4 typecheck、275 项单测、构建通过，零循环，双端预览新档与 D7 刷新已验。
15. 七道配置已集中于 src/data/progressionEconomy/study.ts。
16. 下一步 M5 依次 npm run typecheck、npm run test、npm run build、git diff --stat v15/base..HEAD。
17. 再核对授权边界，写 ≤120 行 docs/design/v15-economy-handoff.md，单独提交并 git push origin v15/codex-economy。
18. 若交接文件已随 M5 推送，以交接为准，勿重复施工。
19. 续跑指令可用「按检查点从 M5 续跑，允许最小直接依赖及相关测试，仍保护 Codex 2 和 recovery.ts」。
