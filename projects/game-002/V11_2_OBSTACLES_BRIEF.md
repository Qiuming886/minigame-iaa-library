# V11.2 Brief: 局内有梗阻碍机制（「别砸！老板黑锅」陷阱 + 「铁锅头盔猪」破防）

## 目标
解决“打猪过关没啥阻碍、闭眼瞎点就行”的问题，在严格保留 **Concept A 2D 手绘涂鸦风格**、**第 1 关新手友好（零阻碍）**、且 **H5 与微信小游戏双端同步** 的前提下，加入两类高辨识度、有梗又好玩的局内阻碍，让玩家既需要“看准再砸”，又能靠升级武器和开暴走爽快破局！

## 1. 阻碍机制设计 (`src/model.js`)
1. **阻碍一：第 2 关起出现「老板黑锅 / 扣薪雷」陷阱 (`state.traps`)**
   - 在 `blank()` 中新增 `traps: []`、`trapClock: 0`（兼容所有旧存档迁移，不破坏既有单测）。
   - **触发节奏**：仅在 `s.phase === 'playing' && s.stage >= 2 && !s.events.active` 时生效：
     - 每隔 `4.2–5.5` 秒生成一个陷阱（第 2–4 关同屏最多 `1` 个；第 5 关起最多 `2` 个），存在 `3.8` 秒后自动消散。
     - 生成位置在场地上避开遮挡物与已有陷阱的安全空地，结构：`{ id, x, z, age: 0, life: 3.8, kind: 'pan' }`。
   - **交互与反制**：
     - 新增 `hitTrap(id, now = performanceNow())`（并在 `hitPoint` 中当未点中遮挡物且点中陷阱时触发，或由 `scene.pick` 直接返回 `{ kind: 'trap', id }`）：
       - **普通状态误砸**：移除陷阱，**扣除 `2` 秒剩余时间**（`s.time = Math.max(0, s.time - 2)`），连击清零（`s.combo = 0`），返回 `[{ kind: 'trapHit', trap, penaltySeconds: 2 }]`（如果时间归零则紧接着结算）。
       - **暴走状态（`s.fury > 0`）反杀**：猫爪暴走期间无敌！砸中黑锅直接**反杀老板**，不扣时间、不断连击，反而奖励 `Math.ceil(35 * this.stageCoinScale)` 金币，返回 `[{ kind: 'trapDeflect', trap, amount }]`！
     - `useSkill('blast')` 全屏狂爆会直接震飞场上所有黑锅（无惩罚）。
     - 仓鼠自动敲罐绝不会误敲黑锅。
2. **阻碍二：第 3 关起出现「铁锅头盔猪」(`pig.shield`)**
   - 在 `spawn()` 中：当 `s.stage >= 3 && ['pink', 'disguise', 'gold'].includes(type)` 且 `this.rng() < Math.min(.32, .18 + (s.stage - 3) * .02)` 时，赋予 `pig.shield = 1`（第 1–2 关永远 `shield = 0`，不破坏既有单测！）。
   - 在 `hit()` 中：若 `pig.shield > 0`：
     - 若为 **猫爪暴走（`s.fury > 0`）或暴击（`crit`）或 `forceKill`**：直接一击击碎头盔并穿透伤害（返回 `shieldBreak` + 正常命中事件），让升级暴击与开大超爽！
     - 若为 **普通攻击**：仅消耗 `pig.shield = 0`（铁锅飞走，本次不扣血、不断连击、给猪施加 `fear = 1.6`），返回 `[{ kind: 'shieldBreak', pig: { ...pig }, hamster: !!options.hamster }]`！

## 2. 手绘涂鸦视觉与音效 (`src/doodleStage.js`, `src/vfx2d.js`, `src/audio.js`)
1. **「老板黑锅」手绘造型 (`src/doodleStage.js`)**：
   - 极具辨识度，绝不会和粉红/金色小猪混淆：炭黑手绘平底铁锅 + 锅柄 + 锅面红白警示大叉/写着 `黑锅` + 顶部跳动的醒目红色感叹号 **`! 别砸`** + 淡淡冒烟虚线，底部红虚线危险圈。
   - `scene.pick(clientX, clientY, radius)` 支持拾取 `{ kind: 'trap', id }`（优先级放在跑动小猪之后，防止误判覆盖紧贴的小猪）。
   - `DoodleStage.popHelmet(pig)`：破防瞬间生成一个翻滚飞出的手绘小铁锅碎片特效！
2. **「铁锅头盔」手绘造型 (`src/doodleStage.js`)**：
   - 当 `pig.shield > 0` 且非隐藏状态时，在小猪头顶绘制一顶俏皮的**灰银色手绘倒扣小铁锅/安全帽**（带高光条与小锅耳）。
3. **新增金属破防与踩雷音效 (`src/audio.js`)**：
   - 在 `SFX_KINDS` 中新增 `'clang'`（清脆俏皮的铁锅「铛！」金属共振音）和 `'trap'`（搞笑低沉滑音「嗡咚~」踩雷提示音）。
4. **打击与反馈特效 (`src/vfx2d.js`, `src/main.js`, `wechat-minigame/wxApp.js`)**：
   - 破防（`shieldBreak`）：播放 `'clang'`、小铁锅飞出、弹字 `'铛! 破防!'`（银蓝色）。
   - 踩黑锅（`trapHit`）：播放 `'trap'`、轻震屏、红圈爆裂 + 弹字 `'背黑锅! -2秒'`（大红）。
   - 暴走反杀（`trapDeflect`）：播放 `'crit'` + `'coin'`、金星爆裂 + 弹字 `'反杀老板!'`。

## 3. H5 与微信小游戏双端同步 + 单元测试
- 同步接入 `src/main.js` 和 `wechat-minigame/wxApp.js`（确保微信端也能点击/反杀黑锅与破防铁锅猪）。
- 运行 `node scripts/build-wechat.mjs` 同步共享核心模块到 `wechat-minigame/src/`。
- 新增 `test/obstacles.test.js`，覆盖：
  1. 第 1 关零黑锅、零铁锅头盔（新手友好）；
  2. 第 2 关生成黑锅、数量上限、3.8 秒自动消散、误砸扣 2 秒清连击、暴走反杀加金币、全屏狂爆清黑锅、仓鼠不误踩；
  3. 第 3 关生成铁锅头盔猪、普攻先破防不扣血、暴击/暴走一击穿透；
  4. `DoodleStage` 渲染黑锅与铁锅头盔无 NaN / Canvas 栈平衡，`'clang'` & `'trap'` 音效正常。
- 逐文件运行 `node --input-type=module --check` 及 `node --test test/*.test.js`，确保 100% 通过！
