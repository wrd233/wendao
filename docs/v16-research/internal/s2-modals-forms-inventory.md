# S2 · 全站弹窗、浮层、表单与交互打断点

基线 `93710ee938cedc473f05170d2dc3ae14164d4200`，`src` 树 `4c4daa85b1e73aa6f209ae2dad642b2f4d25975f`。全部为该提交的仓库根相对文件与行号。

## 1. 总账与计数规则

在被冻结的树里，用锁版 TypeScript 5.9.3 的 JSX AST 扫描全部 296 个 TSX 文件。排除 .test/.spec/__tests__/tests 后计 262 个非测试文件；包括展示台及旧入口，不能据此声称普通新号全部看过。源码位置不乘循环次数，不把可重复调用、实例数、实际展示次数或真人体验混成同一分母。入口：`src/main.tsx:29`、`src/App.tsx:100`。

|对象|开标签/调用点|不同文件|如何理解|
|---|---:|---:|---|
|InkDialog|40|32|包括被 InkSheet/JadeCard 包装使用|
|InkSheet|139|41|包括共用 id、条件分支与加载占位|
|JadeCard|5|5|包括 JadePopover 内部挂载|
|JadePopover|36|15|包括 JadeReading 本身的包装|
|JadeReading|3|2|阅读包装，不再新增一种原生模态|
|dialog|19|19|含 InkDialog 底层，不与上述相加|
|非原生 role=dialog|9|9|3 个同时有 aria-modal=true；含提示和信息泡，非全都 showModal。|
|React createPortal|16|16|含转入 hero、状态/特效、教学提示等；并非 16 个附加弹窗。|
|题定六种原生标签|127|47|select 10、input 32、fieldset 5、details 36、summary 36、kbd 8。details 与 summary 可成对、kbd 是按键说明。|
|补列 textarea / form|4 / 4|2 / 4|不并入 127。|

三种指定封装共 **184 处 / 75 个不同文件**，其中 3 处是 InkSheet→InkDialog、JadeCard→InkDialog、JadePopover→JadeCard 自身实现，余 181 个非这三处内层的调用点。一个页面可有多个 id，同一流程可轮换载入/操作/结果窗，不能写成“184 个独立业务弹窗”。

公共行为：`src/components/modals/InkDialog.tsx:20`–`src/components/modals/InkDialog.tsx:35` 挂载调用 showModal，卸载关闭并在无别的 open dialog 且原触发对象仍存在时还焦点；`src/components/modals/InkDialog.tsx:39`–`src/components/modals/InkDialog.tsx:71` 原生 cancel 被阻止，Esc/遮罩委托可选 onClose；没有回调不代表能 Esc 关闭。`src/components/modals/InkSheet.tsx:15`–`src/components/modals/InkSheet.tsx:22` 背后是 InkDialog、场景 closeSheet 和可选返回原处。`src/components/gameUi/JadePopover.tsx:7`–`src/components/gameUi/JadePopover.tsx:24` 将卡片转入 body，阻止点击和未处置 Esc 上抛。`src/components/gameUi/JadePopover.tsx:36`–`src/components/gameUi/JadePopover.tsx:58`：仅 SSR 且 staticReading 时输出 details/summary，普通浏览器点按后显示 JadeCard。

## 2. 三种公共容器全部 184 处，按触发业务面归并

“局部条件”列是最近的 if/三元/短路表达式，不是充分条件；可操作性还取决于父组件和存档，见 §5。ID / title 是已有源码值，动态表达式照录，— 为调用处未设置。按宿主的业务场景分类，同一容器的次入口并未再计一份。

### 开局与引导（2 处）

|源位置|宿主 → 容器|id/sheetId / title|局部显示条件|
|---|---|---|---|
|`src/components/onboarding/ActiveInvitation.tsx:91`|ActiveInvitation → InkDialog|— / {title}|见宿主函数|
|`src/components/playerLoop/StarterGuardianModal.tsx:211`|StarterGuardianModal → InkDialog|— / {STARTER_CEREMONY_COPY.title}|见宿主函数|

### 战斗与试演（32 处）

|源位置|宿主 → 容器|id/sheetId / title|局部显示条件|
|---|---|---|---|
|`src/components/gameUi/VictoryLootTray.tsx:19`|LootGrid → JadeCard|— / {item.name}|item|
|`src/components/modals/CuratedPickModal.tsx:149`|CuratedPickModal → InkDialog|"shell:curated" / {claimed.pairMeta ? '神兵入鞘 · 已获得' : '宝匣落袋 · 已获得'}|claimed|
|`src/components/modals/CuratedPickModal.tsx:271`|CuratedPickModal → InkDialog|"shell:curated" / {pair ? '首把机制兵刃 · 二选一' : '天机择宝 · 三选一'}|见宿主函数|
|`src/components/modals/TowerMilestoneSheet.tsx:38`|TowerMilestoneSheet → InkSheet|"combat:milestones" / "镇妖碑"|见宿主函数|
|`src/components/panels/ArenaPanel.tsx:479`|ArenaPanel → InkSheet|"arena:pacts" / "自选论道血契"|sheet === 'arena:pacts' && canUsePacts && selectedUnlocked|
|`src/components/panels/CultivationDuel.tsx:42`|CultivationDuel → InkSheet|"arena:cultivation" / {rescue ? '禁地遇险' : opponent.name}|run === 0|
|`src/components/panels/CultivationDuel.tsx:63`|CultivationDuel → InkSheet|"arena:cultivation-help" / "擂台要诀"|showHelp|
|`src/components/panels/CultivationDuel.tsx:133`|KarmaDuel → InkSheet|"arena:karma-help" / "守关要诀"|showHelp|
|`src/components/panels/CultivationDuel.tsx:202`|StoryDuel → InkSheet|"arena:story-duel-help" / "精英战要诀"|showHelp|
|`src/components/panels/CultivationDuel.tsx:219`|ClosedDaoDuel → InkSheet|"arena:closed-dao" / "问剑牌局"|trial.kind === 'tomb' &#124;&#124; trial.dao === 'gear_soul'|
|`src/components/panels/CultivationDuel.tsx:242`|OtherDaoDuel → InkSheet|"arena:closed-dao" / {title}|!encounter|
|`src/components/panels/CultivationDuel.tsx:251`|OtherDaoDuel → InkSheet|"arena:closed-dao" / {opponent.name}|!(started)|
|`src/components/panels/SectTournamentSheet.tsx:134`|SectTournamentSheet → InkSheet|{id} / {title}|见宿主函数|
|`src/components/panels/SwordArtsSheet.tsx:33`|SwordArtsSheet → InkSheet|{sheet} / "问剑牌局"|game && sheet === 'gear:sword-arts'|
|`src/components/panels/SwordArtsSheet.tsx:53`|SwordShelf → InkSheet|{sheet} / "剑格绑定"|sheet === 'gear:sword-spirits'|
|`src/components/panels/SwordArtsSheet.tsx:83`|SwordShelf → InkSheet|{sheet} / "剑意残卷"|sheet === 'gear:sword-scrolls'|
|`src/components/panels/SwordArtsSheet.tsx:99`|SwordShelf → InkSheet|{sheet} / "古剑冢 · 沉潭试炼"|sheet === 'gear:sword-tomb'|
|`src/components/panels/SwordArtsSheet.tsx:114`|SwordShelf → InkSheet|"gear:sword-arts" / "剑道修习"|见宿主函数|
|`src/components/panels/tower/CofferAndRushSheets.tsx:46`|CofferEvolutionSheet → InkSheet|"combat:coffer" / {coffer.name ? ˋ${coffer.name} · 第 ${coffer.tier} 阶ˋ : '挂机聚宝盆'}|见宿主函数|
|`src/components/panels/tower/CofferAndRushSheets.tsx:169`|FrontierRushSheet → InkSheet|"combat:frontier-rush" / "越境蓄势 · 暂消一重道压"|见宿主函数|
|`src/components/panels/tower/GrandTowerWidgets.tsx:63`|HorizonBar → InkDialog|— / {ˋ前方目标 · 第 ${preview.label} 关ˋ}|preview|
|`src/components/panels/tower/GrandTowerWidgets.tsx:230`|GrandLootBoxModal → InkDialog|— / { batchSummary ? ˋ连开 ${batchSummary.opened} 只秘匣ˋ : revealed ? ˋ已启封 · ${revealed.label}ˋ : ˋ待启秘匣（余 ${boxes.length} 只）ˋ }|见宿主函数|
|`src/components/panels/tower/TowerPreparation.tsx:98`|Atlas → InkSheet|"combat:atlas" / "千层塔图"|见宿主函数|
|`src/components/panels/tower/TowerPreparation.tsx:464`|Kit → InkSheet|"combat:prepare" / {rematch ? '再战前换装' : '入塔备战'}|见宿主函数|
|`src/components/playerLoop/FutureHorizonSheet.tsx:181`|FutureHorizonSheet → InkDialog|— / {FUTURE_HORIZON_COPY.title}|见宿主函数|
|`src/components/swordDeck/BattleFolio.tsx:151`|BattleFolio → InkSheet|"gear:sword-deck-lore" / {TITLE[leaf]}|见宿主函数|
|`src/components/swordDeck/SwordDeck.tsx:246`|sheets → InkDialog|— / {phase === 3 ? '行装与兵形' : '此行所携'}|drawer === 'loadout'|
|`src/components/swordDeck/SwordGate.tsx:104`|ReplayMenu → InkDialog|— / "重温演练"|见宿主函数|
|`src/components/swordDeck/SwordGate.tsx:116`|SidePaths → InkDialog|— / "兵形残卷"|见宿主函数|
|`src/components/towerInk/InkDuel.tsx:467`|InkDuel → InkDialog|— / "暂歇一息"|paused && !stopped|
|`src/components/worldBoss/WorldBossReport.tsx:232`|WorldBossReport → InkDialog|— / {ˋ${spec.name} · 战果卷轴ˋ}|见宿主函数|
|`src/components/worldBoss/WorldBossStage.tsx:423`|WorldBossInkBattle → InkDialog|— / "暂歇讨伐"|paused|

### 归山与仙山（7 处）

|源位置|宿主 → 容器|id/sheetId / title|局部显示条件|
|---|---|---|---|
|`src/components/hub/HubMountain.tsx:816`|HubMountain → InkSheet|"shell:mountain-gates" / "山门百殿总览"|sheet === 'shell:mountain-gates'|
|`src/components/layout/GoalCompass.tsx:52`|BreakthroughGatesSheet → InkSheet|"shell:gates" / {goal.title}|见宿主函数|
|`src/components/layout/JadeDispatch.tsx:7`|JadeDispatch → InkSheet|"shell:dispatch" / "玉简传书"|见宿主函数|
|`src/components/layout/RetreatActions.tsx:283`|LevelSinkSheet → InkSheet|{sheet} / {title}|见宿主函数|
|`src/components/modals/LongevityChestSheet.tsx:57`|LongevityChestSheet → InkSheet|"shell:chests" / "长生岁华匣"|见宿主函数|
|`src/components/modals/OfflineBriefingModal.tsx:107`|OfflineBriefingModal → InkDialog|"shell:offline" / {ledgerOpen ? '收支明细' : replay ? '回看归山记录' : '归山'}|见宿主函数|
|`src/components/mountain/ImmortalMountainMap.tsx:486`|ImmortalMountainMap → InkSheet|"shell:mountain-teaser" / {ˋ望山预告 · ${teaserTarget.spec.name}ˋ}|teaserTarget|

### 养成与内务（117 处）

|源位置|宿主 → 容器|id/sheetId / title|局部显示条件|
|---|---|---|---|
|`src/App.tsx:996`|GameApp → InkSheet|"shell:realm-celebration" / "破云成境"|见宿主函数|
|`src/components/artifacts/ArtifactHallModal.tsx:466`|ArtifactHallModal → InkDialog|— / {ARTIFACT_CEREMONY_COPY.title}|见宿主函数|
|`src/components/layout/DaoLadderSheet.tsx:165`|DaoLadderSheet → InkSheet|{daoSheetId(id)} / {ˋ${definition.name}阶碑 · ${tier}/${definition.maxTier} 阶ˋ}|见宿主函数|
|`src/components/modals/AscensionModal.tsx:41`|ImmediateRite → InkDialog|— / {result.success ? '太初真仙' : '仙门暂闭'}|result|
|`src/components/modals/DaoBodySheet.tsx:143`|DaoPathSheet → InkSheet|"shell:dao-paths" / {goal.title}|见宿主函数|
|`src/components/modals/DaoBodySheet.tsx:320`|DaoBodySheet → InkSheet|"shell:daobody" / "背包与角色"|见宿主函数|
|`src/components/modals/LightningRitual.tsx:40`|LightningRitual → InkDialog|{ascension ? 'prestige:ascension:rite' : undefined} / {title}|见宿主函数|
|`src/components/modals/RefiningModal.tsx:28`|RefiningModal → InkDialog|— / {result.daoProof ? "承雷凭证已得" : affix ? '天劫成铭' : '雷火暂歇'}|见宿主函数|
|`src/components/modals/TribulationModal.tsx:43`|TribulationModal → InkDialog|— / {result.success ? ˋ破云 · ${realm.name}ˋ : '雷劫未渡'}|result|
|`src/components/panels/AlchemyPanel.tsx:141`|FormulaSlip → InkSheet|"alchemy:inscribe" / "独门题方"|见宿主函数|
|`src/components/panels/AlchemyPanel.tsx:434`|AlchemyPanel → InkSheet|"alchemy:reserve" / "留草底线"|sheet === 'alchemy:reserve'|
|`src/components/panels/AlchemyPanel.tsx:448`|AlchemyPanel → InkSheet|"alchemy:recipes" / "丹方簿"|sheet === 'alchemy:recipes'|
|`src/components/panels/AlchemyPanel.tsx:478`|AlchemyPanel → InkSheet|{sheet} / {selectedRecipe.name}|见宿主函数|
|`src/components/panels/AlchemyPanel.tsx:516`|AlchemyPanel → InkSheet|"alchemy:experiment" / "两味试药"|见宿主函数|
|`src/components/panels/AlchemyPanel.tsx:564`|AlchemyPanel → InkSheet|"alchemy:clues" / "残卷线索"|sheet === 'alchemy:clues'|
|`src/components/panels/AlchemyPanel.tsx:586`|AlchemyPanel → InkSheet|"alchemy:pills" / "丹药玉瓶"|sheet === 'alchemy:pills'|
|`src/components/panels/AlchemyPanel.tsx:609`|AlchemyPanel → InkSheet|{sheet} / {bottleName(selectedPill, state.alchemy)}|见宿主函数|
|`src/components/panels/AlchemyPanel.tsx:658`|AlchemyPanel → InkSheet|"alchemy:fires" / "异火匣"|sheet === 'alchemy:fires'|
|`src/components/panels/AlchemyPanel.tsx:671`|AlchemyPanel → InkSheet|{sheet} / {inspectedFire.name}|sheet && fireId && inspectedFire|
|`src/components/panels/AlchemyPanel.tsx:677`|AlchemyPanel → InkSheet|{sheet} / {ˋ战备丹位 ${slotIndex + 1}ˋ}|sheet && slotIndex !== null|
|`src/components/panels/AlchemyPanel.tsx:690`|AlchemyPanel → InkSheet|"alchemy:settings" / "炉务"|sheet === 'alchemy:settings'|
|`src/components/panels/AscensionScene.tsx:115`|AscensionScene → InkSheet|{RANKS} / "上界五重仙阶"|sheet === RANKS|
|`src/components/panels/AscensionScene.tsx:127`|AscensionScene → InkSheet|{START} / "飞升上界"|sheet === START|
|`src/components/panels/AscensionScene.tsx:149`|AscensionScene → InkSheet|{HERITAGE} / "上界纪元传承"|sheet === HERITAGE|
|`src/components/panels/AscensionScene.tsx:169`|AscensionScene → InkSheet|{TALENTS} / "仙源天赋"|sheet === TALENTS|
|`src/components/panels/AscensionScene.tsx:179`|AscensionScene → InkSheet|{sheet} / {chosenTalent.name}|sheet && chosenTalent|
|`src/components/panels/CavePanel.tsx:1077`|CavePanel → InkSheet|{sheet} / {'拆除' + cellBuilding.name + '？'}|sheet === 'cave:reclaim' && selectedCell && cellBuilding|
|`src/components/panels/CavePanel.tsx:1093`|CavePanel → InkSheet|{sheet} / "洞府藏卷"|sheet === 'cave:archive'|
|`src/components/panels/CavePanel.tsx:1116`|CavePanel → InkSheet|{sheet} / "庭前添景"|sheet === 'cave:decor'|
|`src/components/panels/CavePanel.tsx:1132`|CavePanel → InkSheet|{sheet} / "采珍留根"|sheet === 'cave:pluck' && selectedCell && yieldList|
|`src/components/panels/CavePanel.tsx:1146`|CavePanel → InkSheet|{sheet} / "不再留养？"|sheet === 'cave:release' && selectedCell && cellHerb|
|`src/components/panels/CavePanel.tsx:1160`|CavePanel → InkSheet|{sheet} / {roomTitle}|sheet === 'cave:expansion'|
|`src/components/panels/CavePanel.tsx:1169`|CavePanel → InkSheet|{sheet} / "洞府奇观"|sheet === 'cave:wonders'|
|`src/components/panels/CavePanel.tsx:1183`|CavePanel → InkSheet|{sheet} / {buildingDetail.name}|sheet && buildingDetail|
|`src/components/panels/CavePanel.tsx:1207`|CavePanel → InkSheet|{sheet} / "灵田选种与草仓"|sheet === 'cave:seeds'|
|`src/components/panels/CavePanel.tsx:1233`|CavePanel → InkSheet|{sheet} / {seedDetail.name}|见宿主函数|
|`src/components/panels/CavePanel.tsx:1296`|CavePanel → InkSheet|{sheet} / {cellHerb ? ˋ${cellBuilding.name} · ${cellHerb.name}ˋ : cellBuilding.name}|见宿主函数|
|`src/components/panels/CavePanel.tsx:1382`|CavePanel → InkSheet|{sheet} / "阵法参谋"|sheet === 'cave:layout'|
|`src/components/panels/CavePanel.tsx:1455`|CavePanel → InkSheet|{sheet} / "阵图铭心"|sheet === 'cave:blueprint'|
|`src/components/panels/ClonePanel.tsx:137`|ClonePanel → InkSheet|{sheet} / {ˋ分身 ${SEAT_NAMES[jobIndex]}ˋ}|sheet && slot && job|
|`src/components/panels/ClonePanel.tsx:161`|ClonePanel → InkSheet|"clones:letters" / "游历信札"|sheet === 'clones:letters'|
|`src/components/panels/ClonePanel.tsx:191`|ClonePanel → InkSheet|"clones:forge" / "古宝拼合"|sheet === 'clones:forge'|
|`src/components/panels/ClonePanel.tsx:201`|ClonePanel → InkSheet|"clones:letter" / {event.name}|sheet === 'clones:letter' && event && notice|
|`src/components/panels/CodexPanel.tsx:192`|TowerChronicles → InkSheet|"codex:tower-kings" / "妖王录"|见宿主函数|
|`src/components/panels/CodexPanel.tsx:440`|CodexPanel → InkSheet|{sheet} / {selectedEntry.name}|sheet && selectedEntry|
|`src/components/panels/CodexPanel.tsx:459`|CodexPanel → InkSheet|"codex:milestones" / "仙录里程碑"|sheet === 'codex:milestones'|
|`src/components/panels/CodexPanel.tsx:491`|CodexPanel → InkSheet|"codex:synergies" / "图鉴羁绊"|sheet === 'codex:synergies'|
|`src/components/panels/CodexPanel.tsx:518`|CodexPanel → InkSheet|{sheet} / {selectedCurio.name}|见宿主函数|
|`src/components/panels/CodexPanel.tsx:571`|CodexPanel → InkSheet|"codex:resonances" / "古董共鸣"|sheet === 'codex:resonances'|
|`src/components/panels/CodexPanel.tsx:621`|CodexPanel → InkSheet|{sheet} / {selectedRecipe.name}|见宿主函数|
|`src/components/panels/GearPanel.tsx:562`|GearPanel → InkSheet|"gear:seals" / "实战流派与特效"|sheet === 'gear:seals'|
|`src/components/panels/GearPanel.tsx:619`|GearPanel → InkSheet|"gear:dissolve-idle" / "炼魄闲置凡/灵器"|sheet === 'gear:dissolve-idle' && setAndRefineUnlocked|
|`src/components/panels/GearPanel.tsx:635`|GearPanel → InkSheet|{sheet} / {ˋ${selectedSet.name}套ˋ}|见宿主函数|
|`src/components/panels/GearPanel.tsx:689`|GearPanel → InkSheet|{sheet} / {selectedCombo.name}|sheet && selectedCombo|
|`src/components/panels/GearPanel.tsx:698`|GearPanel → InkSheet|{sheet} / {relic.id==='relic_wooden_sword'&&state.natalWeaponId!==relic.id?'青竹剑':relic.name}|sheet && relic|
|`src/components/panels/GearPanel.tsx:971`|GearPanel → InkSheet|{sheet} / {technique.name}|sheet && technique|
|`src/components/panels/GearPanel.tsx:1101`|GearPanel → InkSheet|"gear:ledger" / "战力明细"|sheet === 'gear:ledger'|
|`src/components/panels/LawsPanel.tsx:81`|DaoIncome → InkSheet|"laws:income" / "道韵来处"|见宿主函数|
|`src/components/panels/LawsPanel.tsx:184`|LawsPanel → InkSheet|{sheet} / {view.name}|sheet && openIndex >= 0|
|`src/components/panels/MeridianPanel.tsx:712`|MeridianPanel → InkSheet|"meridian:map" / "经脉周天图"|sheet === 'meridian:map'|
|`src/components/panels/MeridianPanel.tsx:807`|MeridianPanel → InkSheet|"meridian:overclock" / "经脉灵纹"|sheet === 'meridian:overclock'|
|`src/components/panels/MeridianPanel.tsx:870`|MeridianPanel → InkSheet|"meridian:ledger" / "战力明细"|sheet === 'meridian:ledger'|
|`src/components/panels/PocketCosmosSheet.tsx:40`|PocketCosmosSheet → InkSheet|{sheet} / "掌中洞天核"|!core；sheet?.startsWith('cave:pocket-core:')|
|`src/components/panels/PocketCosmosSheet.tsx:43`|PocketCosmosSheet → InkSheet|{sheet} / "掌中洞天核"|sheet?.startsWith('cave:pocket-core:')|
|`src/components/panels/PocketCosmosSheet.tsx:62`|PocketCosmosSheet → InkSheet|{sheet} / "封装掌中洞天"|sheet === 'cave:pocket-confirm'|
|`src/components/panels/PocketCosmosSheet.tsx:86`|PocketCosmosSheet → InkSheet|"cave:pocket" / "掌中洞天"|见宿主函数|
|`src/components/panels/PrestigePanel.tsx:241`|PrestigePanel → InkSheet|"prestige:reading" / "命格三选一"|sheet === 'prestige:reading'|
|`src/components/panels/PrestigePanel.tsx:245`|PrestigePanel → InkSheet|"prestige:karma" / "因果秘境殿"|sheet === 'prestige:karma'|
|`src/components/panels/PrestigePanel.tsx:274`|PrestigePanel → InkSheet|{sheet} / {selectedKarma.name}|sheet && selectedKarma|
|`src/components/panels/PrestigePanel.tsx:315`|PrestigePanel → InkSheet|{sheet} / {destiny.name}|sheet && destiny|
|`src/components/panels/PrestigePanel.tsx:326`|PrestigePanel → InkSheet|"prestige:designate" / "钦定先天命格"|sheet === 'prestige:designate' && pending|
|`src/components/panels/PrestigePanel.tsx:354`|PrestigePanel → InkSheet|"prestige:inherit" / "轮回行囊"|sheet === 'prestige:inherit'|
|`src/components/panels/PrestigePanel.tsx:360`|PrestigePanel → InkSheet|"prestige:trials" / "天道试炼"|sheet === 'prestige:trials'|
|`src/components/panels/PrestigePanel.tsx:372`|PrestigePanel → InkSheet|"prestige:chronicle" / "历世长卷"|chronicle|
|`src/components/panels/PrestigePanel.tsx:410`|PrestigePanel → InkSheet|{sheet} / {upgrade.name}|sheet && upgrade|
|`src/components/panels/RefiningPanel.tsx:375`|RefiningPanel → InkSheet|"refining:relics" / "承雷法宝"|sheet === 'refining:relics'|
|`src/components/panels/RefiningPanel.tsx:398`|RefiningPanel → InkSheet|"refining:tiers" / "雷劫强度"|sheet === 'refining:tiers'|
|`src/components/panels/RefiningPanel.tsx:422`|RefiningPanel → InkSheet|"refining:payment" / "引雷淬宝"|sheet === 'refining:payment'|
|`src/components/panels/RefiningPanel.tsx:462`|RefiningPanel → InkSheet|"refining:affixes" / "十二天劫铭文"|sheet === 'refining:affixes'|
|`src/components/panels/SchoolPanel.tsx:305`|SchoolPanel → InkSheet|"school:exam" / {examRule.title}|sheet === 'school:exam' && examRule；!(!activeId &#124;&#124; !activeSchool &#124;&#124; !activeTheme)|
|`src/components/panels/SchoolPanel.tsx:421`|SchoolPanel → InkSheet|{sheet} / {detailSchool.name}|sheet && detailId && detailSchool && detailAdmission|
|`src/components/panels/SchoolPanel.tsx:505`|SchoolPanel → InkSheet|"school:directory" / "八大名门"|sheet === 'school:directory'|
|`src/components/panels/SectLegacySheet.tsx:18`|SectLegacySheet → InkSheet|{id} / {title}|见宿主函数|
|`src/components/panels/SectPanel.tsx:306`|SectPanel → InkSheet|{sheet} / "山门宗务"|sheet === 'sect:halls'|
|`src/components/panels/SectPanel.tsx:317`|SectPanel → InkSheet|{sheet} / "演武堂"|sheet === 'sect:contest'|
|`src/components/panels/SectPanel.tsx:331`|SectPanel → InkSheet|"sect:disciples" / "宗门弟子堂"|sheet === 'sect:disciples'|
|`src/components/panels/SectPanel.tsx:346`|SectPanel → InkSheet|{sheet} / {chosenDisciple.name}|sheet && chosenDisciple|
|`src/components/panels/SectPanel.tsx:363`|SectPanel → InkSheet|"sect:rivals" / "九州宗门录"|sheet === 'sect:rivals'|
|`src/components/panels/SectPanel.tsx:382`|SectPanel → InkSheet|"sect:rts-drills" / "兵法残局 · 演武五试"|sheet === 'sect:rts-drills'|
|`src/components/panels/SectPanel.tsx:444`|SectPanel → InkSheet|{sheet} / {chosenVein.name}|chosenHeld && !contestable；sheet && chosenVein|
|`src/components/panels/SectPanel.tsx:510`|SectPanel → InkSheet|"sect:expedition" / "禁地遇险"|sheet === 'sect:expedition' && state.rescueEvent?.source === 'sect'|
|`src/components/panels/SectPanel.tsx:517`|SectPanel → InkSheet|"sect:expedition" / {enemy?.name ?? '出征战况'}|sheet === 'sect:expedition' && state.rescueEvent?.source !== 'sect'|
|`src/components/panels/SectPanel.tsx:552`|SectPanel → InkSheet|"sect:pill-tribute" / "丹堂供奉"|sheet === 'sect:pill-tribute'|
|`src/components/panels/SectPanel.tsx:569`|SectPanel → InkSheet|"sect:income" / "宗门供奉"|sheet === 'sect:income'|
|`src/components/panels/TalentsPanel.tsx:422`|SkySession → InkSheet|{sheet} / {MIST[mist][0]}|sheet && mist|
|`src/components/panels/TalentsPanel.tsx:432`|SkySession → InkSheet|{sheet} / {activeNode.name}|sheet && activeNode && activeNodeStatus|
|`src/components/panels/TalentsPanel.tsx:556`|SkySession → InkSheet|{sheet} / {activeStar.name}|sheet && activeStar|
|`src/components/panels/TalentsPanel.tsx:653`|SkySession → InkSheet|"talents:cores" / "虚空星孔"|sheet === 'talents:cores'|
|`src/components/panels/TalentsPanel.tsx:735`|SkySession → InkSheet|"talents:presets" / "星图与道心"|sheet === 'talents:presets'|
|`src/components/panels/TalentsPanel.tsx:852`|SkySession → InkSheet|"talents:respec" / "归元洗点"|sheet === 'talents:respec'|
|`src/components/panels/prestige/FerryPapers.tsx:27`|FerryMirror → InkSheet|"prestige:preview" / "轮回推演镜"|见宿主函数|
|`src/components/panels/prestige/FerryPapers.tsx:78`|Orchard → InkSheet|"prestige:upgrades" / "历世道果树"|见宿主函数|
|`src/components/panels/prestige/FerryPapers.tsx:105`|FerryRules → InkSheet|"prestige:rules" / "渡口拾遗"|见宿主函数|
|`src/components/panels/prestige/FerryPapers.tsx:137`|UnripeGate → InkDialog|{sheet} / "此境尚未圆满"|见宿主函数|
|`src/components/panels/prestige/FerryRitual.tsx:167`|FerryRitual → InkDialog|"prestige:confirm" / {title}|见宿主函数|
|`src/components/panels/prestige/SkyRite.tsx:44`|SkyTrial → InkDialog|"prestige:ascension:rite" / {ASCENSION_RITE.name}|见宿主函数|
|`src/components/panels/prestige/SkyRite.tsx:102`|SkyRite → InkDialog|"prestige:ascension:result" / {success ? '破云成境' : '仙门暂闭'}|见宿主函数|
|`src/components/panels/star/StarCallAltar.tsx:420`|StarCallAltar → InkSheet|"talents:materials" / "星道资粮库"|sheet === 'talents:materials'|
|`src/components/panels/star/StarCallAltar.tsx:428`|StarCallAltar → InkSheet|"talents:wishlist" / "普通池 · 初缘与心愿单"|sheet === 'talents:wishlist'|
|`src/components/panels/star/StarCallAltar.tsx:469`|StarCallAltar → InkSheet|"talents:venerable-target" / "选择占星锁定目标"|sheet === 'talents:venerable-target'|
|`src/components/panels/star/StarCallAltar.tsx:495`|StarCallAltar → InkSheet|"talents:shards" / "天机碎玉直换本体"|sheet === 'talents:shards'|
|`src/components/panels/star/StarGuardianRoster.tsx:263`|StarGuardianRoster → InkSheet|"talents:merchant-guest" / "财星照命 · 重金聘请满配客卿"|sheet === 'talents:merchant-guest'|
|`src/components/panels/star/StarGuardianRoster.tsx:292`|StarGuardianRoster → InkSheet|{sheet} / {ˋ${activeCfg.name} · ${activeCfg.title}ˋ}|activeCfg && sheet === ˋtalents:guardian:${activeCfg.id}ˋ|
|`src/components/panels/star/StarObservatory.tsx:32`|OpenPlay → InkDialog|"star:curtain" / "观星手记"|见宿主函数|
|`src/components/panels/star/StarObservatory.tsx:152`|Observatory → InkDialog|"star:observatory" / {journal ? '观星手记' : '观兆推演台'}|见宿主函数|
|`src/components/relic/InvestmentReading.tsx:132`|InvestmentReading → JadeCard|— / "淬锋试算"|open|
|`src/components/relic/Stage.tsx:598`|Stage → JadeCard|— / "器魄不足"|essenceShortPrompt|

### 托付（1 处）

|源位置|宿主 → 容器|id/sheetId / title|局部显示条件|
|---|---|---|---|
|`src/components/shell/Delegation.tsx:119`|Contract → InkDialog|— / {title[r.kind]}|见宿主函数|

### 商店与仙坊（9 处）

|源位置|宿主 → 容器|id/sheetId / title|局部显示条件|
|---|---|---|---|
|`src/components/modals/GachaRevealModal.tsx:141`|GachaRevealModal → InkDialog|— / {heading ?? (isSingle ? '问剑开卷' : '问剑十连开卷')}|见宿主函数|
|`src/components/panels/market/CommonMarket.tsx:219`|CommonMarket → InkSheet|{sheet} / "黑市缺物预约"|sheet === 'market:reserve' && !curioSynthesisUnlocked(state)|
|`src/components/panels/market/CommonMarket.tsx:224`|CommonMarket → InkSheet|{sheet} / "黑市缺物预约"|sheet === 'market:reserve' && curioSynthesisUnlocked(state)|
|`src/components/panels/market/CommonMarket.tsx:239`|CommonMarket → InkSheet|{sheet} / "黑市已散"|sheet && isSpecial && !activeSlot|
|`src/components/panels/market/CommonMarket.tsx:242`|CommonMarket → InkSheet|{sheet} / {hidden ? '蒙尘奇匣' : activeProduct.name}|sheet && activeSlot && activeProduct && activeSummary|
|`src/components/panels/market/ShardExchange.tsx:18`|ShardExchange → InkSheet|"market:exchange" / "天机碎片兑换"|见宿主函数|
|`src/components/panels/market/TargetPicker.tsx:55`|TargetPicker → InkSheet|{ˋmarket:up:${upKind}ˋ} / {ˋ${UP_LABEL[upKind]} · 天命定轨ˋ}|见宿主函数|
|`src/components/panels/market/WishSeal.tsx:34`|WishSeal → InkSheet|"market:wish" / "道心牵引"|sheet === 'market:wish'|
|`src/components/worldBoss/WorldBossHall.tsx:485`|WorldBossHall → InkDialog|— / "镇世魂晶珍宝阁"|shopOpen|

### 剧情与游记（9 处）

|源位置|宿主 → 容器|id/sheetId / title|局部显示条件|
|---|---|---|---|
|`src/components/chronicle/ChronicleBook.tsx:198`|ChronicleBook → InkDialog|"chronicle:book" / {title}|见宿主函数|
|`src/components/chronicle/StoryFarewell.tsx:19`|QuietParting → InkDialog|— / "辞山"|见宿主函数|
|`src/components/chronicle/StoryFarewell.tsx:47`|StoryArrival → InkDialog|— / "辞山"|speaker|
|`src/components/chronicle/StoryFarewell.tsx:53`|StoryArrival → InkDialog|"prestige:arrival" / "人间又一春"|见宿主函数|
|`src/components/chronicle/StoryFarewell.tsx:117`|StoryFarewell → InkDialog|"prestige:confirm" / {pupil ? '临行赠别' : review ? '辞山' : '临行托付'}|见宿主函数|
|`src/components/chronicle/StoryHub.tsx:293`|StoryHub → InkDialog|{sheet ?? undefined} / {scene ? '山中一刻' : heading}|见宿主函数|
|`src/components/modals/QuestScrollSheet.tsx:246`|QuestScrollSheet → InkSheet|"shell:story" / "任务与故事"|见宿主函数|
|`src/components/modals/SceneIntroSheet.tsx:194`|SceneIntroSheet → InkSheet|{ˋ${scene}:introˋ} / {lore.name}|见宿主函数|
|`src/components/sect/sectDisclosureView.tsx:107`|FirstVeinReport → InkDialog|"sect:first-report" / "一灯照山门"|见宿主函数|

### 设置（1 处）

|源位置|宿主 → 容器|id/sheetId / title|局部显示条件|
|---|---|---|---|
|`src/components/modals/SaveModal.tsx:229`|SaveModal → InkDialog|"shell:save" / "存档与设置"|见宿主函数|

### 壳层与查询（3 处）

|源位置|宿主 → 容器|id/sheetId / title|局部显示条件|
|---|---|---|---|
|`src/components/shell/DomainTopHud.tsx:107`|DomainTopHud → InkDialog|"wallet" / {titles[detail.kind]}|ready && detail|
|`src/components/shell/ResourceBook.tsx:131`|SceneResources → JadeCard|— / {label}|open|
|`src/components/shell/ResourceBook.tsx:151`|DewPreview → InkDialog|— / "岁月凝露"|open|

### 公共封装（3 处）

|源位置|宿主 → 容器|id/sheetId / title|局部显示条件|
|---|---|---|---|
|`src/components/gameUi/JadePopover.tsx:19`|JadeCard → InkDialog|— / {title}|见宿主函数|
|`src/components/gameUi/JadePopover.tsx:56`|JadePopover → JadeCard|— / {title}|open|
|`src/components/modals/InkSheet.tsx:18`|InkSheet → InkDialog|{id} / {title}|见宿主函数|

### 间接包装：JadePopover 与 JadeReading 全部直接上游

以下 39 个包装调用经同一条转挂链，不计作额外 39 个原生 dialog。JadeReading 的 ref 会展开卡内 details，见 `src/components/gameUi/JadePopover.tsx:64`–`src/components/gameUi/JadePopover.tsx:77`。

|源位置|宿主 → 包装|已有标题 / trigger|
|---|---|---|
|`src/components/gameUi/JadePopover.tsx:73`|JadeReading → JadePopover|{title} / —|
|`src/components/layout/DaoLadderSheet.tsx:297`|DaoLadderSheet → JadePopover|{ˋ阶位详解 · ${DAO_ORDINALS[selected]}ˋ} / "阶位详解与现状"|
|`src/components/layout/DaoLadderSheet.tsx:310`|DaoLadderSheet → JadePopover|{ˋ大道线索 · ${clues.length} 条ˋ} / {ˋ线索 ${clues.length} 条 · ${pity >= 3 ? '下次必得' : ˋ寻踪 ${pity}/3ˋ}ˋ}|
|`src/components/layout/DaoLadderSheet.tsx:339`|DaoLadderSheet → JadePopover|{ˋ${definition.name} · 爬塔附身效果ˋ} / {ˋ附身效果 · ${attachStage}阶ˋ}|
|`src/components/layout/DaoLadderSheet.tsx:353`|DaoLadderSheet → JadePopover|{ˋ极境主印与副印 · 已装 ${state.activeSingularities.length}/${seats} 枚ˋ} / {ˋ管理副印 ${state.activeSingularities.length}/${seats}ˋ}|
|`src/components/modals/CuratedPickModal.tsx:286`|CuratedPickModal → JadePopover|"择宝须知" / "择宝须知"|
|`src/components/modals/DaoBodySheet.tsx:179`|DaoPathSheet → JadePopover|"通才兼修 · 旧路条件" / {ˋ通才兼修 · ${missing ? '也可沿旧路' : '旧路已圆满'}ˋ}|
|`src/components/modals/DaoBodySheet.tsx:254`|group → JadePopover|{name + ' · ' + badge} / {<span data-grade={rank} data-asset={kind + ':' + id}> <ItemMark kind={kind} id={id} size={44}/><b>{name}</b><small>{badge}</small> </span>}|
|`src/components/modals/DaoBodySheet.tsx:347`|DaoBodySheet → JadePopover|"查词 · 来源与用法" / "查词 · 来源与用法"|
|`src/components/modals/DaoBodySheet.tsx:362`|DaoBodySheet → JadePopover|"收支、去处与托管" / "收支与去处"|
|`src/components/modals/DaoBodySheet.tsx:418`|DaoBodySheet → JadePopover|{ˋ${label} · 效率与去处ˋ} / { <span className="daobody-res-chip"> <ItemMark id={id} size={28} /> <span> <small>{label}</small> <strong>{formatNumber(amount)}</strong> </span> </span> }|
|`src/components/modals/DaoBodySheet.tsx:471`|DaoBodySheet → JadePopover|{(name &#124;&#124; r.name) + ' · ' + grades[r.rarity]} / {<span data-grade={r.rarity} data-asset={'relic:' + r.id}> <ItemMark id={r.id} size={46}/><b>{name &#124;&#124; r.name}</b> <small>★{stars} +{enhance ?? 0}</small> {worn && <em>已佩</em>} </span>}|
|`src/components/modals/QuestScrollSheet.tsx:208`|chapterEnd → JadePopover|"战前局势与对手原话" / —|
|`src/components/modals/QuestScrollSheet.tsx:350`|QuestScrollSheet → JadePopover|"回顾行迹与因果账" / —|
|`src/components/modals/QuestScrollSheet.tsx:359`|QuestScrollSheet → JadePopover|{titleFor(trial)} / —|
|`src/components/modals/QuestScrollSheet.tsx:361`|QuestScrollSheet → JadePopover|"旧档补领 · 8 灵石" / —|
|`src/components/panels/AlchemyPanel.tsx:713`|AlchemyPanel → JadePopover|"炼丹要诀 · 怎样炼出上品？" / "ⓘ 怎样炼出上品？"|
|`src/components/panels/CavePanel.tsx:1351`|CavePanel → JadePopover|{ˋ阵位生克 · 效率 ×${rate(cellEval.efficiencyMult)}ˋ} / {ˋⓘ 阵位生克 · 效率 ×${rate(cellEval.efficiencyMult)}ˋ}|
|`src/components/panels/CavePanel.tsx:1413`|CavePanel → JadePopover|{ˋ阵谱图录 · ${guides.length} 式ˋ} / {ˋⓘ 阵谱图录 · ${guides.length} 式ˋ}|
|`src/components/panels/CavePanel.tsx:1439`|CavePanel → JadePopover|"生克与产出" / "ⓘ 生克与产出"|
|`src/components/panels/ForgeHallPanel.tsx:101`|ForgeHallPanel → JadePopover|"灵石 · 来源与用途" / { <span className="workshop-currency-pill"> <ItemMark id="spiritStones" size={14} /> 灵石 {formatNumber(Math.floor(state.spiritStones))} </span> }|
|`src/components/panels/ForgeHallPanel.tsx:112`|ForgeHallPanel → JadePopover|"器魄 · 来源与用途" / { <span className="workshop-currency-pill"> <ItemMark id="relicEssence" size={14} /> 器魄 {formatNumber(state.relicEssence ?? 0)} </span> }|
|`src/components/panels/GearPanel.tsx:196`|GearDisclosure → JadePopover|{label} / —|
|`src/components/panels/GearPanel.tsx:585`|GearPanel → JadePopover|"共修说明与养剑路线" / "？ 共修说明与养剑路线"|
|`src/components/panels/MeridianPanel.tsx:739`|MeridianPanel → JadePopover|"冲穴前后变化" / "查看冲穴前后变化"|
|`src/components/panels/RefiningPanel.tsx:95`|RefiningPanel → JadePopover|"洗练石 · 来源与用途" / { <span className="workshop-currency-pill"> <ItemMark id="reforgeStones" size={14} /> 洗练石 {formatNumber(state.reforgeStones)} </span> }|
|`src/components/panels/RefiningPanel.tsx:476`|RefiningPanel → JadePopover|{affix.name} / "ⓘ 详述"|
|`src/components/panels/tower/BattleLoot.tsx:196`|BattleLoot → JadePopover|"灵石与物品明细" / "灵石与物品明细"|
|`src/components/panels/tower/BuildRibbon.tsx:139`|side → JadePopover|{label+' · 战印变化'} / {lead}|
|`src/components/panels/tower/BuildRibbon.tsx:166`|RelicSignature → JadePopover|"共修借灵" / —|
|`src/components/panels/tower/TowerOverlay.tsx:235`|DecisionView → JadeReading|{leg.receipt?.newRelicIds.length?'新装备对比与战报':'战报详情'} / —|
|`src/components/panels/tower/TowerOverlay.tsx:316`|DecisionView → JadeReading|"本段战利与试装" / —|
|`src/components/panels/tower/TowerPreparation.tsx:125`|Atlas → JadePopover|"寻一位旧敌" / —|
|`src/components/panels/tower/TowerPreparation.tsx:181`|Relics → JadeReading|"试装得失" / —|
|`src/components/panels/tower/TowerPreparation.tsx:181`|Relics → JadePopover|"看气血与招式变化" / —|
|`src/components/panels/tower/TowerPreparation.tsx:381`|DaoAttachPicker → JadePopover|"未入门大道预览" / {ˋ未入门 ${locked.length} 道ˋ}|
|`src/components/panels/tower/TowerPreparation.tsx:469`|Kit → JadePopover|"细看所长与敌势" / "ⓘ"|
|`src/components/panels/tower/TowerPreparation.tsx:515`|Kit → JadePopover|{'招式与配合 · '+art.skill} / —|
|`src/components/relic/Stage.tsx:540`|Stage → JadePopover|{nameOf(o) + ' · 兵器玉简'} / "ⓘ"|

## 3. 底层原生、ARIA 与 Portal 的位置

|源位置|宿主 / 分类|声明|可定位名或类|
|---|---|---|---|
|`src/components/ItemMark.tsx:205`|ItemMark / 壳层与查询|dialog|"afk-item-inspect-dialog"|
|`src/components/chronicle/InkAvgTheatre.tsx:220`|InkAvgTheatre / 剧情与游记|dialog|"ink-avg"|
|`src/components/combat/DuelStage.tsx:308`|DuelStage / 战斗与试演|div role=dialog|{result === 'victory' ? '论道大捷' : '惜败退台'}|
|`src/components/glossary/GlossaryPopover.tsx:85`|GlossaryPopover / 壳层与查询|dialog|{ˋglossary-popover ink-leaf${coords ? ' is-anchored' : ''}ˋ}|
|`src/components/hub/GatheringCoffer.tsx:148`|GatheringCoffer / 归山与仙山|div role=dialog|"挂机宝箱"|
|`src/components/layout/RetreatActions.tsx:105`|RetreatSealCase / 归山与仙山|div role=dialog|"今夜闭关意向"|
|`src/components/modals/InkDialog.tsx:39`|InkDialog / 公共封装|dialog|{ˋink-dialog ink-panel ${sheetId ? 'ink-sheet' : ''} ${wide ? 'ink-dialog-wide' : ''}ˋ}|
|`src/components/modals/StoryTheatreModal.tsx:264`|MilestoneBeatTheatre / 剧情与游记|div role=dialog|{script.title}|
|`src/components/panels/ArenaPanel.tsx:320`|ArenaPanel / 战斗与试演|div role=dialog|"临场悟道签三选一"|
|`src/components/panels/cave/LivingFormation.tsx:52`|LivingFormation / 战斗与试演|dialog|"护山大阵 · 选择关卡"|
|`src/components/panels/market/AppraisalSheet.tsx:25`|AppraisalSheet / 商店与仙坊|dialog|{title}|
|`src/components/panels/market/AppraisalStage.tsx:137`|AppraisalStage / 商店与仙坊|dialog|"夜渡鬼市 · 掌眼乘局"|
|`src/components/panels/meridian/MeridianJournal.tsx:117`|MeridianJournal / 养成与内务|dialog|"mj-book"|
|`src/components/panels/meridian/MeridianTrial.tsx:166`|MeridianTrial / 战斗与试演|dialog|{'守神试炼 · ' + name}|
|`src/components/panels/prestige/PrestigeSpotlight.tsx:58`|PrestigeSpotlight / 养成与内务|dialog|"ferry-inquiry"|
|`src/components/panels/star/StarCallRevealModal.tsx:192`|StarCallRevealModal / 养成与内务|dialog|"请星降世演出"|
|`src/components/panels/tower/BattleLoot.tsx:63`|Trial / 战斗与试演|dialog|"同层试装"|
|`src/components/panels/tower/GrandMilestoneBanner.tsx:161`|GrandMilestoneBanner / 战斗与试演|div role=dialog aria-modal=true|{beat.title}|
|`src/components/panels/tower/GrandTowerWidgets.tsx:350`|GrandChainReport / 战斗与试演|div role=dialog|"本趟连闯总战报"|
|`src/components/panels/tower/PracticeRoom.tsx:87`|PracticeRoom / 战斗与试演|section role=dialog aria-modal=true|"免费同敌试演"|
|`src/components/panels/tower/exploration/Journal.tsx:58`|Journal / 战斗与试演|dialog|"奇遇因果录"|
|`src/components/sect/SectMuster.tsx:201`|SectMuster / 战斗与试演|dialog|{vein.name}|
|`src/components/sect/SectRtsStage.tsx:233`|IntelOverlay / 战斗与试演|div role=dialog aria-modal=true|"战场军情底牌"|
|`src/components/sect/SectRtsStage.tsx:2072`|SectRtsStage / 战斗与试演|dialog|{battleName}|
|`src/components/sect/SectRtsTutorial.tsx:29`|SectRtsTutorial / 战斗与试演|dialog|"夺脉演练"|
|`src/components/sect/sectDisclosureView.tsx:82`|HallSpotlight / 剧情与游记|dialog|"首脉既立"|
|`src/components/swordDeck/SwordDeck.tsx:353`|SwordDeck / 战斗与试演|dialog|{tutorial ? '问剑初演' : titles[mode]}|
|`src/components/worldBoss/WorldBossHall.tsx:229`|WorldBossHall / 战斗与试演|dialog [open]|"镇世碑 · 世界首领"|

**16 个 Portal 的宿主与内容。** “转到 body”不等于占满全部屏幕。

|源位置|宿主|目标节点|实际承载|
|---|---|---|---|
|`src/components/chronicle/InkAvgTheatre.tsx:220`|InkAvgTheatre|document.body|全屏剧情戏台，原生 dialog|
|`src/components/gameUi/GameJuice.tsx:209`|GameJuiceLayer|host|飞物/战力回执效果，不另建模态|
|`src/components/gameUi/JadePopover.tsx:8`|JadeCard|document.body|包装 div 和 InkDialog|
|`src/components/onboarding/StrongTutorialOverlay.tsx:191`|TutorialSpotlight|layout?.host ?? host|强课截输入/轻标注；按目标选择顶层 dialog 或 body|
|`src/components/onboarding/UnlockCeremonyBanner.tsx:27`|UnlockCeremonyBanner|document.querySelector('dialog[open]') ?? document.body|限时状态横幅，不是模态|
|`src/components/panels/cave/LivingFormation.tsx:52`|LivingFormation|document.body|护阵选关原生 dialog|
|`src/components/panels/crafts/CharacterWhisper.tsx:64`|CharacterWhisper|host|人物短句状态层，最近打开的 dialog 或 body|
|`src/components/panels/meridian/MeridianJournal.tsx:117`|MeridianJournal|document.body|经脉手记原生纸页|
|`src/components/panels/meridian/MeridianTrial.tsx:165`|MeridianTrial|document.body|守神试炼原生 dialog|
|`src/components/panels/tower/PracticeEntry.tsx:30`|PracticeEntry|document.body|主动打开试演后加载占位或 PracticeRoom 的 ARIA 层|
|`src/components/panels/tower/exploration/Journal.tsx:58`|Journal|document.body|探幽因果录原生 dialog|
|`src/components/sect/SectRtsStage.tsx:2071`|SectRtsStage|document.body|formal 分支全屏模态；非 formal 用原舞台|
|`src/components/sect/SectRtsTutorial.tsx:28`|SectRtsTutorial|document.body|夺脉演练模态|
|`src/components/shell/Delegation.tsx:119`|Contract|document.body|托付确认 InkDialog|
|`src/components/shell/StudyLedger.tsx:27`|StudyLedger|hero|当前 hero 中插入读数，不是全屏|
|`src/components/swordDeck/SpotlightCoach.tsx:224`|SpotlightCoach|scope|剑匣局部聚光，不是另一个 dialog|

## 4. 六类原生标签逐行底账，另附 textarea / form

逐个开标签计数；未把 option、重复挂载的地图行、关闭标签、说明文案或 CSS 选择器当成创建点。属性/文本供反查，同一行存在不同标签时分列；不读取玩家填入的真实数据。

### select（10 处，6 文件）

|源位置|宿主|现有属性或标签体|
|---|---|---|
|`src/components/panels/tower/PracticeRoom.tsx:108`|PracticeRoom|value={id}；onChange={e=>{edit(true);setSeats(seats.map((v,j)=>i===j ? e.target.value as GuardianId&#124;'' : v))}}|
|`src/components/panels/tower/TowerJourneys.tsx:99`|TowerSuppress|aria-label="择一处旧关"；value={selected}；onChange={(e) => setChoice(Number(e.target.value))}|
|`src/components/relic/Routes.tsx:67`|Routes|value={target}；onChange={e=>select(e.target.value)}|
|`src/components/relic/Smith.tsx:43`|Smith|value={target}；onChange={(e) => aim(e.target.value)}|
|`src/components/sect/SectRtsStage.tsx:1792`|SectRtsStage|value={battle.mapId}；onChange={(event) => { const map = event.target.value as RtsMapId; restart(map, battle.sides.player.root, rtsMap(map).defaultAi);|
|`src/components/sect/SectRtsStage.tsx:1804`|SectRtsStage|value={battle.sides.player.root}；onChange={(event) => restart(battle.mapId, event.target.value as RtsRoot)}|
|`src/components/sect/SectRtsStage.tsx:1810`|SectRtsStage|value={playerFaith.trait ?? ''}；onChange={(event) => restart( battle.mapId, battle.sides.player.root, battle.ai, battle.bonus, (event.target.value &#1|
|`src/components/sect/SectRtsStage.tsx:1826`|SectRtsStage|value={battle.ai}；onChange={(event) => restart( battle.mapId, playerFaith.root, event.target.value as RtsAi, battle.bonus, playerFaith.trait, sandbox.|
|`src/components/sect/SectRtsStage.tsx:1877`|SectRtsStage|value={battle.bonus}；onChange={(event) => restart(battle.mapId, battle.sides.player.root, battle.ai, Number(event.target.value))}|
|`src/components/swordDeck/Loadout.tsx:68`|Loadout|aria-label="副兵形"；value={kit.secondary}；onChange={e => { const next = options.find(id => id === e.target.value); if (next) onSecond(next); }}|

### input（32 处，21 文件）

|源位置|宿主|现有属性或标签体|
|---|---|---|
|`src/components/chronicle/TiandaoCabinet.tsx:217`|TiandaoCabinet|type="file"；aria-label="选取篇章"；onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void review({ file }); }}|
|`src/components/layout/GoalCompass.tsx:113`|BreakthroughGatesSheet|type="checkbox"；onChange={(e) => setUseDemonRite(e.target.checked)}|
|`src/components/modals/CloudSealSection.tsx:206`|CloudSealSection|aria-label="本机四词道印"；value={visible ? binding.seal : '•• · •• · •• · ••'}|
|`src/components/modals/CloudSealSection.tsx:231`|CloudSealSection|type="text"；id="jade-seal-input"；placeholder="输入或粘贴四词道印"|
|`src/components/modals/DaoBodySheet.tsx:349`|DaoBodySheet|type="search"；aria-label="查词"；placeholder="输入名称或用途"|
|`src/components/modals/SaveModal.tsx:74`|SoundMixer|type="range"；aria-label={name}；value={value}|
|`src/components/modals/SaveModal.tsx:285`|SaveModal|type="file"；onChange={readBackupFile}|
|`src/components/panels/AlchemyPanel.tsx:157`|FormulaSlip|aria-label="独门方名"；placeholder="一至六字"；value={name}；方名|
|`src/components/panels/AlchemyPanel.tsx:459`|AlchemyPanel|aria-label="搜索丹方"；placeholder="丹名、用途或灵草"；value={query}|
|`src/components/panels/AnnalsHallPanel.tsx:196`|AnnalsHallPanel|type="text"；aria-label="为兵刃题名"；placeholder="为这柄兵刃题写名号…"|
|`src/components/panels/AscensionScene.tsx:40`|SkyConsent|type="checkbox"；onChange={event => accept(event.target.checked)}|
|`src/components/panels/ClonePanel.tsx:221`|ClonePanel|type="number"；placeholder={String(minimumBid)}；value={bid}；竞价灵石|
|`src/components/panels/PrestigePanel.tsx:161`|PrestigePanel|type="radio"；name="practice-trial"；onChange={() => setSelectedTrial(null)}；常规轮回|
|`src/components/panels/PrestigePanel.tsx:163`|PrestigePanel|type="radio"；name="practice-trial"；onChange={() => setSelectedTrial(trial.id)}|
|`src/components/panels/SectPanel.tsx:264`|SectPanel|value={name}；className="ink-select"；onChange={(event) => setName(event.target.value)}；为山门题名|
|`src/components/panels/TalentsPanel.tsx:776`|SkySession|type="text"；aria-label={ˋ方案 ${slot + 1} 名称ˋ}；value={presetNames[slot] ?? ''}|
|`src/components/panels/market/TargetPicker.tsx:92`|TargetPicker|type="search"；aria-label={ˋ按名称筛选${UP_LABEL[upKind]}ˋ}；placeholder={ˋ搜${UP_LABEL[upKind]}名…ˋ}|
|`src/components/panels/meridian/MeridianJournal.tsx:148`|MeridianJournal|aria-label="脉法雅名"；value={draft}；onChange={event => { setDraft(event.currentTarget.value); nameWarn(''); warn(''); setNotice(''); }}；《 》|
|`src/components/panels/tower/TowerPreparation.tsx:127`|Atlas|aria-label="重回层数"；value={entry}；className="ink-input"|
|`src/components/relic/Duel.tsx:214`|Moment|type="range"；aria-label="逐击回看"；value={index}|
|`src/components/relic/Smith.tsx:53`|Smith|type="checkbox"；onChange={(e) => change(e.target.checked)}；全部入袋|
|`src/components/relic/Stage.tsx:430`|Stage|type="checkbox"；onChange={(e) => setInheritEnhance(e.target.checked)}|
|`src/components/sect/SectRtsStage.tsx:1890`|SectRtsStage|type="range"；value={battle.sides[side].daoTier}；onChange={(event) => restart( battle.mapId, playerFaith.root, battle.ai, battle.bonus, playerFaith.tra|
|`src/components/sect/SectRtsStage.tsx:1911`|SectRtsStage|type="checkbox"；onChange={event => changeTempo(controls.paused, event.target.checked ? .75 : 1)}；缓行 · 四分之三速|
|`src/components/sect/SectRtsStage.tsx:1919`|SectRtsStage|type="checkbox"；onChange={(event) => { controls.muted = !event.target.checked; refresh(); }}|
|`src/components/shell/Delegation.tsx:129`|Contract|type="number"；value={r.batches &#124;&#124; ''}；onChange={e => change({ ...r, batches: Number(e.target.value) })}；最多几炉|
|`src/components/shell/Delegation.tsx:130`|Contract|type="number"；value={r.target ?? ''}；onChange={e => change({ ...r, target: e.target.value === '' ? undefined : Number(e.target.value) })}；存至几枚停（可空）|
|`src/components/shell/Delegation.tsx:134`|Contract|type="checkbox"；onChange={e => change({ ...r, offline: e.target.checked })}；闭关也可续炉|
|`src/components/shell/Delegation.tsx:138`|Contract|type="number"；value={r.reserve}；onChange={e => change({ ...r, reserve: Number(e.target.value) })}；至少留灵石|
|`src/components/shell/Delegation.tsx:140`|Contract|type="checkbox"；onChange={e => change({ ...r, useProof: e.target.checked })}；同意使用一次奇观实证|
|`src/components/shell/Delegation.tsx:144`|Contract|type="number"；value={r.count === 'all' ? readWorldBossState(state).tickets : r.count &#124;&#124; ''}；onChange={e => change({ ...r, count: Number(e.ta；使用讨伐令|
|`src/components/shell/ResourceBook.tsx:106`|ResourceBook|type="search"；aria-label="按原名查灵资"；placeholder="按原名查灵资"|

### fieldset（5 处，4 文件）

|源位置|宿主|现有属性或标签体|
|---|---|---|
|`src/components/modals/CloudSealSection.tsx:198`|CloudSealSection|className="jade-choices"|
|`src/components/panels/PrestigePanel.tsx:159`|PrestigePanel|aria-label="来世试炼"；className="trial-choices"|
|`src/components/panels/star/StarOmenDesk.tsx:86`|OmenDesk|className="omen-guess"|
|`src/components/panels/star/StarOmenDesk.tsx:93`|OmenDesk|className="omen-signs"|
|`src/components/shell/Delegation.tsx:126`|Contract|无判别属性|

### details（36 处，23 文件）

|源位置|宿主|现有属性或标签体|
|---|---|---|
|`src/components/BridgeView.tsx:84`|Shelf|onToggle={e=>toggle(e.currentTarget.open)}|
|`src/components/BridgeView.tsx:86`|Shelf|无判别属性|
|`src/components/chronicle/StoryFarewell.tsx:130`|StoryFarewell|className="st-choices"|
|`src/components/chronicle/StoryHub.tsx:183`|StoryHub|无判别属性|
|`src/components/chronicle/TiandaoShelf.tsx:29`|VolumeRow|onToggle={event => { const row = event.currentTarget.closest('.td-volume'); const pane = event.currentTarget.closest('[data-td-pane]'); if (event.curr|
|`src/components/gameUi/JadePopover.tsx:38`|JadePopover|className={className}|
|`src/components/modals/DaoClueRow.tsx:30`|DaoClueRow|className="practice-note"|
|`src/components/modals/SceneIntroSheet.tsx:229`|SceneIntroSheet|className="practice-note"|
|`src/components/panels/ArenaPanel.tsx:603`|ArenaPanel|className="arena-speech talk"|
|`src/components/panels/ArenaPanel.tsx:607`|ArenaPanel|className="arena-speech"|
|`src/components/panels/ArenaPanel.tsx:616`|ArenaPanel|className="arena-speech"|
|`src/components/panels/PrestigePanel.tsx:220`|PrestigePanel|className="im-teaser-box"|
|`src/components/panels/PrestigePanel.tsx:421`|PrestigePanel|className="ferry-trial-choice"|
|`src/components/panels/SectDiscipleSheets.tsx:323`|SectDisciplesHallContent|className="sect-brief-pupil"|
|`src/components/panels/SectDiscipleSheets.tsx:525`|SectDiscipleDetailContent|无判别属性|
|`src/components/panels/SectDiscipleSheets.tsx:569`|SectDiscipleDetailContent|无判别属性|
|`src/components/panels/SectDiscipleSheets.tsx:635`|SectDiscipleDetailContent|无判别属性|
|`src/components/panels/SectRtsBriefing.tsx:220`|ThreeLayerRoster|className="sect-muster"|
|`src/components/panels/TalentsPanel.tsx:529`|SkySession|className="sky-later"|
|`src/components/panels/TalentsPanel.tsx:533`|SkySession|className="sky-later"|
|`src/components/panels/prestige/FerryPapers.tsx:35`|FerryMirror|无判别属性|
|`src/components/panels/prestige/FerryPapers.tsx:108`|FerryRules|无判别属性|
|`src/components/panels/tower/PracticeRoom.tsx:124`|PracticeRoom|无判别属性；→ ·|
|`src/components/panels/tower/PracticeRoom.tsx:136`|PracticeRoom|open=是|
|`src/components/panels/tower/Trial.tsx:58`|TrialReading|无判别属性|
|`src/components/panels/tower/exploration/Journal.tsx:80`|Journal|open={bookmark.opened?.includes(note.title)}|
|`src/components/relic/Annals.tsx:59`|Debit|className="debit"|
|`src/components/relic/Annals.tsx:130`|Annals|无判别属性|
|`src/components/relic/Annals.tsx:139`|Annals|无判别属性|
|`src/components/relic/Duel.tsx:268`|Duel|无判别属性|
|`src/components/relic/Routes.tsx:42`|Custody|无判别属性|
|`src/components/relic/Smith.tsx:39`|Smith|onToggle={e=>expand(e.currentTarget.open)}|
|`src/components/relic/ThreeWays.tsx:29`|ThreeWays|className="three-ways"；onToggle={e=>show(e.currentTarget.open?compare(source.id,keeper.id,floor):undefined)}|
|`src/components/swordDeck/Loadout.tsx:75`|Loadout|name="sword-gear"；onToggle={revealGear}|
|`src/components/swordDeck/Loadout.tsx:80`|Loadout|name="sword-gear"；onToggle={revealGear}|
|`src/components/swordDeck/Scroll.tsx:56`|TombMap|无判别属性|

### summary（36 处，23 文件）

|源位置|宿主|现有属性或标签体|
|---|---|---|
|`src/components/BridgeView.tsx:85`|Shelf|无判别属性|
|`src/components/BridgeView.tsx:86`|Shelf|无判别属性；其他来路（ ）|
|`src/components/chronicle/StoryFarewell.tsx:131`|StoryFarewell|无判别属性；来世道途、试炼与劫数|
|`src/components/chronicle/StoryHub.tsx:183`|StoryHub|无判别属性；重温旧事 ·|
|`src/components/chronicle/TiandaoShelf.tsx:36`|VolumeRow|无判别属性|
|`src/components/gameUi/JadePopover.tsx:39`|JadePopover|无判别属性|
|`src/components/modals/DaoClueRow.tsx:31`|DaoClueRow|无判别属性|
|`src/components/modals/SceneIntroSheet.tsx:230`|SceneIntroSheet|无判别属性；再多看一点|
|`src/components/panels/ArenaPanel.tsx:603`|ArenaPanel|无判别属性；与 闲谈|
|`src/components/panels/ArenaPanel.tsx:607`|ArenaPanel|无判别属性；·|
|`src/components/panels/ArenaPanel.tsx:616`|ArenaPanel|无判别属性；看全部招式|
|`src/components/panels/PrestigePanel.tsx:221`|PrestigePanel|无判别属性；轮回前后 ·|
|`src/components/panels/PrestigePanel.tsx:422`|PrestigePanel|无判别属性；来世试炼 ·|
|`src/components/panels/SectDiscipleSheets.tsx:324`|SectDisciplesHallContent|无判别属性；· 看天赋|
|`src/components/panels/SectDiscipleSheets.tsx:526`|SectDiscipleDetailContent|无判别属性；授业 ·|
|`src/components/panels/SectDiscipleSheets.tsx:570`|SectDiscipleDetailContent|无判别属性；赐宝 ·|
|`src/components/panels/SectDiscipleSheets.tsx:636`|SectDiscipleDetailContent|无判别属性；战备 ·|
|`src/components/panels/SectRtsBriefing.tsx:221`|ThreeLayerRoster|无判别属性|
|`src/components/panels/TalentsPanel.tsx:530`|SkySession|无判别属性；点亮后，实力怎么变？|
|`src/components/panels/TalentsPanel.tsx:534`|SkySession|无判别属性；后续星印 · 颗|
|`src/components/panels/prestige/FerryPapers.tsx:36`|FerryMirror|无判别属性；随身与暂别 · 按印记查看|
|`src/components/panels/prestige/FerryPapers.tsx:109`|FerryRules|无判别属性；本世的 枚道果从何而来？|
|`src/components/panels/tower/PracticeRoom.tsx:124`|PracticeRoom|data-testid="practice-diff"；查看配装变化|
|`src/components/panels/tower/PracticeRoom.tsx:136`|PracticeRoom|data-testid="practice-result-review"；原局 · 刻 · 敌余气血|
|`src/components/panels/tower/Trial.tsx:59`|TrialReading|无判别属性；仍用 · 第 层得失|
|`src/components/panels/tower/exploration/Journal.tsx:81`|Journal|无判别属性|
|`src/components/relic/Annals.tsx:60`|Debit|无判别属性；本次收支|
|`src/components/relic/Annals.tsx:131`|Annals|无判别属性；辨认器身|
|`src/components/relic/Annals.tsx:140`|Annals|无判别属性；静观旧影|
|`src/components/relic/Duel.tsx:269`|Duel|无判别属性；第 层 · 逐击战录|
|`src/components/relic/Routes.tsx:43`|Custody|无判别属性；· 化去原件|
|`src/components/relic/Smith.tsx:40`|Smith|无判别属性；选材另铸 ·|
|`src/components/relic/ThreeWays.tsx:30`|ThreeWays|无判别属性；同敌再试 · 让 借招|
|`src/components/swordDeck/Loadout.tsx:76`|Loadout|无判别属性；另有 种招式，怎样学？|
|`src/components/swordDeck/Loadout.tsx:81`|Loadout|无判别属性；· 气血 起手护盾|
|`src/components/swordDeck/Scroll.tsx:57`|TombMap|无判别属性；看牌库与古器 · 点牌名读效果|

### kbd（8 处，5 文件）

|源位置|宿主|现有属性或标签体|
|---|---|---|
|`src/components/combat/DuelStage.tsx:386`|DuelStage|className="duel-keycap"；Q|
|`src/components/combat/DuelStage.tsx:403`|DuelStage|className="duel-keycap"；E|
|`src/components/combat/DuelStage.tsx:422`|DuelStage|className="duel-keycap"；Shift|
|`src/components/combat/DuelStage.tsx:439`|DuelStage|className="duel-keycap"；Space|
|`src/components/panels/prestige/SkyRite.tsx:80`|SkyTrial|无判别属性|
|`src/components/towerControls/ControlDeck.tsx:75`|Skill|无判别属性|
|`src/components/towerDream/TowerDream.tsx:233`|DreamStage|无判别属性|
|`src/components/towerInk/ExamRail.tsx:40`|ExamRail|无判别属性；T|

### textarea（4 处，2 文件）

|源位置|宿主|现有属性或标签体|
|---|---|---|
|`src/components/chronicle/TiandaoCabinet.tsx:259`|TiandaoCabinet|aria-label="来卷全文"；placeholder="在此粘贴全文，或将文件拖到纸上"；value={pasted}|
|`src/components/chronicle/TiandaoCabinet.tsx:269`|TiandaoCabinet|aria-label="天道创作包"；value={page.text}|
|`src/components/modals/SaveModal.tsx:273`|SaveModal|id="save-export"；placeholder="点击复制后显示备份码"；value={backup}|
|`src/components/modals/SaveModal.tsx:286`|SaveModal|id="save-import"；placeholder="粘贴备份码或存档全文"；value={incoming}|

### form（4 处，4 文件）

|源位置|宿主|现有属性或标签体|
|---|---|---|
|`src/components/modals/CloudSealSection.tsx:225`|CloudSealSection|className="jade-lookup"|
|`src/components/panels/SectPanel.tsx:261`|SectPanel|无判别属性|
|`src/components/panels/meridian/MeridianJournal.tsx:145`|MeridianJournal|无判别属性|
|`src/components/panels/tower/TowerPreparation.tsx:126`|Atlas|className="sheet-actions"|

## 5. 哪些是自动接管，哪些只是用户主动打开

A＝存档/前台时钟/页面状态就可触发，不需另按“打开”。B＝玩家已发起活动，进入结果或新阶段时出面。C＝留在源码、但普通 600 关入口被上游条件挡住，或只能主动回看。仅有 JSX 不能证明实际抢焦点、玩家一定遇见、更不能给出碰撞率。以下从真实挂载者反查，不以组件命名推断。

|面 / 类型|真实触发与抑制（固定基线）|如何退出、重叠或不出现|
|---|---|---|
|存档异常 / 设置（A）|初始 saveStatus 不为 ready 则请求 shell:save；unsafe 状态另有 effect 请求同一槽，见 `src/App.tsx:156`、`src/App.tsx:192–196`。|实际挂载条件 showSave 且非 ritual；未展示时 unsafe 有按钮可再开，见 `src/App.tsx:987–990`。设置中的云写入且处于 cloud 分页时不传关闭回调：`src/components/modals/SaveModal.tsx:227–235`。并非每个新号都自动打开设置。|
|离线归山 / 手动回看（A）|阈值 600 秒（`src/engine/offlineEngine.ts:55`）；恢复时 elapsed 达阈值换新 summary，否则沿用旧 pending（`src/engine/saveEngine.ts:380–384`）。store 恢复调用见 `src/store/worldStore.ts:2819`。App 保留最后一份回执给 shell:recap（`src/App.tsx:197–202`）。|有效条件 briefing 且 !showSave 且 !ritual（`src/App.tsx:988–990`）。翻开收支明细与返回只切 ledgerOpen；“去看看”重验 epoch/life、原回执和 action，回看不能当新领取（`src/components/modals/OfflineBriefingModal.tsx:69–83`、`src/components/modals/OfflineBriefingModal.tsx:119–151`）。|
|六种主动邀约 ActiveInvitation（A）|只在 grandTowerScale===600 的壳（`src/App.tsx:899–903`）。F0/10/15/100/250/600 是候选边缘，不是到关必须弹；同一项不再积欠；上次之后最少 900,000 活跃毫秒，滚动活跃/墙钟 60 分钟各小于 3。见 `src/data/progressionEconomy/invitations.ts:4–10`、`src/engine/progressionEconomy/invitationClock.ts:6–8`、`src/engine/progressionEconomy/invitationClock.ts:34–62`。|真实输入后 550 ms / 10 秒定时采样，正按键/指、战斗、open dialog 或非 hidden 的 role=dialog、编辑焦点都占位（`src/components/onboarding/ActiveInvitation.tsx:27–65`）。store 二次验目标/保存/场次，跳过或接受需身份匹配（`src/store/worldStore.ts:940–980`）。有 visible、非 blocked 才建一个 InkDialog；接受时按 ID 导向六处目标，未让六张卡同时弹出（`src/components/onboarding/ActiveInvitation.tsx:70–97`）。|
|强课 StrongTutorialOverlay（A / 主动点课）|600 且非 unsafe 才挑 lesson，新档 init 另查 veteran/进度；App 只在 paid 或 lesson===requested 时挂，点课入口由顶部 HUD 注入（`src/App.tsx:226–230`、`src/App.tsx:796`、`src/App.tsx:899–903`、`src/App.tsx:1099–1103`；`src/components/onboarding/StrongTutorialOverlay.tsx:227–236`）。接受邀约只做 answer 与导航，不等于已启动一张强课。|!blocked、允许的 sheet、已发放且没完课，才有目标聚光；强态截非目标输入，Esc 或跳过可退出，找不到目标超时；弱态不截输入。当前 App 入口是 tutorial &&，不是组件内部无 id 的 GentleCoach 分支平时必启动（`src/components/onboarding/StrongTutorialOverlay.tsx:87–94`、`src/components/onboarding/StrongTutorialOverlay.tsx:132–183`、`src/components/onboarding/StrongTutorialOverlay.tsx:254–265`、`src/components/onboarding/StrongTutorialOverlay.tsx:278–290`、`src/components/onboarding/StrongTutorialOverlay.tsx:339`、`src/components/onboarding/StrongTutorialOverlay.tsx:511–515`）。|
|天机择宝 CuratedPickModal（B）|仅在 pendingCuratedPick 从无变有时尝试打开，需 !blocking、!showSave、!autoIntro、!sheetRequest（`src/App.tsx:595–603`）。塔连闯有 pending 时先释放战斗锁，不再选旧里程碑（`src/components/panels/CombatPanel.tsx:294–304`）。仙坊购买/学校操作也可显式开同一槽（`src/components/panels/market/CommonMarket.tsx:131`、`src/components/panels/SchoolPanel.tsx:131`）。|先呈选项、领后切结果；既无 pending 又无 claimed 则关闭，可稍后再择（`src/App.tsx:942`、`src/components/modals/CuratedPickModal.tsx:121–149`、`src/components/modals/CuratedPickModal.tsx:225–246`、`src/components/modals/CuratedPickModal.tsx:271–297`）。首次边被挡住时，该 effect 没有把 pending 每帧重弹的队列；有 pending 的其它页面可手动开。|
|大境庆典/渡劫/淬炼/飞升（B）|rite 或 result 到来后由根组件显示，日常 shell 的 blocking 含全套 ritual；realmCelebration 且无 ascensionResult 才出境界庆典（`src/App.tsx:190–202`、`src/App.tsx:993–996`）；后三种各有独立条件（`src/App.tsx:1057–1059`）。|本系列的试炼/结果入口见 `src/components/modals/TribulationModal.tsx:25–43`、`src/components/modals/TribulationModal.tsx:140`、`src/components/modals/RefiningModal.tsx:18–28`、`src/components/modals/AscensionModal.tsx:17–41`。显示试炼结果不等于本 UI 主动替玩家发起付费/试炼。|
|轮回择命/辞山、神器仪式（A/B）|有 pendingDestinyChoices 的新载/换档直接选 prestige；在 hub 且此条件变真也转场，待选时用 DestinyStage 替正文，不是另一个原生 dialog（`src/App.tsx:145–147`、`src/App.tsx:420–429`、`src/components/panels/PrestigePanel.tsx:186–194`）。成功辞山留同 epoch crossing；StoryArrival 只认本场，依人物或静态模式出戏/纸页/status（`src/components/chronicle/StoryFarewell.tsx:40–54`、`src/components/chronicle/StoryFarewell.tsx:101–111`、`src/components/panels/prestige/DestinyStage.tsx:103`）。|神器待选：非 blocking、非 save、无待择命、pendingArtifactCount>0；独立于手动 shell:artifacts。仪式模式 App 不提供关闭回调（`src/App.tsx:221–222`、`src/App.tsx:959–976`、`src/components/artifacts/ArtifactHallModal.tsx:150–160`、`src/components/artifacts/ArtifactHallModal.tsx:466`）。不能把择命正文切换与三个新 dialog 相加。|
|塔连闯战报、论道结果与临场签、镇世战报（B）|连闯 onChainEnd 生成总报并停战；对决 onResult 显结果；论道连续赛 pendingBoons 非空则改呈三选界面；镇世结束/扫荡 receipt 切入 WorldBossReport（`src/components/panels/CombatPanel.tsx:319–344`、`src/components/combat/DuelStage.tsx:130–139`、`src/components/panels/ArenaPanel.tsx:286–328`、`src/components/worldBoss/WorldBossStage.tsx:544–571`）。|总报为 ARIA 遮层而非 InkDialog；有 F50 旧里程碑时总报让位（`src/components/panels/CombatPanel.tsx:360`、`src/components/panels/CombatPanel.tsx:389`、`src/components/panels/tower/GrandTowerWidgets.tsx:350`）。镇世战果是 InkDialog，可回殿（`src/components/worldBoss/WorldBossStage.tsx:632–646`、`src/components/worldBoss/WorldBossReport.tsx:232`）。|
|抽卡演出（B）|星台抽到非空 outcomes 或初选有结果才 setReveal（`src/components/panels/star/StarCallAltar.tsx:86–101`）；reveal 存在才挂、关掉清空（`src/components/panels/star/StarCallAltar.tsx:527–540`）。|原生 showModal 失败退为 open；减动/立即模式影响揭示（`src/components/panels/star/StarCallRevealModal.tsx:99–127`）。GachaRevealModal 的定义不代表这次抽卡要再开第二个弹窗（`src/components/modals/GachaRevealModal.tsx:62`）。|
|宗门首脉捷报（B）|首脉、未读、非教程、非 sheet、非引导、非急报、未比赛才挂（`src/components/panels/SectPanel.tsx:80–90`、`src/components/panels/SectPanel.tsx:299–305`）；本机已读记录见 `src/components/sect/sectRtsPresentation.ts:402–415`。|FirstVeinReport 的末句换 HallSpotlight 原生 dialog，并非两张同时出现（`src/components/sect/sectDisclosureView.tsx:57–82`、`src/components/sect/sectDisclosureView.tsx:93–111`）。另一个三峰夺脉教程由 practice() 改状态，不能因为同在宗门就计作强制首报（`src/components/panels/SectPanel.tsx:92`、`src/components/panels/SectPanel.tsx:249`、`src/components/panels/SectPanel.tsx:296`）。|
|已进入鬼市/剑匣后的首遇（B）|掌眼场按设备 owner 的 lesson 标记决定开门后的新手状态，lesson 与 preview 存在才画引导（`src/components/panels/market/AppraisalStage.tsx:21–35`、`src/components/panels/market/AppraisalStage.tsx:147–162`）。剑匣 offered 由入口和 offerIntro() 决定，可跳过也可主动入演练（`src/components/swordDeck/SwordDeck.tsx:81–95`、`src/components/swordDeck/SwordDeck.tsx:307–319`）。|都是已进该角色桌面的子阶段；掌眼场复用 showModal hook（`src/components/panels/market/AppraisalSheet.tsx:4–25`）；剑匣本体见 `src/components/swordDeck/SwordDeck.tsx:353`，不等于首页自主邀约。|
|旧 OpeningPrologue / 旧剧情里程碑（C）|openingBeat 初值条件有 pendingDestinyChoices、600 制、bestTowerWave 为零时直接返回 null；持续旧导演对 600 制、storyBlocked 或已有 openingBeat 同样返回。其余资格检查与未见、真实原档、自动化开关相关（`src/App.tsx:159–171`、`src/App.tsx:290–312`、`src/engine/milestoneDirector.ts:33–35`、`src/engine/milestoneDirector.ts:68–96`）。|仅存在 beat 才挂 OpeningPrologue 或 StoryTheatre；切页时清理旧 beat；可跳，长生录仍有手动 replay（`src/App.tsx:261–278`、`src/App.tsx:1060–1066`、`src/components/chronicle/OpeningPrologue.tsx:44–51`、`src/components/chronicle/ChronicleBook.tsx:67`）。不能写成当前 600 新档必自动播放。|
|GrandMilestoneBanner（C）|源表 F1 toast，F5/10/25/50 modal；首世未飞、未跳故事、未见且本局通过（含跳过段）命中；toast 5.8 秒（`src/components/panels/tower/GrandMilestoneBanner.tsx:26–94`、`src/components/panels/tower/GrandMilestoneBanner.tsx:98–132`、`src/components/panels/tower/GrandMilestoneBanner.tsx:161`）。|默认 App 确实传 onTutorialReport={setReport}（`src/App.tsx:837–846`）。选旧 beat 时是 onTutorialReport ? null : pickGrandMilestoneBeatForClear(...)（`src/components/panels/CombatPanel.tsx:295–303`）。源表 1+4 条不等于普通 600 界面实际自动看到 5 条。|
|首访 SceneIntroSheet / 展示台首缘（C）|首次普通场景仅 rememberSceneIntro，arriving 初值 null，源内 setter 只见清 null；带帮助按钮可主动打开。初选护道人另有展示台挂点（`src/App.tsx:158`、`src/App.tsx:223–237`、`src/App.tsx:464`、`src/App.tsx:563`、`src/App.tsx:605–608`、`src/App.tsx:979–985`；`src/App.tsx:101–108`、`src/components/playerLoop/V11ShowcaseHarness.tsx:675`）。|“帮助面存在 / 展示档能看 / 普通新号首访强制出现”不可互相代替。|
|轻横幅/状态回执（非 A 式打断）|教学解封/结果是 role=status，1.9s 或 2.1s 消退；主线固定奖励回执在正常 claim 成功后自动显示 2.3s（`src/components/onboarding/UnlockCeremonyBanner.tsx:12–33`、`src/App.tsx:1154–1169`）。剑匣被动里程碑/短提示见 `src/components/swordDeck/SwordGate.tsx:27–60`。|不因出现文字便新增一张必须点的模态。分身急信还需选信件才 openSheet（`src/components/panels/ClonePanel.tsx:40–53`）。托付也要主动按键，保存中不可关闭且有独立 quote/重入防护（`src/components/shell/Delegation.tsx:98–119`、`src/components/shell/Delegation.tsx:153–180`）。|

### 抑制、重叠和嵌套的可证边界

1. **保存、离线、仪式并非三张一起挂。** ritual 阻止 save 与离线，showSave 压住 return；普通 sheet 受 blocking 控制（`src/App.tsx:190–202`、`src/App.tsx:231–236`、`src/App.tsx:987–990`）。三个仪式族是并列判断，不足以反推各状态在真实游玩中能并存（`src/App.tsx:1057–1059`）。
2. **真有意叠层。** StrongTutorial 找当前最上层已开 dialog，允许择宝中的兵形比较等八种课/单组合。层内按钮能否触达仍需 paid/requested 与 DOM 可见目标（`src/components/onboarding/StrongTutorialOverlay.tsx:90`、`src/components/onboarding/StrongTutorialOverlay.tsx:254–265`、`src/App.tsx:226–230`）。JadeCard 允许在一张原有纸页之上再开，截上传的 Esc/点击，InkDialog 在没有其它 open dialog 时才给原触发器还焦点（`src/components/gameUi/JadePopover.tsx:7–23`、`src/components/modals/InkDialog.tsx:28–35`）。
3. **静态相容不等于已复现同时挡屏。** 神器待选要求无 blocking/save/待择命，但不要求普通 sheet 槽为空；因此部分普通 sheet 与神器仪式的呈现条件不互斥（`src/App.tsx:221–235`、`src/App.tsx:940–945`、`src/App.tsx:959–976`）。天机择宝的上升边反之可能被当时的其它单挡住；不据此编造碰撞次数。
4. **模态检测有两种口径。** 邀约的空闲席同时查 open dialog 与 [role=dialog]:not([hidden])；InkDuel 检查 open 原生 dialog 和 stopped/suspended。里程碑 modal 独立暂停，连闯总报走 stopped（`src/components/onboarding/ActiveInvitation.tsx:27–37`、`src/components/towerInk/InkDuel.tsx:239–251`、`src/components/panels/CombatPanel.tsx:272–276`）。镇世殿本体使用 dialog open，按 Esc 先确认无其它 dialog:modal，再走自己的关闭（`src/components/worldBoss/WorldBossHall.tsx:229–235`）；open、原生 showModal 与 ARIA 不是同一机制。
5. **全屏的证据不取决于是否 Portal。** 试演遮布 fixed/inset:0，内层最多 480px、高 100dvh（`src/components/panels/tower/practice.css:93–108`）。宗战、夺脉演练、守神试炼和护阵选关有独立满幅规则（`src/components/sect/sectRtsSandbox.css:1–10`、`src/components/sect/SectRtsSpotlight.css:2–11`、`src/components/panels/meridian/MeridianTrial.css:8–16`、`src/styles/scene-cave.css:519`）。戏台 fixed/inset（`src/components/chronicle/InkAvgTheatre.css:7`）。反向例：都转 body 的奇遇因果录宽 min(94vw,38rem)、经脉手记宽 min(56rem,95vw)，不是全幅框（`src/components/panels/tower/exploration/exploration.css:325–332`、`src/components/panels/meridian/MeridianJournal.css:8–14`）；StudyLedger 只把读数嵌入 hero（`src/components/shell/StudyLedger.tsx:22–27`）。剑匣/掌眼原生 dialog 不直接用 Portal 也能全屏（`src/components/swordDeck/desk.css:2–9`、`src/components/panels/market/appraisal.css:5–14`、`src/components/swordDeck/SwordDeck.tsx:353`、`src/components/panels/market/AppraisalStage.tsx:137`）。
6. **整备面、试演按钮与自动开战不可重复计数。** 塔前或败报先提供有条件的入口，按 practice-entry 才开本地 open，之后加载试演（`src/components/panels/tower/PracticeEntry.tsx:20–35`）。洞府守阵教程是 practice 创建一份独立 lesson 试验，和已在跑的护阵地图并非同一份（`src/components/panels/cave/LivingFormation.tsx:34–36`、`src/components/panels/cave/LivingFormation.tsx:56–62`、`src/components/panels/cave/ValleyBattle.tsx:52`、`src/components/panels/cave/ValleyBattle.tsx:259`）。不会把这两支纳入开机必弹数。
7. **旧场景与普通挂载分离。** 旧 HubMountain 源有“山门百殿总览”（`src/components/hub/HubMountain.tsx:816`）；普通 App 山门分支挂的是 MountainSlot（`src/App.tsx:830–836`）。GachaRevealModal 定义照收，普通星台渲染另一组件（`src/components/modals/GachaRevealModal.tsx:62`、`src/components/panels/star/StarCallAltar.tsx:528`）。课上聚光和人物短句也不都是必点：强课/剑匣 Spotlight CSS fixed/inset，但轻态可不截输入；人物短句转入触发器所在 open dialog 或 body，是 role=status（`src/components/onboarding/strongTutorial.css:10–17`、`src/components/swordDeck/SpotlightCoach.css:2–3`、`src/components/panels/crafts/CharacterWhisper.tsx:54–66`）。

## 6. 复算与边界

**复核方法。** 下列命令在冻结仓库根运行，只读源码；无需浏览器或存档。依赖使用 package-lock 的 TypeScript 5.9.3。独立词法计数对 14 种开标签分别复核，与 AST 一致；role 和 portal 另查，不相加。

~~~bash
git rev-parse HEAD:src
rg -nUP --glob '*.tsx' --glob '!*.test.*' --glob '!*.spec.*' '<(?:InkDialog|InkSheet|JadeCard|dialog|select|input|fieldset|details|summary|kbd)(?=[\s>/])' src
rg -n 'createPortal\(|role="(alert)?dialog"|aria-modal=' src --glob '*.tsx' --glob '!*.test.*'
rg -n 'onTutorialReport|pickGrandMilestoneBeatForClear|setArriving\(|nextHubMilestoneBeat|pendingArtifactCeremony' src/App.tsx src/components/panels/CombatPanel.tsx
~~~

~~~bash
node --input-type=commonjs <<'JS'
const ts=require('typescript'), fs=require('node:fs'), cp=require('node:child_process');
const paths=cp.execFileSync('git',['ls-files','-z','--','src']).toString().split('\0').filter(p=>p.endsWith('.tsx'));
const prod=paths.filter(p=>!(/\.(test|spec)\.|\/(__tests__|tests)\//.test(p)));
const keys='InkDialog InkSheet JadeCard JadePopover JadeReading dialog select input fieldset details summary kbd textarea form portal roleDialog'.split(' '), n=Object.fromEntries(keys.map(k=>[k,0])), six=new Set();
for(const p of prod){const f=ts.createSourceFile(p,fs.readFileSync(p,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 if(f.parseDiagnostics.length) throw Error(p);
 function walk(a){
  if(ts.isJsxOpeningElement(a)||ts.isJsxSelfClosingElement(a)){
   const k=a.tagName.getText(f); if(Object.hasOwn(n,k)) n[k]++;
   if(['select','input','fieldset','details','summary','kbd'].includes(k))six.add(p);
   if(a.attributes.properties.some(x=>ts.isJsxAttribute(x)&&x.name.getText(f)==='role'&&x.initializer&&ts.isStringLiteral(x.initializer)&&['dialog','alertdialog'].includes(x.initializer.text)))n.roleDialog++;
  }
  if(ts.isCallExpression(a)&&a.expression.getText(f)==='createPortal') n.portal++;
  ts.forEachChild(a,walk);
 }walk(f);
}
console.log({tsx:paths.length,nonTest:prod.length,sixFiles:six.size,n});
JS
~~~

- 正反检查：只读 JSX 开标签，不把导入、关闭标签、同名 test fixture 或 CSS/DOM 查询当成一次创建。`src/components/gameUi/mobileCraft.test.tsx:40` 的确创建一个 InkDialog，但不入 40。动态 role 表达式须单独看，不把 role=status 或资料插槽归成 dialog。
- 项目根入口以代码创建的启动失败页是 main/h1/p/button，不是六类表单（`src/main.tsx:5–15`）。PWA 仅从明确的安装按钮调用已捕获的安装事件 prompt（`src/components/modals/PowerPwaSection.tsx:65`、`src/pwa/index.ts:42–48`），不混作 InkDialog。文档、研究沙盘、测试脚手架不是正服控件底账。
- 这份报告只确定源码中**容器挂载、控件位置、可达条件与局部相斥关系**。未以源码量冒充实测发生频率，也未将控件、一个业务事件和屏幕上同时存在的窗口数混算。
