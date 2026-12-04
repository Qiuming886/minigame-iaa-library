# V11.0 Brief: 微信小游戏原生 Canvas 可提审工程 + 7日签到 + 首局手绘引导

## 目标
在不破坏现有 H5 预览与全部 305 条测试的前提下，为 `#002《月底救急：狂砸小猪罐》` 构建一个 **100% 零 HTML DOM、可直接导入微信开发者工具并真机运行的原生 Canvas 微信小游戏工程 `wechat-minigame/`**，同时补齐上线留存刚需：**7 日签到** 与 **首局 3 秒手绘小手引导**。

## 1. 共享核心层零 DOM 兼容 + 7 日签到 (`src/`)
1. **核心渲染模块兼容微信无 DOM 环境**（保持 H5 行为 100% 不变）：
   - `src/doodleStage.js`:
     - `paperGrain` 创建离屏画布时优先 `typeof globalThis.wx?.createCanvas === 'function' ? globalThis.wx.createCanvas() : document.createElement('canvas')`；
     - `DoodleStage` 构造与 `resize(width, height, dpr)`：对 `matchMedia`、`window.addEventListener`、`canvas.getBoundingClientRect` 做安全判定，在微信环境支持直接传入 `{ width, height, dpr }`。
   - `src/vfx2d.js`:
     - `VFX2D` 构造与 `resize(width, height, dpr)`：对 `window` 和 `getBoundingClientRect` 做安全回退，兼容微信主画布。
   - `src/audio.js`:
     - `build()` 在支持 `host?.AudioContext || host?.webkitAudioContext` 之外，支持 `host?.createWebAudioContext?.()`（微信小游戏原生 WebAudio 接口 `wx.createWebAudioContext()`），并在微信环境下通过 `wx.onHide / wx.onShow` 自动暂停/恢复音频。
   - `src/roadmapView.js`:
     - 确保 `drawRoadmapMap` 纯依赖 Canvas 2D Context，不访问任何 DOM。
2. **新增 7 日签到系统 (`src/config.js`, `src/model.js`)**：
   - 在 `src/config.js` 导出 `CHECKIN_REWARDS`（7 天梯度奖励，拉高次日与七日留存）：
     - Day 1: `¥188 摸鱼启动金` (`coins: 188`)
     - Day 2: `Lv.2 摸鱼小猪仔` (`pigLevel: 2`，直接送进空草垫，满窝折现 `¥288`)
     - Day 3: `¥488 奶茶补贴` (`coins: 488`)
     - Day 4: `体力补满 + 开局暴走` (`staminaFull: true`)
     - Day 5: `¥1,200 暴富红包` (`coins: 1200`)
     - Day 6: `Lv.3 招财胖金猪` (`pigLevel: 3`，满窝折现 `¥888`)
     - Day 7: `¥3,888 逆袭大奖 + 暴走` (`coins: 3888, staminaFull: true`)
   - 在 `GameModel` 中新增向后兼容的 `state.checkin = { days: 0, lastDayKey: '' }`（支持所有旧存档平滑迁移），提供：
     - `canCheckIn(now = Date.now())`：按本地日期 `YYYY-MM-DD` 判断今日是否可签（`days < 7` 且 `lastDayKey !== todayKey`）。
     - `claimCheckIn(multiplier = 1, now = Date.now())`：领取当日奖励（支持 `multiplier = 2` 激励视频双倍金币！），返回 `{ ok, day, reward, coinsGranted, pigGranted }`。

## 2. 微信小游戏原生 Canvas 工程 (`wechat-minigame/`)
在 `projects/game-002/wechat-minigame/` 内构建完整、清晰、可直接拖入微信开发者工具运行的原生小游戏工程：
1. **配置文件**：
   - `wechat-minigame/game.json`：`deviceOrientation: "portrait"`, `showStatusBar: false`, `networkTimeout: { request: 10000 }`。
   - `wechat-minigame/project.config.json`：`compileType: "game"`, `appid: "touristappid"`（注释/文档说明替换为真实 AppID）, `setting: { es6: true, minified: true, urlCheck: true }`, `projectname: "piggy-smash-002"`。
2. **同步脚本 (`scripts/build-wechat.mjs`)**：
   - 一键将 `src/config.js`, `src/model.js`, `src/progression.js`, `src/panorama.js`, `src/doodleStage.js`, `src/homeArt.js`, `src/vfx2d.js`, `src/iaa.js`, `src/audio.js`, `src/roadmapView.js` 同步到 `wechat-minigame/src/`（保持单源维护，不手工拷贝失步），并在同步后校验零外部 URL 与零 `document.` 强依赖。
3. **微信原生入口与核心模块**：
   - `wechat-minigame/game.js`：入口文件，初始化 `wx.createCanvas()`、`wx.getWindowInfo()` / `wx.getSystemInfoSync()`、`wx.getMenuButtonBoundingClientRect()`（自动计算顶部安全区，绝不遮挡微信右上角胶囊按钮！）、`wx.showShareMenu()`、`wx.onShareAppMessage()`、`wx.onShow / wx.onHide`、`wx.onTouchStart / Move / End / Cancel`，并启动 `WxGameApp`。
   - `wechat-minigame/wxStorage.js`：封装 `wx.getStorageSync / setStorageSync` 安全读写存档。
   - `wechat-minigame/wxApp.js`（核心状态机 + 触摸分发 + 渲染主循环）：
     - **合规启动屏（1.5 秒，可点击跳过）**：暖米白手绘标题《月底救急：狂砸小猪罐》、**「8+ 适龄提示」徽标**、**「抵制不良游戏，拒绝盗版游戏…」健康游戏忠告**。
     - **主玩法画面**：
       - 顶部安全 HUD（在微信胶囊下方）：钱包、账单名与进度条、倒计时、体力 `⚡ 5/5`、快捷按钮（`🏠 小屋`、`🗺️ 路线`、`🎁 签到`、`🔊 静音`）。
       - 中部全宽手绘场景（复用 `DoodleStage` + `VFX2D`，支持拍草、拖动全景、45ms 闪电砸猪、全屏飞金币）。
       - **首局 3 秒手绘小手引导**：第 1 关尚未拍出第一只猪前，在最近的晃动草丛上方绘制轻盈弹跳的手绘小手指 + 短气泡「点这里拍出小猪！」，一拍即消失。
       - 底部 3 个手绘技能按钮：`猫爪暴走`、`震草惊猪`、`全屏狂爆`。
       - **局中事件（纯 Canvas）**：手绘刮刮乐（手指滑动刮开涂层领奖）与 5 秒天降钞票雨（点击接钞票避炸弹）。
     - **极简结算账单弹窗（纯 Canvas）**：印章 + 标题 + 路线胶囊 + `下一关 / 再战` + `🏠 涂鸦小屋` + `🎬 视频 +8秒` + 2×3 紧凑技能升级按钮。
     - **🏠 我的涂鸦小屋（纯 Canvas）**：完整复用 `drawRoomShell`、`drawHamster`（大福布丁仓鼠）、`drawMergePig`、泥点臭气小苍蝇、`drawPoop`、`drawSnack`、`drawBathBubble`、`drawBroomSweep`，支持点便便/点按钮铲屎、搓泡泡洗澡、投喂零食、收房租/视频×2、以及展开底部抽屉进行 **8 格合成猪窝** 与 **6 套 36 件抽象家具** 购买/换装/卸下！
     - **🗺️ 12 关手绘冒险路线图（纯 Canvas）**：直接调用 `drawRoadmapMap` 在微信画布上渲染完整 4 层彩色底图 + 进度条 + 关闭按钮。
     - **⚡ 体力补给站 & 🎁 7 日签到弹窗（纯 Canvas）**：接入 `wx.createRewardedVideoAd`（通过 `IAAAdapter`）与 `wx.shareAppMessage` 转发分享。
4. **上线操作指南 (`wechat-minigame/README_微信上线指南.md`)**：
   - 简明写出：1) 用微信开发者工具打开 `wechat-minigame/` 目录；2) 替换 `project.config.json` 的 `appid`；3) 在 `src/config.js` 填入 `AD_UNIT_ID` 后运行 `node scripts/build-wechat.mjs`；4) 真机预览、性能体检、上传提审与软著/备案清单。

## 3. 测试与验证
- 新增 **`test/wechat.test.js`**：
  - 在 **`globalThis.document === undefined` 且 `globalThis.window === undefined`** 的纯无 DOM 环境中，构建完整 `wx` Mock（`createCanvas`、`getWindowInfo`、`getMenuButtonBoundingClientRect`、`onTouchStart/Move/End`、`getStorageSync/setStorageSync`、`createRewardedVideoAd`、`createWebAudioContext`、`onShow/onHide`、`showShareMenu/onShareAppMessage`）。
  - 验证：同步脚本执行成功；启动屏合规忠告与 8+ 提示；胶囊安全区避让；首局手绘引导出现与拍草后消失；砸猪结算与技能升级；7 日签到领取与防重复领；打开涂鸦小屋铲屎/洗澡/喂食/合成/装修；打开手绘路线图；激励视频回体力；切后台暂停音频并持久化存档、重启后完整恢复！
- 运行 `node scripts/build-wechat.mjs`、逐文件 `node --input-type=module --check`（覆盖 `src/`、`scripts/` 与 `wechat-minigame/` 所有 JS）、以及 `node --test test/*.test.js`，确保 **100% 通过**（原 305 条 + 新增微信/签到测试全部 0 fail）。
