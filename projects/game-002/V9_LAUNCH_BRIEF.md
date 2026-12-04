# #002《月底救急：狂砸小猪罐》V9.0 上线冲刺版（洗脑动态 BGM × 全套 ASMR 音效 × 上线查漏补缺）

我们准备上线了！请保持 100% 方案 A 2D 手绘沸腾线速写本风格与零外部依赖（零外部 MP3/CDN/Three.js/贴纸），完成音频全面升级与上线前查漏补缺：

## 一、纯 Web Audio 合成「洗脑动感动态 BGM」（`src/audio.js`）
利用 Web Audio API 精确时钟调度器（lookahead scheduler，零掉拍、不吃 CPU、零音频文件体积）制作真正好听、轻快洗脑、耐听不刺耳的程序化背景音乐：
1. **三段无缝动态情境模式（`audio.setMode(mode)`）**：
   - `'play'`（局内主旋律，124 BPM）：8 小节魔性洗脑的 C 大调五声轻快玩具马林巴/木琴主旋律 + 弹性低音 Bass + 轻脆木鱼/沙锤节拍，一听就想跟着节奏疯狂敲猪！
   - `'rush'`（猫爪暴走 / 连击 ≥ 12 / 最后 6 秒冲刺，138 BPM）：节奏自动提速，叠加欢快的高音八度闪亮琶音与轻快拍手鼓点，肾上腺素飙升！
   - `'chill'`（打开 `🏠 我的涂鸦小屋` / 路线图 / 结算页，86 BPM）：平滑切换为温柔治愈的八音盒/拇指琴（Kalimba）慵懒小调，装修和看小猪睡觉超级惬意！
2. **听感护耳与移动端生命周期礼仪**：
   - 总线加柔和低通滤波 + 温和压缩/限幅器（`DynamicsCompressorNode`），连续狂砸 20 只猪也绝不爆音刺耳；
   - 玩家首次点击/触屏自动 `unlock()` 并启动 BGM；
   - 顶部 `♫` 静音键同时控制 BGM 与音效（静音立即停 BGM，取消静音恢复）；
   - 监听 `document.visibilitychange` 与 `pagehide`：切后台/锁屏立刻 `ctx.suspend()` 暂停一切声音，回到前台（非静音时）自动恢复，绝不漏音！

## 二、全套 15 种分层商业级 ASMR 音效（`src/audio.js` + `src/main.js` + `src/homeView.js` + `src/eventView.js`）
升级并补齐所有交互节点的细腻音效，拒绝单调干瘪的“嘀嘀”声：
1. `hit`：木锤实心敲击 + 清脆陶瓷叮响（带轻微随机音高防机械感）；
2. `paw` / `crit`：厚实可爱的肉垫重拍咚声 + 闪亮高音双和弦；
3. `break`：多层次瓷器碎裂 ASMR（带通噪声脆裂 + 3 枚错峰高频玻璃/陶瓷碎片叮铃声 + 爽快啵声）；
4. `coin`：随 `combo` 逐级沿五声音阶上行的清脆金属“叮当”金币声；
5. `coinLand`：金币飞入顶部左上角钱包栏落地瞬间触发极轻脆的“叮！”入账回响（带最小 55ms 节流防过密）；
6. `miss`：空地挥空专属低沉短促纸面“噗咚”闷响，与 `hit` 形成鲜明反差；
7. `rustle`：清脆过滤噪声草叶/纸箱沙沙晃动声；
8. `flush`：调皮的向上滑音“啵嘤!”（惊猪跳出瞬间触发）；
9. `bomb`：低频卡通轰鸣 + 酥脆火星噼啪声；
10. `stamp`：厚重橡胶印章砸纸“啪!”闷响；
11. `win` / `lose`：账单还清播放明快 4 音凯旋小号角；没还清播放搞笑柔和下行“哇-哇”鼓励音；
12. `scratch`：刮刮乐涂抹涂层时柔和的沙沙摩擦声（带节流）+ `jackpot` 开奖亮闪闪和弦；
13. `capture`：活捉幼崽奶猪时的可爱泡泡上升音；
14. `merge`：二合一合成进化时的梦幻竖琴/铃铛上升和弦；
15. `upgrade` / `poke`：买家具/升技能的清脆收银叮咚声 + 戳屋里小猪/仓鼠时的呆萌小“哼唧/啾”一声！

## 三、上线前全量查漏补缺 + 上线清单（`LAUNCH_CHECKLIST.md`）
请对整个项目做一次严谨的上线前排查并修复发现的任何瑕疵：
1. **移动端生命周期与防丢档**：在 `visibilitychange`（隐藏时）与 `pagehide` 时立即触发 `save()` 并暂停音频；检查事件弹窗（刮刮乐/钞票雨）与小屋/路线图弹窗同时打开时的互斥与暂停计时，杜绝任何计时穿透或重复领奖；
2. **移动端布局与安全区检查**：核查 `index.html` viewport（`viewport-fit=cover`、`user-scalable=no` 防双击缩放误触）和 `styles.css` iPhone 底部安全区 `env(safe-area-inset-bottom)`；
3. **微信小游戏 / 抖音 / Web 上线清单**：在项目根目录编写简洁实用的 `LAUNCH_CHECKLIST.md`，写明：
   - 如何在 `src/config.js` 填入真实 `AD_UNIT_ID`；
   - 静态包体体积清单（零外部 CDN、零大媒体文件，极速首屏）；
   - 微信/抖音小游戏过审与 IAA 合规自检项（自愿激励广告、无虚假提现、无违规素材）。

## 四、全量校验与工作台回传
1. 更新/补充 `test/` 单测，覆盖 `GameAudio` 的全部 15 种音效、3 种 BGM 模式切换（`play` / `rush` / `chill`）、静音与切后台 `suspend`/`resume`、以及 `coinLand` / `poke` / `capture` / `merge` / `scratch` / `win` / `lose` 接入无报错；
2. 逐文件跑 `node --input-type=module --check` 与 `node --test test/*.test.js` 全部通过，确认零外部 CDN；
3. 回传工作台进度：
   `python3 ../../factory_cli.py report --id 002 --agent codex --stage review --progress 100 --status idle --done-task codex --msg "已完成 #002 V9.0 上线冲刺版：三段动态洗脑 BGM + 15 种分层 ASMR 音效 + 切后台静音保档与上线查漏补缺（含 LAUNCH_CHECKLIST.md），全量单测通过"`
