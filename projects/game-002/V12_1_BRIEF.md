# V12.1 Brief: 上头多巴胺引擎（三选一肉鸽词条 + 12连击Fever + 结算×2视频 + 今日3任务 + 微信震动 & We分析埋点）

严格保持 **Concept A 2D 手绘沸腾线蜡笔涂鸦风格**、**零外部 CDN/图片**、**第 1 关零弹窗零阻力**、且 **H5 与微信小游戏 (`wechat-minigame/`) 双端同步**，保留全部既有 444 条测试通过。

## 1. 开局「三选一」抽象肉鸽词条 (`src/config.js`, `src/model.js`, H5 & WeChat UI)
1. 在 `src/config.js` 导出 `PERKS`（6 个局内搞怪词条，仅当局限时生效，结算自动重置）：
   - `bigHammer`: `🔨 巨无霸锤头` — `砸击范围 +45%`
   - `redbullHamster`: `🐹 仓鼠喝红牛` — `仓鼠攻速 ×2`（若 0 级本局也赠送 1 只临时打工仓鼠！）
   - `critGoldRain`: `💰 暴击爆金雨` — `暴击金币 +30%`
   - `bossBuster`: `🛡️ 老板克星` — `黑锅直接反杀赚金币`
   - `comboFlow`: `⚡ 闪电连击` — `连击不易断 · 每次 +2`
   - `coinMagnet`: `🧲 磁场吸金` — `本局砸猪金币 +35%`
2. 在 `GameModel` 中新增：
   - `state.activePerks = []`、`state.perkChoices = []`、`state.perkPicked = false`（仅在 `stage >= 2` 生效；第 1 关永远跳过，不影响新手首局及所有第 1 关单测！）。
   - `rollPerks()`: 随机抽取 3 个不重复词条存入 `state.perkChoices`。
   - `pickPerk(id)` / `pickAllPerks()`（后者用于看激励视频「我全都要！」），写入 `state.activePerks` 并标记 `state.perkPicked = true`。
   - 各词条真实生效：`bigHammer` 增大 `hitPoint`/拾取半径与视觉锤头缩放 `1.22×`；`redbullHamster` 让仓鼠至少等效 1 级且攻速翻倍；`critGoldRain` 在暴击碎猪时额外掉 30% 金币；`bossBuster` 让 `hitTrap` 直接按反杀处理；`comboFlow` 连击窗延长至 `3.5s` 且每次命中 `combo += 2`；`coinMagnet` 在 `award` 给猪金币额外 `×1.35`。
3. **双端 UI**：
   - 第 2 关及以后进入新关卡时（点击「下一关 / 再战」进入新局，或开局前），弹出清爽手绘 **「本局开挂 · 三选一」** 卡片（3 个大按钮选 1 个即刻开打 + 底部 **`🎬 视频：我全都要！`** 激励视频按钮）。

## 2. 12 连击触发「暴富 Fever 狂欢时刻」 (`src/model.js`, `src/vfx2d.js`, `src/main.js`, `wechat-minigame/wxApp.js`)
1. 在 `state` 中新增 `fever: 0`、`feverCooldown: 0`。
2. 每次 `combo >= 12` 且 `fever <= 0 && feverCooldown <= 0` 时，自动触发 **`fever = 4.0` 秒** + `feverCooldown = 10.0` 秒，发出事件 `{ kind: 'feverStart', duration: 4 }`！
3. `fever > 0` 期间：
   - 普攻自动穿透铁锅头盔与隐身、伤害 `×2`、砸猪金币 `×1.5`；
   - 音乐自动切为 `rush`；
   - `VFX2D` 渲染手绘 **彩虹金星狂欢边框** + 大字 **`🔥 暴富 FEVER！`**！

## 3. 结算页「本局金币 ×2」激励视频 (`src/model.js`, `index.html`, `src/main.js`, `wechat-minigame/wxApp.js`, `wechat-minigame/wxUI.js`)
1. 在 `state` 中新增 `adDoubled: false`（新局重置）。
2. 新增 `model.doubleRoundEarnings()`: 仅当 `phase === 'settled' && result === true && !adDoubled && earned > 0` 时生效，立刻将 `bonus = Math.floor(earned)` 再次计入 `wallet` 与 `total`，设置 `adDoubled = true`，返回 `bonus`。
3. 双端结算页：通关且未翻倍时，显示醒目可选按钮 **`🎬 本局金币 ×2`**；看完整激励视频后发奖并飞金币！

## 4. 今日 3 条「摸鱼小目标（每日任务）」 (`src/config.js`, `src/model.js`, H5 & WeChat UI)
1. 在 `src/config.js` 导出 `DAILY_QUESTS`：
   - `smash`: `砸碎 15 只猪` (`target: 15, coins: 180`)
   - `care`: `小屋照料 1 次` (`target: 1, stamina: 2`)
   - `grow`: `升级或合成 1 次` (`target: 1, coins: 260`)
2. 在 `GameModel` 中新增向后兼容的 `state.daily = { dayKey: '', progress: { smash: 0, care: 0, grow: 0 }, claimed: [] }`：
   - 跨本地日期 `YYYY-MM-DD` 自动重置；
   - 在 `destroy`（非 baby）、`scoopPoop`/`batheResidents`/`feedResidents`、`upgrade`/`mergePigs` 时自动推进对应任务进度；
   - 新增 `claimDailyQuest(id, now = Date.now())`：达标且未领取时发放金币或体力（可超过上限或上限内补满，安全封顶 `STAMINA_MAX + 2`），返回 `{ ok, id, coins, stamina }`；
   - 新增 getter `dailyAttention`: 有可领任务或可签到时返回 `true`。
3. **不增加主界面按钮拥挤度**：将「今日 3 条摸鱼任务」与「7 日签到」整合在同一个紧凑手绘 **`🎁 福利 / 任务`** 弹窗里（H5 在主界面顶部右上角与小屋/路线旁放一个紧凑 `🎁` 图标按钮，带小红点提示；微信端直接复用现有的 `🎁 签到` 入口打开「签到 + 今日任务」双标签弹窗！）。

## 5. 微信真机短震动 + We分析漏斗埋点 (`wechat-minigame/wxApp.js`)
1. **短震动 (`vibrate(type)`)**：封装安全调用 `this.wx?.vibrateShort?.({ type })`（带 40ms 节流防过热，静音/后台不震）：砸中 `light`，暴击/碎猪/破铁锅/背黑锅/Fever `medium`。
2. **We分析埋点 (`track(name, data)`)**：封装安全调用 `this.wx?.reportEvent?.(name, data)`，在核心漏斗节点上报：`game_start`, `perk_pick`, `stage_clear`, `stage_fail`, `ad_reward`, `home_care`, `daily_claim`。

## 6. 同步与全量验证
- 运行 `node scripts/build-wechat.mjs` 同步全部共享模块到 `wechat-minigame/src/`。
- 新增 `test/v12_1.test.js`，全面覆盖：三选一肉鸽词条抽取/单选/视频全都要/6 个词条真实效果、12 连击 Fever 触发与冷却、结算本局金币 ×2 防重领、每日 3 任务进度推进/跨日重置/领奖、微信震动与 We分析埋点调用、以及旧存档迁移兼容。
- 逐文件 `node --input-type=module --check` + `node --test test/*.test.js` 确保 **100% 通过**！
