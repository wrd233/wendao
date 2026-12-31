// GENERATED. No hand edits.
export const DIAGNOSIS = {
 "rules": [
  {
   "id": "NONE_INVALID",
   "priority": 0,
   "examId": null,
   "predicate": "invalid",
   "template": "这份战报不能对应一场可复核的战斗。",
   "params": [],
   "practiceAction": "none"
  },
  {
   "id": "NONE_WORLD",
   "priority": 1,
   "examId": null,
   "predicate": "world",
   "template": "世界首领按讨伐或真杀各自结算，不套用塔层败因。",
   "params": [],
   "practiceAction": "none"
  },
  {
   "id": "NONE_NOT_LOSS",
   "priority": 2,
   "examId": null,
   "predicate": "notLoss",
   "template": "这不是一份已确认的败局战报。",
   "params": [],
   "practiceAction": "none"
  },
  {
   "id": "NONE_UNSUPPORTED_FLOOR",
   "priority": 3,
   "examId": null,
   "predicate": "unsupportedFloor",
   "template": "这层不在八题关口表内，不套用该表的败因。",
   "params": [],
   "practiceAction": "none"
  },
  {
   "id": "EVIDENCE_CONFLICT",
   "priority": 4,
   "examId": null,
   "predicate": "conflict",
   "template": "本场记录相互矛盾，不能据此归因。",
   "params": [],
   "practiceAction": "review"
  },
  {
   "id": "PART_REMAINED",
   "priority": 10,
   "examId": "Q6",
   "predicate": "failedAndPart",
   "template": "部件在截止时仍余{hpPercent}气血，本场没有关闭部件或取消护柱者副读条。",
   "params": [
    "hpPercent"
   ],
   "practiceAction": "native"
  },
  {
   "id": "MISS_Q1",
   "priority": 20,
   "examId": "Q1",
   "predicate": "failed",
   "template": "同批合围的有效时限内，击破的不同标记者为{got}名，过线需{need}名。",
   "params": [
    "got",
    "need"
   ],
   "practiceAction": "native"
  },
  {
   "id": "MISS_Q2",
   "priority": 21,
   "examId": "Q2",
   "predicate": "failed",
   "template": "本场最多在一轮封住{got}个射源、挡下{other}枚同轮原生箭，封住一个源或同轮挡两箭才过线。",
   "params": [
    "got",
    "other"
   ],
   "practiceAction": "native"
  },
  {
   "id": "MISS_Q3",
   "priority": 22,
   "examId": "Q3",
   "predicate": "failed",
   "template": "有盾的这一局实际打开{got}次空门，擦到侧甲不算破盾。",
   "params": [
    "got"
   ],
   "practiceAction": "native"
  },
  {
   "id": "MISS_Q4",
   "priority": 23,
   "examId": "Q4",
   "predicate": "failed",
   "template": "两次不同锁向都已结算，成功躲开、化解或代承且主角当刻仍活的次数为{got}。",
   "params": [
    "got"
   ],
   "practiceAction": "native"
  },
  {
   "id": "MISS_Q5",
   "priority": 24,
   "examId": "Q5",
   "predicate": "failed",
   "template": "本场打中{got}个不同的暴露相位，过线需{need}个；同一面连击不另算。",
   "params": [
    "got",
    "need"
   ],
   "practiceAction": "native"
  },
  {
   "id": "MISS_Q6",
   "priority": 25,
   "examId": "Q6",
   "predicate": "failed",
   "template": "本场真正关闭部件或取消护柱者副读条的次数为{got}，打在首领身上不算拆柱。",
   "params": [
    "got"
   ],
   "practiceAction": "native"
  },
  {
   "id": "MISS_Q7",
   "priority": 26,
   "examId": "Q7",
   "predicate": "failed",
   "template": "已到供给兑现时刻的轮次里，成功阻止供给的轮数为{got}。",
   "params": [
    "got"
   ],
   "practiceAction": "native"
  },
  {
   "id": "MISS_Q8",
   "priority": 27,
   "examId": "Q8",
   "predicate": "failed",
   "template": "有实弹的轮次里，穿出缺口、合法拦截或擦弹的有效轮数为{got}。",
   "params": [
    "got"
   ],
   "practiceAction": "native"
  },
  {
   "id": "EXAM_PASSED",
   "priority": 40,
   "examId": null,
   "predicate": "passed",
   "template": "本场有{got}项同类有效记录，已达到这道题的及格线，不能归为没有解题。",
   "params": [
    "got"
   ],
   "practiceAction": "compare"
  },
  {
   "id": "TICKET_WINDOW",
   "priority": 60,
   "examId": null,
   "predicate": "windowReject",
   "template": "有{rejectRoots}个不同原生事件的应答被判不在有效窗内，记录不能区分过早还是过晚。",
   "params": [
    "rejectRoots"
   ],
   "practiceAction": "compare"
  },
  {
   "id": "RECORDED_HIT",
   "priority": 61,
   "examId": null,
   "predicate": "directHit",
   "template": "一次原生来袭使主角气血从{beforeHp}降到{afterHp}，仅凭这次受击不能还原整场败因。",
   "params": [
    "beforeHp",
    "afterHp"
   ],
   "practiceAction": "compare"
  },
  {
   "id": "QUOTE_UNAVAILABLE",
   "priority": 70,
   "examId": null,
   "predicate": "quoteUnavailable",
   "template": "本场在约{elapsedSeconds}秒时结束，当前无法给出可比较的投资报价。",
   "params": [
    "elapsedSeconds"
   ],
   "practiceAction": "compare"
  },
  {
   "id": "QUOTE_NO_MAIN",
   "priority": 71,
   "examId": null,
   "predicate": "quoteNoMain",
   "template": "这一局持续约{elapsedSeconds}秒，所比较的两套配装里至少一套没选主兵，这不等于败因。",
   "params": [
    "elapsedSeconds"
   ],
   "practiceAction": "compare"
  },
  {
   "id": "QUOTE_BARRIER",
   "priority": 72,
   "examId": null,
   "predicate": "quoteBarrier",
   "template": "这一局持续约{elapsedSeconds}秒，配装对比含有壁障条件，不能只看伤害变化判断输赢。",
   "params": [
    "elapsedSeconds"
   ],
   "practiceAction": "compare"
  },
  {
   "id": "QUOTE_CONTEXT",
   "priority": 73,
   "examId": null,
   "predicate": "quoteContext",
   "template": "本场在约{elapsedSeconds}秒时结束，当前报价只用于比较配装，不能据此断言战力不足。",
   "params": [
    "elapsedSeconds"
   ],
   "practiceAction": "compare"
  },
  {
   "id": "LOSS_ONLY",
   "priority": 99,
   "examId": null,
   "predicate": "always",
   "template": "本场在约{elapsedSeconds}秒时结束，目前没有足够记录指出哪一拍失手。",
   "params": [
    "elapsedSeconds"
   ],
   "practiceAction": "compare"
  }
 ],
 "routes": [
  {
   "id": "R_Q1_rank",
   "examId": "Q1",
   "forms": [
    "sword"
   ],
   "practiceText": "先退到岔口外，让三个原本不共线的标记者抢同一路。"
  },
  {
   "id": "R_Q1_band",
   "examId": "Q1",
   "forms": [
    "star"
   ],
   "practiceText": "让敌追过环带，一轮走位保留能覆盖的侧身，不硬拉王。"
  },
  {
   "id": "R_Q1_fuse",
   "examId": "Q1",
   "forms": [
    "gu"
   ],
   "practiceText": "保持队列到活爆蛛起爆，再用雾场收尾；不要求传染回灌。"
  },
  {
   "id": "R_Q2_flank",
   "examId": "Q2",
   "forms": [
    "sword"
   ],
   "practiceText": "先换射线再瞄后排，不给前盾截走那一拍。"
  },
  {
   "id": "R_Q2_cover",
   "examId": "Q2",
   "forms": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ],
   "practiceText": "不用剑打断，让两枚原生箭实际撞同一掩体。"
  },
  {
   "id": "R_Q2_windup",
   "examId": "Q2",
   "forms": [
    "thunder"
   ],
   "practiceText": "避开盾列，在可打断副施术者开始读条后瞄准标记。"
  },
  {
   "id": "R_Q3_pressure",
   "examId": "Q3",
   "forms": [
    "blade"
   ],
   "practiceText": "在盾压力接近零时软停手，留一次近劈把真定力归零。"
  },
  {
   "id": "R_Q3_column",
   "examId": "Q3",
   "forms": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ],
   "practiceText": "不削定抢判，先把锁向冲撞引到真实可碎柱。"
  },
  {
   "id": "R_Q3_hinge",
   "examId": "Q3",
   "forms": [
    "star"
   ],
   "practiceText": "趁重铸面翻转，以原生环击击中有实体的侧栓，使定力阀释放。"
  },
  {
   "id": "R_Q4_walk",
   "examId": "Q4",
   "forms": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ],
   "practiceText": "看见封存的白线后垂直步退，保留闪避给第二次锁向。"
  },
  {
   "id": "R_Q4_guard",
   "examId": "Q4",
   "forms": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ],
   "practiceText": "保住原生护弧的29刻，不按预告一亮就开。"
  },
  {
   "id": "R_Q4_body",
   "examId": "Q4",
   "forms": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ],
   "practiceText": "让首道突袭路径先碰柱，并预留一段横移给下一道。"
  },
  {
   "id": "R_Q5_rear",
   "examId": "Q5",
   "forms": [
    "blade"
   ],
   "practiceText": "不破定也不等技能，封相时沿身侧绕开，留原生重劈给露面。"
  },
  {
   "id": "R_Q5_orbit",
   "examId": "Q5",
   "forms": [
    "star"
   ],
   "practiceText": "不靠削定，在边沿保持2.45wu；换相时沿环弧滑到露侧。"
  },
  {
   "id": "R_Q5_castoff",
   "examId": "Q5",
   "forms": [
    "sword"
   ],
   "practiceText": "先放去剑留轨，等回剑过露面；主角在退路上而不是硬接。"
  },
  {
   "id": "R_Q6_part",
   "examId": "Q6",
   "forms": [
    "sword"
   ],
   "practiceText": "从王切到最近活部件；可见记号不等于可打的部件。"
  },
  {
   "id": "R_Q6_switchplate",
   "examId": "Q6",
   "forms": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ],
   "practiceText": "放弃输出去最近的刻印，连续站足72刻才可关闭关联活柱。"
  },
  {
   "id": "R_Q6_agent",
   "examId": "Q6",
   "forms": [
    "thunder"
   ],
   "practiceText": "另选真正可断的护柱者；不直接打断免控王。"
  },
  {
   "id": "R_Q7_killcaster",
   "examId": "Q7",
   "forms": [
    "sword"
   ],
   "practiceText": "绕过两名眷属，将普攻角度压在莲灯施术者本体。"
  },
  {
   "id": "R_Q7_cull",
   "examId": "Q7",
   "forms": [
    "gu"
   ],
   "practiceText": "把两名食粮引入同一喷雾场，追清第二只，不要求王死。"
  },
  {
   "id": "R_Q7_cut",
   "examId": "Q7",
   "forms": [
    "blade"
   ],
   "practiceText": "站在孵化/治疗施术者身侧，保留一次有限断条。"
  },
  {
   "id": "R_Q8_gap",
   "examId": "Q8",
   "forms": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ],
   "practiceText": "以步速穿过至少1.2wu的可行缺口，不消耗冲刺。"
  },
  {
   "id": "R_Q8_graze",
   "examId": "Q8",
   "forms": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ],
   "practiceText": "锁一枚弹的过路点，保留一段疾行擦过并抢内圈。"
  },
  {
   "id": "R_Q8_mirror",
   "examId": "Q8",
   "forms": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ],
   "practiceText": "用关内可碎挡片截一枚活弹，候选返线只在射源真实仍在时发生。"
  }
 ],
 "floorTable": [
  {
   "floor": 15,
   "examId": "Q1",
   "diagnosisKey": "v15.F15.Q1.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q1_rank",
    "R_Q1_band",
    "R_Q1_fuse"
   ]
  },
  {
   "floor": 30,
   "examId": "Q2",
   "diagnosisKey": "v15.F30.Q2.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q2_flank",
    "R_Q2_cover",
    "R_Q2_windup"
   ]
  },
  {
   "floor": 45,
   "examId": "Q3",
   "diagnosisKey": "v15.F45.Q3.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q3_pressure",
    "R_Q3_column",
    "R_Q3_hinge"
   ]
  },
  {
   "floor": 50,
   "examId": "Q8",
   "diagnosisKey": "v15.F50.Q8.explain",
   "role": "domainBoss",
   "bossId": "python_king",
   "nativeRouteIds": [
    "R_Q8_gap",
    "R_Q8_graze",
    "R_Q8_mirror"
   ]
  },
  {
   "floor": 65,
   "examId": "Q4",
   "diagnosisKey": "v15.F65.Q4.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q4_walk",
    "R_Q4_guard",
    "R_Q4_body"
   ]
  },
  {
   "floor": 80,
   "examId": "Q7",
   "diagnosisKey": "v15.F80.Q7.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q7_killcaster",
    "R_Q7_cull",
    "R_Q7_cut"
   ]
  },
  {
   "floor": 95,
   "examId": "Q5",
   "diagnosisKey": "v15.F95.Q5.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q5_rear",
    "R_Q5_orbit",
    "R_Q5_castoff"
   ]
  },
  {
   "floor": 100,
   "examId": "Q4",
   "diagnosisKey": "v15.F100.Q4.explain",
   "role": "domainBoss",
   "bossId": "tiger_king",
   "nativeRouteIds": [
    "R_Q4_walk",
    "R_Q4_guard",
    "R_Q4_body"
   ]
  },
  {
   "floor": 115,
   "examId": "Q1",
   "diagnosisKey": "v15.F115.Q1.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q1_rank",
    "R_Q1_band",
    "R_Q1_fuse"
   ]
  },
  {
   "floor": 130,
   "examId": "Q8",
   "diagnosisKey": "v15.F130.Q8.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q8_gap",
    "R_Q8_graze",
    "R_Q8_mirror"
   ]
  },
  {
   "floor": 145,
   "examId": "Q6",
   "diagnosisKey": "v15.F145.Q6.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q6_part",
    "R_Q6_switchplate",
    "R_Q6_agent"
   ]
  },
  {
   "floor": 150,
   "examId": "Q7",
   "diagnosisKey": "v15.F150.Q7.explain",
   "role": "domainBoss",
   "bossId": "lantern_ape",
   "nativeRouteIds": [
    "R_Q7_killcaster",
    "R_Q7_cull",
    "R_Q7_cut"
   ]
  },
  {
   "floor": 165,
   "examId": "Q2",
   "diagnosisKey": "v15.F165.Q2.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q2_flank",
    "R_Q2_cover",
    "R_Q2_windup"
   ]
  },
  {
   "floor": 180,
   "examId": "Q4",
   "diagnosisKey": "v15.F180.Q4.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q4_walk",
    "R_Q4_guard",
    "R_Q4_body"
   ]
  },
  {
   "floor": 195,
   "examId": "Q1",
   "diagnosisKey": "v15.F195.Q1.explain",
   "role": "guest",
   "bossId": "calamity_lotus",
   "nativeRouteIds": [
    "R_Q1_rank",
    "R_Q1_band",
    "R_Q1_fuse"
   ]
  },
  {
   "floor": 200,
   "examId": "Q6",
   "diagnosisKey": "v15.F200.Q6.explain",
   "role": "domainBoss",
   "bossId": "bone_furnace",
   "nativeRouteIds": [
    "R_Q6_part",
    "R_Q6_switchplate",
    "R_Q6_agent"
   ]
  },
  {
   "floor": 215,
   "examId": "Q7",
   "diagnosisKey": "v15.F215.Q7.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q7_killcaster",
    "R_Q7_cull",
    "R_Q7_cut"
   ]
  },
  {
   "floor": 230,
   "examId": "Q5",
   "diagnosisKey": "v15.F230.Q5.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q5_rear",
    "R_Q5_orbit",
    "R_Q5_castoff"
   ]
  },
  {
   "floor": 245,
   "examId": "Q8",
   "diagnosisKey": "v15.F245.Q8.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q8_gap",
    "R_Q8_graze",
    "R_Q8_mirror"
   ]
  },
  {
   "floor": 250,
   "examId": "Q3",
   "diagnosisKey": "v15.F250.Q3.explain",
   "role": "domainBoss",
   "bossId": "iron_general",
   "nativeRouteIds": [
    "R_Q3_pressure",
    "R_Q3_column",
    "R_Q3_hinge"
   ]
  },
  {
   "floor": 265,
   "examId": "Q6",
   "diagnosisKey": "v15.F265.Q6.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q6_part",
    "R_Q6_switchplate",
    "R_Q6_agent"
   ]
  },
  {
   "floor": 280,
   "examId": "Q3",
   "diagnosisKey": "v15.F280.Q3.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q3_pressure",
    "R_Q3_column",
    "R_Q3_hinge"
   ]
  },
  {
   "floor": 295,
   "examId": "Q1",
   "diagnosisKey": "v15.F295.Q1.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q1_rank",
    "R_Q1_band",
    "R_Q1_fuse"
   ]
  },
  {
   "floor": 300,
   "examId": "Q2",
   "diagnosisKey": "v15.F300.Q2.explain",
   "role": "domainBoss",
   "bossId": "mirage_immortal",
   "nativeRouteIds": [
    "R_Q2_flank",
    "R_Q2_cover",
    "R_Q2_windup"
   ]
  },
  {
   "floor": 315,
   "examId": "Q5",
   "diagnosisKey": "v15.F315.Q5.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q5_rear",
    "R_Q5_orbit",
    "R_Q5_castoff"
   ]
  },
  {
   "floor": 330,
   "examId": "Q2",
   "diagnosisKey": "v15.F330.Q2.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q2_flank",
    "R_Q2_cover",
    "R_Q2_windup"
   ]
  },
  {
   "floor": 345,
   "examId": "Q4",
   "diagnosisKey": "v15.F345.Q4.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q4_walk",
    "R_Q4_guard",
    "R_Q4_body"
   ]
  },
  {
   "floor": 350,
   "examId": "Q7",
   "diagnosisKey": "v15.F350.Q7.explain",
   "role": "domainBoss",
   "bossId": "nether_dragon",
   "nativeRouteIds": [
    "R_Q7_killcaster",
    "R_Q7_cull",
    "R_Q7_cut"
   ]
  },
  {
   "floor": 365,
   "examId": "Q3",
   "diagnosisKey": "v15.F365.Q3.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q3_pressure",
    "R_Q3_column",
    "R_Q3_hinge"
   ]
  },
  {
   "floor": 380,
   "examId": "Q1",
   "diagnosisKey": "v15.F380.Q1.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q1_rank",
    "R_Q1_band",
    "R_Q1_fuse"
   ]
  },
  {
   "floor": 395,
   "examId": "Q6",
   "diagnosisKey": "v15.F395.Q6.explain",
   "role": "guest",
   "bossId": "abyss_lord",
   "nativeRouteIds": [
    "R_Q6_part",
    "R_Q6_switchplate",
    "R_Q6_agent"
   ]
  },
  {
   "floor": 400,
   "examId": "Q8",
   "diagnosisKey": "v15.F400.Q8.explain",
   "role": "domainBoss",
   "bossId": "glaze_crow",
   "nativeRouteIds": [
    "R_Q8_gap",
    "R_Q8_graze",
    "R_Q8_mirror"
   ]
  },
  {
   "floor": 415,
   "examId": "Q2",
   "diagnosisKey": "v15.F415.Q2.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q2_flank",
    "R_Q2_cover",
    "R_Q2_windup"
   ]
  },
  {
   "floor": 430,
   "examId": "Q7",
   "diagnosisKey": "v15.F430.Q7.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q7_killcaster",
    "R_Q7_cull",
    "R_Q7_cut"
   ]
  },
  {
   "floor": 445,
   "examId": "Q5",
   "diagnosisKey": "v15.F445.Q5.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q5_rear",
    "R_Q5_orbit",
    "R_Q5_castoff"
   ]
  },
  {
   "floor": 450,
   "examId": "Q4",
   "diagnosisKey": "v15.F450.Q4.explain",
   "role": "domainBoss",
   "bossId": "iron_rhino",
   "nativeRouteIds": [
    "R_Q4_walk",
    "R_Q4_guard",
    "R_Q4_body"
   ]
  },
  {
   "floor": 465,
   "examId": "Q8",
   "diagnosisKey": "v15.F465.Q8.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q8_gap",
    "R_Q8_graze",
    "R_Q8_mirror"
   ]
  },
  {
   "floor": 480,
   "examId": "Q5",
   "diagnosisKey": "v15.F480.Q5.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q5_rear",
    "R_Q5_orbit",
    "R_Q5_castoff"
   ]
  },
  {
   "floor": 495,
   "examId": "Q3",
   "diagnosisKey": "v15.F495.Q3.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q3_pressure",
    "R_Q3_column",
    "R_Q3_hinge"
   ]
  },
  {
   "floor": 500,
   "examId": "Q6",
   "diagnosisKey": "v15.F500.Q6.explain",
   "role": "domainBoss",
   "bossId": "tribulation_corpse",
   "nativeRouteIds": [
    "R_Q6_part",
    "R_Q6_switchplate",
    "R_Q6_agent"
   ]
  },
  {
   "floor": 515,
   "examId": "Q1",
   "diagnosisKey": "v15.F515.Q1.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q1_rank",
    "R_Q1_band",
    "R_Q1_fuse"
   ]
  },
  {
   "floor": 530,
   "examId": "Q6",
   "diagnosisKey": "v15.F530.Q6.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q6_part",
    "R_Q6_switchplate",
    "R_Q6_agent"
   ]
  },
  {
   "floor": 545,
   "examId": "Q8",
   "diagnosisKey": "v15.F545.Q8.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q8_gap",
    "R_Q8_graze",
    "R_Q8_mirror"
   ]
  },
  {
   "floor": 550,
   "examId": "Q3",
   "diagnosisKey": "v15.F550.Q3.explain",
   "role": "domainBoss",
   "bossId": "immovable_king",
   "nativeRouteIds": [
    "R_Q3_pressure",
    "R_Q3_column",
    "R_Q3_hinge"
   ]
  },
  {
   "floor": 565,
   "examId": "Q4",
   "diagnosisKey": "v15.F565.Q4.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q4_walk",
    "R_Q4_guard",
    "R_Q4_body"
   ]
  },
  {
   "floor": 580,
   "examId": "Q2",
   "diagnosisKey": "v15.F580.Q2.explain",
   "role": "wall",
   "bossId": null,
   "nativeRouteIds": [
    "R_Q2_flank",
    "R_Q2_cover",
    "R_Q2_windup"
   ]
  },
  {
   "floor": 595,
   "examId": "Q7",
   "diagnosisKey": "v15.F595.Q7.explain",
   "role": "guest",
   "bossId": "star_devourer",
   "nativeRouteIds": [
    "R_Q7_killcaster",
    "R_Q7_cull",
    "R_Q7_cut"
   ]
  },
  {
   "floor": 600,
   "examId": "Q5",
   "diagnosisKey": "v15.F600.Q5.explain",
   "role": "domainBoss",
   "bossId": "ancient_emperor",
   "nativeRouteIds": [
    "R_Q5_rear",
    "R_Q5_orbit",
    "R_Q5_castoff"
   ]
  }
 ],
 "evidenceProfiles": [
  {
   "examId": "Q1",
   "requiredOpportunities": 1,
   "primaryMetric": "cohortUniqueDefeats",
   "alternatives": [
    {
     "metric": "cohortUniqueDefeats",
     "atLeast": 3
    }
   ],
   "metricDefinition": "同批首个360刻内去重击破最近三名带标活体；不得跨批/按打击数凑数。",
   "coveragePolicy": "allOfferedCyclesClosedAtEncounterEnd"
  },
  {
   "examId": "Q2",
   "requiredOpportunities": 1,
   "primaryMetric": "remoteThreatsStopped",
   "alternatives": [
    {
     "metric": "remoteThreatsStopped",
     "atLeast": 1
    },
    {
     "metric": "destroyedProjectileCount",
     "atLeast": 2
    }
   ],
   "metricDefinition": "取单轮最大封源数、单轮最大不同原生弹真实被拦数，二者是或，不跨轮累积。",
   "coveragePolicy": "allOfferedCyclesClosedAtEncounterEnd"
  },
  {
   "examId": "Q3",
   "requiredOpportunities": 1,
   "primaryMetric": "realOpenings",
   "alternatives": [
    {
     "metric": "realOpenings",
     "atLeast": 1
    }
   ],
   "metricDefinition": "真盾/定归零、锁向实撞柱或真实侧栓开门，按openUID去重。",
   "coveragePolicy": "allOfferedCyclesClosedAtEncounterEnd"
  },
  {
   "examId": "Q4",
   "requiredOpportunities": 2,
   "primaryMetric": "resolvedSurvivedAssaults",
   "alternatives": [
    {
     "metric": "resolvedSurvivedAssaults",
     "atLeast": 1
    }
   ],
   "metricDefinition": "两个不同castUID先真实锁向再结算，按实际锁定目标避让、化解、代承且当刻主角尚活计。",
   "coveragePolicy": "allOfferedCyclesClosedAtEncounterEnd"
  },
  {
   "examId": "Q5",
   "requiredOpportunities": 2,
   "primaryMetric": "distinctExposedPhasesHit",
   "alternatives": [
    {
     "metric": "distinctExposedPhasesHit",
     "atLeast": 2
    }
   ],
   "metricDefinition": "两次不同暴露世代各实际正伤；同相连击不能算第二相。",
   "coveragePolicy": "allOfferedCyclesClosedAtEncounterEnd"
  },
  {
   "examId": "Q6",
   "requiredOpportunities": 1,
   "primaryMetric": "componentOrCastStops",
   "alternatives": [
    {
     "metric": "componentOrCastStops",
     "atLeast": 1
    }
   ],
   "metricDefinition": "真部件被毁／开关关闭或次要读条真取消；不能按特效或对本体的伤害计。",
   "coveragePolicy": "allOfferedCyclesClosedAtEncounterEnd"
  },
  {
   "examId": "Q7",
   "requiredOpportunities": 1,
   "primaryMetric": "deniedSupplyRounds",
   "alternatives": [
    {
     "metric": "deniedSupplyRounds",
     "atLeast": 1
    }
   ],
   "metricDefinition": "真断源或两标记对象均战死；在自起势300刻的供给兑现节点判定，不能把148刻关窗当结算。",
   "coveragePolicy": "allOfferedCyclesClosedAtEncounterEnd"
  },
  {
   "examId": "Q8",
   "requiredOpportunities": 1,
   "primaryMetric": "liveVolleysAnswered",
   "alternatives": [
    {
     "metric": "liveVolleysAnswered",
     "atLeast": 1
    }
   ],
   "metricDefinition": "有实际原生弹，跨危险缺口／拦截／擦弹的不同弹轮；票、镜光不证明返核。",
   "coveragePolicy": "allOfferedCyclesClosedAtEncounterEnd"
  }
 ],
 "contextKeys": [
  "sourceSHA",
  "srcTree",
  "rulesVersion",
  "saveEpoch",
  "encounterMode",
  "attemptID",
  "seed",
  "setupFingerprint",
  "inputTapeHash"
 ],
 "rowKeys": [
  "tick",
  "rootEventID",
  "parentID",
  "origin",
  "sourceUID",
  "targetUID",
  "partUID",
  "phaseID",
  "castUID",
  "family",
  "type",
  "before",
  "after",
  "unit",
  "causeID",
  "accepted",
  "rejection",
  "terminal"
 ],
 "sourceProfiles": [
  {
   "sourceSHA": "4a612569ba40081e0611ea85f02bc8b771068287",
   "srcTree": "d6e74c1f896b2f646e0f45dc638e7f111b0d106f",
   "examFinals": false,
   "status": "readonly export inspected; general M4 impact/ticket/encounter only"
  }
 ],
 "compareAction": "只在同敌同种子试演可重开的情况下，保留配置，仅改变一次走位或出手，再对照双方终局和同种记录；不保证翻胜。",
 "metrics": {
  "producer": "proposed authoritative director, read-only aggregation; never from UI or ticket accepted",
  "family": "exam.audit",
  "sourceUID": "exam/director",
  "typePrefix": "exam.final.",
  "coverage": "opportunities",
  "partSnapshot": "exam.part.deadlineHp",
  "missingIsZero": false,
  "summary": "At terminal tick: one immutable row per metric plus opportunities; accepted derived rows tied to one previously observed native anchor, all cycles eligible and fully evaluated, before=null, after nonnegative safe integer, unit=count. Partial samples do not seal. No root mint, ticket, reward or save.",
  "deadlineHp": "Optional exact live part deadline sample, before=observed max HP, after=current HP; unit=hpOfMax; root/cast/part/target/phase bound to actual native cast + part, before>=after>0. Never infer labels such as right-hand from HP or array position."
 },
 "quotePolicy": {
  "unavailable": [
   "INVALID_FLOOR",
   "UNSUPPORTED_MODE",
   "AUTO_ONLY",
   "GRAND_ONLY"
  ],
  "availableReasons": [
   "NO_MAIN",
   "EXCESS",
   "DOMAIN",
   "RESONANCE",
   "OLD_STAGE",
   "KING_AWE",
   "BARRIER",
   "EVEN",
   "DOMINANCE",
   "CROSS_ONE",
   "CROSS_TWO_PLUS",
   "PREPARED_DOSE",
   "DOMAIN_CHANGE"
  ]
 }
} as const
