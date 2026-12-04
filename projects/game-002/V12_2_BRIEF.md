# V12.2 Brief: 手绘游戏开始主界面 + 10 种小猪剪影图鉴（H5 & 微信双端）

严格保持 **Concept A 2D 手绘沸腾线蜡笔涂鸦风格**、**零外部 CDN/图片**、**手机 `390×844` 清爽零拥挤**，不破坏既有 500 条测试，并在 **H5 与微信小游戏 (`wechat-minigame/`) 双端同步**。

## 1. 手绘游戏开始主界面 (`#title-screen` / WeChat `screen === 'title'`)
1. **H5 启动主界面 (`index.html`, `styles.css`, `src/main.js`)**：
   - 在 `<main>` 内新增全屏手绘纸质开始界面 `#title-screen`（初始显示；点击主按钮后收起并解锁音效与小猪主题曲，进入主舞台；若老存档刚结算则主按钮显示 `▶ 继续第 X 关`）。
   - **视觉构图**（手机一屏居中，留白舒适）：
     - 顶部轻量徽标：当前打工人头衔（如 `🌱 吃土实习生 · 第 1 关`）+ 小型 `8+` 适龄角标；
     - 醒目手绘主标题：**`月底救急`** + 副大字 **`狂砸小猪罐`**；
     - 中央手绘动态封面画布 `#title-art`（`300×190`）：用 `doodle` 现场绘制 **粉红斜眼小猪 + 皇冠肥金猪 + 抱瓜子的大福布丁仓鼠** 同框轻柔呼吸弹跳 + 漂浮小金星与小金币（遵循 `prefers-reduced-motion`）；
     - 醒目大号牛皮纸金按钮 `#title-play`（`min-height: 54px`, `20px` 粗体）：新玩家显示 **`🔨 开始砸猪`**，老存档显示 **`▶ 继续第 X 关`**；
     - 下方清爽 3 按钮快捷栏（等宽 3 列、`>= 44px` 高）：**`🏠 涂鸦小屋`** · **`📖 小猪图鉴`** · **`🎁 福利任务`**。
   - **测试兼容**：为了不破坏既有直接测主舞台交互的 H5 测试（如 `test/main.test.js` 等），当 `title-screen` 存在时，如果点击主舞台外按钮或测试直接调用模型/按钮，仍保持正常；仅通过显式点击 `#title-play`（或快捷入口）隐藏 `#title-screen`。
2. **微信小游戏开始界面 (`wechat-minigame/wxApp.js`, `wechat-minigame/wxUI.js`)**：
   - 1.5 秒合规启动屏（健康游戏忠告 + 8+）结束后，进入原生 Canvas **`screen === 'title'`** 开始主界面（同样展示手绘标题、粉猪/金猪/仓鼠封面、`🔨 开始砸猪` / `▶ 继续第 X 关` 大按钮、以及 `🏠 小屋 / 📖 图鉴 / 🎁 福利` 三个快捷按钮），点击 `开始砸猪` 进入主舞台（并注意兼容既有 `test/wechat.test.js` 对 `skipSplash()` 后状态的断言——仔细检查 `test/wechat.test.js`，如有断言 `screen === 'play'` 的测试用例则同步调整或提供清晰过渡）。

## 2. 10 种小猪手绘剪影图鉴 (`src/albumView.js`, `src/doodleStage.js`, `index.html`, `wechat-minigame/wxUI.js`)
1. **剪影与点亮绘制函数 (`drawPigCodexCard` / `drawPigPreview` in `src/doodleStage.js`)**：
   - 导出纯 Canvas 函数 `drawPigPreview(c, type, unlocked, x, y, scale = 1)`（支持无 DOM 微信环境！）：
     - **`unlocked === true`（已遇到）**：以饱满彩色手绘涂鸦完整绘制该种小猪（10 种全覆盖：`pink`, `crystal`, `disguise`, `runner`, `gold`, `bomb`, `freezer`, `magnet`, `ghost`, `boss`），清晰展示各自特征（冰块帽、财神帽、白床单、BOSS 大皇冠等）！
     - **`unlocked === false`（未遇到）**：绘制清晰的**神秘炭灰剪影**！先在离屏小画布（兼容 `wx.createCanvas` 与 `document.createElement('canvas')`）按同一轮廓绘制该种小猪，再用 `globalCompositeOperation = 'source-in'` 填充柔和炭灰 `#877d70` 剪影，盖回主画布并叠加一个手绘白色 **`?`** 问号——让玩家一眼看清剪影轮廓，充满收集好奇心！
2. **H5 图鉴弹窗 (`#album-modal` + `src/albumView.js`)**：
   - 入口：1) 开始界面的 **`📖 小猪图鉴`**；2) 结算页的 **`📖 图鉴 X/10`** 变为可点击按钮（点开图鉴，关掉回到结算页！）；
   - 顶部显示进度 `已点亮 X / 10 · 砸猪金币 +Y%`；
   - 2 列 × 5 行手绘卡片网格展示全部 10 种猪：
     - **已点亮**：彩色手绘猪 + 名字（如 `冰镇摸鱼猪`）+ 4–8 字特色短签（如 `砸碎 +2.5秒`）；
     - **未点亮**：灰色剪影 + **`???`** + 出没提示（第 1 关起基础猪显示 `关卡中偶遇`，特种猪显示 `第 5 关出没` / `第 8 关出没` / `第 11 关出没` / `第 15 关出没`）。
3. **微信小游戏图鉴弹窗 (`modal === 'album'` in `wechat-minigame/wxApp.js` & `wxUI.js`)**：
   - 支持从开始界面、结算页点击 **`📖 图鉴`** 打开原生 Canvas 10 猪剪影图鉴弹窗（支持上下滑动或 2 页 5+5 紧凑翻页浏览全部 10 种猪的彩色图与灰剪影，带关闭按钮）。

## 3. 同步与全量测试
- 运行 `node scripts/build-wechat.mjs` 同步全部共享模块到 `wechat-minigame/src/`。
- 新增 `test/v12_2.test.js`，覆盖：
  1. 10 种猪全部支持 `drawPigPreview(c, type, true)` 彩色绘制与 `drawPigPreview(c, type, false)` 灰色剪影绘制（验证 `source-in` / 剪影色 `#877d70`、`?` 标记、Canvas 栈平衡、无 DOM 可运行）；
  2. H5 开始界面显示/隐藏、老存档文案切换（`开始砸猪` vs `继续第 X 关`）、快捷打开小屋/图鉴/福利；
  3. H5 & 微信端图鉴弹窗展示全部 10 种猪，未遇到为 `???` + 剪影，遇到后（加入 `state.album`）立即点亮彩色与真名；
  4. 同步更新受影响测试，确保逐文件 `node --input-type=module --check` 及 `node --test test/*.test.js` **100% 通过**！
