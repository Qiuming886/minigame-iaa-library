# #002 V9.0 上线清单

校验日期：2026-12-01。当前交付为方案 A 2D 手绘沸腾线 **Web 候选包**。代码验收完成不代表已接通真实广告、完成手机试听或通过平台审核。

## 广告位与发布开关

- [ ] 在目标平台后台开通流量主，创建「激励视频」广告位，把真实 ID 写入 `src/config.js` 的 `AD_UNIT_ID`。微信和抖音分别构建，分别填写各自 ID，不能混用。
- [x] 发布默认 `ENABLE_AD_PREVIEW = false`。无真实广告能力时不模拟发奖；本地演示才临时设为 `true`，提审前恢复 `false`。
- [x] `src/iaa.js` 支持 `wx.createRewardedVideoAd` / `tt.createRewardedVideoAd`，只在 `onClose({ isEnded: true })` 时返回奖励成功；中途关闭、空回调、无广告位和错误不发额外广告奖励。展示失败会尝试 `load → show`，结束移除监听，禁止同时请求。
- [ ] 用真实测试广告验证完整播放、取消、无填充、加载错误、后台返回和重复点击。失败后应可继续游戏、等待免费体力恢复或普通领取储蓄罐；不能卡死、扣掉已获奖励或把普通结果藏在广告后。

## 静态包体（实测字节）

发布包：`review/v9.0/game-002-v9-web.zip`，仅包含下面 15 个运行文件。完整逐文件字节数与 SHA-256 见 `review/v9.0/static-check.json`。

| 文件 | 数量 | 未压缩字节 |
| --- | ---: | ---: |
| `index.html` | 1 | 10,738 |
| `styles.css` | 1 | 35,258 |
| `src/*.js` | 13 | 190,430 |
| 合计 | 15 | **236,426（230.9 KiB）** |
| ZIP 压缩包 | 1 | **79,179（77.3 KiB）** |

- [x] 零外部 CDN、零第三方运行依赖、零字体下载、零 MP3/图片/视频下载。所有声音由 Web Audio 合成；CSS 内联 SVG 的 XML 命名空间不会发网络请求。
- [x] 历史 `assets/` 约 6.75 MiB（7,074,710 字节）完全不被生产入口引用，已从候选 ZIP 排除。`review/`、`test/`、简报及概念展板也不进入运行包。不要直接上传整个项目目录。
- [ ] Web 使用 HTTPS 静态托管，保留目录结构，JS 返回正确 MIME 类型，开启 gzip/Brotli；打开入口后核对控制台、请求失败及首次触摸解锁声音。包体小不等于已测得首屏耗时。
- [ ] 微信/抖音原生小游戏仍需引擎或宿主适配：当前依赖 DOM、Canvas 2D、`localStorage` 和浏览器 AudioContext，不能把 Web ZIP 直接当作原生小游戏包。适配平台存储、Canvas/音频、`onHide/onShow` 与广告能力，再在开发者工具及真机验证；平台主包限制以提审时控制台为准。

## 声音、保档与交互

- [x] 8 小节 C 大调五声音阶主旋律；`play` 124 BPM / `rush` 138 BPM / `chill` 86 BPM。猫爪、连击 ≥12、最后 6 秒进入 rush；小屋、路线图、结算进入 chill，离开恢复相应模式。
- [x] 15 组 ASMR（19 个调用名，含别名）：`hit`、`paw/crit`、`break`、`coin`、`coinLand`、`miss`、`rustle`、`flush`、`bomb`、`stamp`、`win/lose`、`scratch/jackpot`、`capture`、`merge`、`upgrade/poke`。
- [x] 音频时钟 lookahead、模式交叉渐变、缓存噪声、96 声部上限、总线低通和压缩；金币落点最小 55ms、刮擦最小 75ms、戳住户最小 120ms 间隔。
- [x] 首次触摸/点击/键盘操作解锁；`♫` 同时静音音乐和音效。隐藏/pagehide 停调度、清声部、`ctx.suspend()`；可见/pageshow 非静音恢复，广告期间保持暂停，异步恢复不能在后台重新启动。
- [x] `visibilitychange` / `pagehide` 立即计提挂机收益并 `save()`；返回前台清掉旧手势和惯性，账单与钞票雨不补扣离线时间。刮刮乐开奖后到关闭前也暂停账单，奖励只能领一次。
- [x] 小屋、路线图、体力弹窗、随机事件和广告相互阻挡；捕捉与技能不会从遮罩后执行。
- [x] viewport 含 `viewport-fit=cover` / `user-scalable=no`；HUD、底部操作、小屋底栏及弹窗留出安全区。
- [ ] iPhone Safari/微信 WebView、Android/抖音 WebView 真机：375/390px、刘海/底部指示条、横竖屏、锁屏/切应用、静音恢复、连续砸 20 猪、10 分钟稳定性。用扬声器和耳机实际试听三模式衔接、音量平衡和疲劳感，不能以模拟 AudioContext 测试代替听感验收。
- [ ] 测试重载后的活动事件与家园存档，以及存储被禁用/容量不足时的行为；当前存储异常会避免崩溃，但无法保证写入被系统拒绝时仍可持久化。

## 微信 / 抖音 / Web 提审自检

- [x] 游戏无提现、充值或兑换现金入口；技能能量不足时明确标明「视频补充」，续时、体力和储蓄罐广告描述具体奖励，有普通领取/返回/等待恢复的路径。
- [ ] **抖音提审阻断项：当前账单、金币绘制和文案仍使用 ¥/元。** 官方《小游戏自审标准》列明不可出现现金符号，提审构建须统一替换为虚拟金币单位与图形，并复验 UI/Canvas/宣传图；不能仅加「不可提现」说明就勾选通过。此 Web 版本保留简报中的账单表现，尚不声明符合抖音此项标准。
- [ ] 推广页、名称、图标、刮刮乐与钞票雨素材均明确为游戏内虚拟奖励，无虚假提现、真实赚钱承诺、赌博/现金奖品暗示，无诱导分享/关注和误点广告设计；随机奖励不收费、不与现金兑换。
- [ ] 核验全部图文、角色、音效和商标的权利来源；无侵权、色情、血腥等违规素材。程序合成音频和手绘代码不代替完整素材权利审查。
- [ ] 按目标平台及主体要求补齐资质、备案/出版与登记信息、适龄提示、健康游戏忠告、防沉迷/实名能力、隐私说明和客服入口；不虚构编号，不宣称已过审。
- [ ] 提审前复核最新平台规则及控制台告警；本清单不是过审保证。

规则核验参考（2026-12-01）：[微信官方广告接入培训指引](https://training.tencentads.com/uploads/202406/nTROJ2vg_hpC4C1.pdf)、[抖音激励视频 API](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/ads/tt-create-rewarded-video-ad)、[抖音小游戏自审标准](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/standards)、[抖音广告小游戏运营规范](https://partner.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/norms)。微信开发文档页本次抓取不可用，提审时须在官方后台复核。

## 复验与回传

- [x] `node --test test/*.test.js`：**216 项通过，0 失败**，保留原有 158 项回归。
- [x] `python3 review/v9.0/audit.py`：逐文件 `node --input-type=module --check`，23 个 JS 文件及 3 段 HTML 内联脚本通过；静态依赖、资源、95 个 HTML ID、安全区与 ZIP 完整性检查通过。
- [x] 已执行简报指定回传命令，通过本地文件总线写入并独立重读核验：`review / 100 / idle`，Codex 子任务已勾选完成。
- 证据：`review/v9.0/unit-tests.tap`、`syntax-check.txt`、`static-check.json`、`source-sha256.json`、`验收记录.md`。工作台回传结果以 `workbench-report.txt` 及 `workbench-state-verification.json` 为准。
