# V9.1 Brief: 涂鸦小屋养猪互动（洗澡 + 铲屎 + 喂食）

## 目标
在 `🏠 我的涂鸦小屋` 中为住户小猪与仓鼠新增完整、治愈、零杂乱的 **电子宠物照料互动**，严格延续 **Concept A 2D 手绘沸腾线蜡笔涂鸦风格**（暖米白纸底 `#f6eedb`、炭黑抖动线 `#2b2420`、零外部资源、房间墙面/地板/家具保持 `doodle.frame(0)` 稳重不抖），适配 `390×844` 竖屏手机单手操作。

## 1. 数据模型与持久化 (`src/model.js`)
1. 在 `blank(now).home` 中新增 `care` 对象：
   ```js
   care: {
     clean: 78,        // 0..100，初始略低于100方便玩家立刻体验洗澡
     hunger: 72,       // 0..100，初始微饿方便玩家立刻体验喂食
     poops: [{ id: 1, x: 148, y: 356 }], // 初始地板上有1坨手绘便便，一进小屋就能铲！
     nextPoopId: 2,
     lastCareAt: now,
     poopClock: 0,     // 累计秒数，每 55 秒产 1 坨（最多 3 坨）
     fedCount: 0,
     bathCount: 0,
     scoopCount: 0
   }
   ```
2. **开心状态与房租加成**：
   - 新增 getter `isHomeHappy`: `clean >= 60 && hunger >= 60 && poops.length === 0`。
   - 新增 getter `homeCareMultiplier`: `this.isHomeHappy ? 1.3 : 1`。
   - `homeRatePerMinute` 乘以 `this.homeCareMultiplier`（注意：初始因为有 1 坨便便，所以 `homeCareMultiplier` 初始为 `1`，不会破坏任何既有单测对默认产速的断言；铲完便便后立即激活 `×1.3` 开心加倍！）。
   - `homeAttention`：除了原有条件，当 `poops.length > 0 || clean < 50 || hunger < 50` 时也返回 `true`。
3. **实时衰减与产便 (`accrueHome(now)` 与 `settle()`)**：
   - 在 `accrueHome(now)` 中，基于 `(now - h.care.lastCareAt) / 1000`（上限 `7200` 秒）：
     - `clean` 按每分钟 `-0.6 - poops.length * 0.4` 缓慢下降（clamp `0..100`）。
     - `hunger` 按每分钟 `-0.8` 缓慢下降（clamp `0..100`）。
     - `poopClock += Math.min(elapsed, 180)`，每满 `55` 秒在地板安全区域（`x: 92..282`, `y: 296..396`，与已有便便间距 `>= 36`）生成 1 坨新便便，最多 `3` 坨。
     - 更新 `h.care.lastCareAt = now`。
   - 在 `settle()` 中：每结束一局账单，给小屋增加少量生活痕迹：`clean = clamp(clean - 6, 0, 100)`、`hunger = clamp(hunger - 8, 0, 100)`，如果 `poops.length < 3` 则追加 1 坨便便（方便玩家打完一局回屋顺手照料）。
4. **3 个照料方法**：
   - `scoopPoop(id = null, now = Date.now())`:
     - 先 `accrueHome(now)`。若无便便返回 `{ ok: false, reward: 0, remaining: 0, clean: care.clean, happy: this.isHomeHappy }`。
     - 找到指定 `id`（或 `poops[0]`）并移除；`care.clean = clamp(care.clean + 10, 0, 100)`；`care.scoopCount++`；奖励 `¥15`（直接加到 `wallet` 和 `total`）。
     - 返回 `{ ok: true, id: removed.id, x: removed.x, y: removed.y, reward: 15, remaining: care.poops.length, clean: care.clean, happy: this.isHomeHappy }`。
   - `batheResidents(amount = 34, now = Date.now())`:
     - 先 `accrueHome(now)`。记录 `before = care.clean`；`care.clean = clamp(care.clean + amount, 0, 100)`；`care.bathCount++`。
     - 若 `before < 95 && care.clean >= 100`，奖励 `¥10` 亮晶晶小费（加到 `wallet` 和 `total`），否则 `reward = 0`（防止满值无限刷钱）。
     - 返回 `{ ok: true, before, clean: care.clean, sparkling: care.clean >= 100, reward, happy: this.isHomeHappy }`。
   - `feedResidents(snackId = 'apple', now = Date.now())`:
     - 先 `accrueHome(now)`。记录 `before = care.hunger`；`care.hunger = clamp(care.hunger + 28, 0, 100)`；`care.fedCount++`。
     - 若 `before < 95`，奖励 `¥8` 开心回礼（加到 `wallet` 和 `total`），否则 `reward = 0`（满腹也能喂着玩，不刷钱）。
     - 返回 `{ ok: true, snackId, before, hunger: care.hunger, full: care.hunger >= 100, reward, happy: this.isHomeHappy }`。
5. **向后兼容反序列化 (`sanitizeHome(raw, now)`)**：
   - 兼容所有旧版存档（无 `care` 字段时使用默认 `care`），对 `clean`/`hunger`/`poops`/`nextPoopId`/`lastCareAt`/`poopClock`/`fedCount`/`bathCount`/`scoopCount` 做严格边界校验与防 NaN 清洗。

## 2. 手绘涂鸦美术 (`src/homeArt.js`)
新增导出函数（全部 100% 使用 `doodle` 蜡笔/炭黑线绘制，零外部图片）：
- `drawPoop(c, x, y, t, seed)`: 3 层圆润手绘便便卷（`#9c704c` 暖棕蜡笔填充 + `#2b2420` 炭黑描边 + 小高光点 + 顶部两条轻飘飘的淡色臭气波浪线）。
- `drawSnack(c, kind, x, y, progress, seed)`: 支持 3 种轮换手绘零食：
  - `'apple'`: 红苹果 + 绿叶小梗
  - `'melon'`: 西瓜三角块 + 绿皮 + 黑籽
  - `'tea'`: 迷你手绘珍珠奶茶杯 + 吸管 + 珍珠点
  随着 `progress` (`0..1`) 逐渐被啃小。
- `drawDirtMarks(c, x, y, seed)`: 清洁度 `< 55` 时画在猪仔身上的 2-3 道灰褐色蜡笔小泥点。
- `drawBathBubble(c, x, y, r, alpha)`: 半透明白/天蓝肥皂泡泡 + 炭黑柔边 + 高光弧。
- `drawBroomSweep(c, x, y, progress)`: 铲屎瞬间的小扫帚/小铲子扫动弧线与金色小星星。

## 3. 小屋互动 UI 与动画 (`index.html`, `styles.css`, `src/homeView.js`)
1. **零遮挡手机端布局 (`index.html` & `styles.css`)**：
   - 在 `.home-stage` 内：
     - 左上角紧凑手绘状态胶囊 `#home-care-bars`（`12px` 清晰字号，不挡窗户和家具）：显示 `🫧 78%`（清洁）、`🍎 72%`（饱腹），开心状态时显示暖金色徽标 `✨ ×1.3`。
     - 右侧竖排浮动照料工具栏 `.home-care-dock`（3 个手绘圆形牛皮纸按钮，触控尺寸 `>= 46×46px`，`12px` 标签）：
       - `#care-bath`：`🫧` + `洗澡`（点击切换「搓泡泡模式」，激活态带薄荷青边框与轻弹高亮）
       - `#care-scoop`：`🧹` + `铲屎`（带红色圆点角标 `#care-poop-badge` 显示当前便便数，无便便时隐藏角标）
       - `#care-feed`：`🍎` + `喂食`（点击在房间地板投喂一份手绘零食，轮换 `apple` / `melon` / `tea`）
2. **丝滑互动逻辑 (`src/homeView.js`)**：
   - **直接点便便 / 点 `🧹 铲屎`**：
     - 在 `tapRoom(e)` 中优先检测是否点中地板上的便便（命中半径 `28px`）——即使没开工具也能随手一戳就铲掉！
     - 点击 `#care-scoop` 按钮则立刻铲掉地板上最早的 1 坨便便；若地板已干净，气泡温柔提示 `"地板亮晶晶的，一颗便便也没有啦！"`。
     - 铲屎后播放 `this.audio.play('scoop')`，生成 `broomSweep` 扫除动画 + 金色星星 + `+¥15` 浮字，调用 `this.onCoins?.(res.reward, ...)` 同步钱包与金币表现，刷新 UI。
   - **互动搓泡泡洗澡 (`🫧 洗澡`)**：
     - 点击 `#care-bath` 切换 `this.bathMode`（进入时收起抽屉，气泡提示 `"点一点或搓一搓小猪，洗出绵密泡泡！"`）。
     - 在 `bathMode` 下，支持在 `#home-room` 上 **点击或按住滑动（`pointerdown` + `pointermove`）** 擦洗小猪/仓鼠（节流每 `180ms` 触发一次有效搓洗）：
       - 沿手指/小猪周围持续冒出 5-8 个漂浮的手绘肥皂泡泡（`this.bubbles`）；
       - 小猪开心蹦跳（`state='play'`, `heart=2.0`）并播放 `this.audio.play('bubble')`；
       - 调用 `this.model.batheResidents(24)`，当 `clean` 达到 `100` 时在猪仔周围绽放星星并气泡提示 `"洗得香喷喷亮晶晶！✨"`（若有 `+¥10` 小费则同步显示并飞金币），随后自动优雅退出 `bathMode` 或保持可继续戳泡泡。
   - **投喂零食跑过来吃 (`🍎 喂食`)**：
     - 点击 `#care-feed` 在房间空地（如 `x: 165..225, y: 325..365`）投放 1 份手绘零食（`this.activeSnack`），播放 `this.audio.play('eat')`；
     - 房间里所有小猪/仓鼠立刻切换奔向零食位置，边嚼边轻微上下弹跳 + 冒出小碎屑和爱心 `♥`，零食在 ~2.4 秒内被吃光；
     - 调用 `this.model.feedResidents(kind)`，气泡提示如 `"咔嚓咔嚓！红苹果真甜！"` / `"吨吨吨！珍珠奶茶续命成功！"`（若已满腹则提示 `"小肚子圆滚滚啦，不过还是好开心！"`），若有 `+¥8` 回礼则同步钱包。
   - **小猪脏兮兮表现**：当 `model.state.home.care.clean < 55` 时，给小猪绘制 `drawDirtMarks`，洗澡后泥点消失。
   - **浮字反馈**：在房间 Canvas 内支持短暂漂浮手绘文字（如 `+¥15 铲屎奖励`、`亮晶晶 ✨`、`咔嚓!`），柔和上升后淡出。

## 4. 新增 3 组 ASMR 音效 (`src/audio.js`)
- 在 `SFX_KINDS` 中追加 `'bubble'`, `'scoop'`, `'eat'`：
  - `'bubble'`: 轻盈上滑水泡啵啵音（正弦波 `420Hz -> 820Hz` 快速滑音 + 轻微气音）。
  - `'scoop'`: 清脆扫把短促过滤噪声 + 两声明亮木琴小叮当。
  - `'eat'`: 可爱双连咔嚓咀嚼音（两次短带通噪声脉冲 + 柔和木质弹跳）。

## 5. 单元测试与验证
- 新增或扩展 `test/`（如 `test/care.test.js`），覆盖：
  1. 默认 `care` 状态、初始便便、`homeCareMultiplier`（有便便为 `1`，铲完且干净饱腹为 `1.3`）
  2. `scoopPoop` 移除便便、加清洁度、加 `¥15` 奖励、空地板安全处理
  3. `batheResidents` 恢复清洁度、满值不无限刷钱、`¥10` 亮晶晶小费
  4. `feedResidents` 恢复饱腹度、满腹不无限刷钱、`¥8` 回礼
  5. `accrueHome` 衰减与便便生成上限（`<= 3`）、`settle()` 生活痕迹、存档序列化/旧存档向后兼容
  6. `audio.js` 支持 `'bubble'`, `'scoop'`, `'eat'` 零报错
- 运行全量语法检查（逐文件 `node --input-type=module --check`）和 `node --test test/*.test.js`，确保 100% 通过且不破坏任何已有 216 条测试（特别是 `test/launch.test.js`）。
