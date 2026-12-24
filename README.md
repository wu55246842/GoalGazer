# AI Arcade — LLM 全自动玩游戏竞技场

选择游戏，配置自己的 OpenRouter API Key 和模型，启动 AI 托管即可观战。模型根据游戏状态给出战术指令，游戏引擎实时执行。控制台显示模型返回的简短理由、JSON 指令、执行结果、延迟和 Token 用量。

- 浏览器将配置保存在主站的 `localStorage`。默认直连 OpenRouter，也可选择站内代理。直连网络失败时会尝试代理，此时密钥随请求经由本站服务器转发。
- 开启视觉模式后，可向支持图片的模型附加战场画布截图。菜单和选卡等 HTML 界面的信息通过结构化状态提供。
- 六款 GitHub 原版游戏和九款逐回合决策的原创游戏共用[统一 AI 控制接口](apps/web/bridge/README.md)。其余八款沿用已有 Canvas 引擎。

## 收录游戏（8 个分类，共 23 款）

### 塔防策略 (Tower Defense)
1. **Princeton Tower Defense**（普林斯顿校园塔防）— 灵感源自 `Kevin-Liu-01/Princeton-Tower-Defense`
2. **Sentinel Grid**（哨兵网格·刷怪流）— 灵感源自 `gauravsondhiya/Tower-Defense-Game`
3. **晶核守线**（Crystal Core TD）— 灵感源自 `greatjiang/h5-tower-defense`
4. **摸鱼保卫战**（Moyu Defense）— 灵感源自 `Spark-Relics/Moyu-Defense`
5. **荒原哨站**（Barrens Outpost AFK）— 原版集成 [CNSleepybear/tower-defense-roguelike-afk](https://github.com/CNSleepybear/tower-defense-roguelike-afk/tree/6466053dd32a56c5fb10bff5fe1e2baa5bae987e) · MIT © 2026 Ranzhouhua

### 动作射击 (Shooter & FPS)
6. **Cordon**（警戒线 3D FPS）— 灵感源自 `chaxus/cordon`
7. **Enari Arena**（CS 风格 3D 竞技场）— 灵感源自 `iErcann/enari-engine`
8. **Top-Shooter**（俯视角肉鸽射击）— 灵感源自 `wanglongxiao/top-shooter`
9. **Doom Dungeon**（复古地牢 3D FPS）— 灵感源自 `Rodgervvv/game-doom-dungeon`

### 回合挑战 (Turn-based Challenges)
10. [星潮航线](https://goalgazer.xyz/play/star-route) · 在八步内收集两枚信标并抵达星门，中途可以补给一次。
11. [萤火庭院](https://goalgazer.xyz/play/glow-garden) · 每步翻转一朵花及其上下左右的邻花，在八步内点亮全部十六朵花。
12. [熔炉机甲](https://goalgazer.xyz/play/forge-duel) · 根据敌方攻击预告选择速射、护盾或重炮，在十回合内击败守卫。

### 体育竞速 (Sports & Racing)
13. [岚谷箭场](https://goalgazer.xyz/play/wind-archer) · 结合风向、距离和靶偏修正瞄点，五箭合计达到 42 环。
14. [霓虹飞驰](https://goalgazer.xyz/play/neon-sprint) · 在三条车道间避让红车，利用氮气和加速带，在七段赛程中跑满 12 公里。

### 模拟经营 (Management)
15. [晨光面包房](https://goalgazer.xyz/play/sunrise-bakery) · 每天烤一炉面包，靠跨日库存完成六天内的 16 份订单。
16. [潮汐电站](https://goalgazer.xyz/play/tide-grid) · 切换风电和光伏，配合电池和一次应急供电，保持海岛七天不断电。

### 桌面对战 (Cards & Boards)
17. [符文擂台](https://goalgazer.xyz/play/rune-trials) · 匹配符文属性，让手牌获得场地加成，先胜三局即可获胜。
18. [玉石弈境](https://goalgazer.xyz/play/jade-lines) · 青白双方交替落子，横竖夹击翻子，争夺双分角落，终局分高者胜。

19. [四子连线](https://goalgazer.xyz/play/four-in-row) · 原版集成 [bryanbraun/connect-four](https://github.com/bryanbraun/connect-four/tree/ee62db41dc9b32a5e5ebf20b876809c9c3e0db6b)，同一个模型轮流代表黑方和红方。

### 逻辑解谜 (Logic Puzzles)
20. [表情扫雷](https://goalgazer.xyz/play/emoji-minesweeper) · 原版集成 [muan/emoji-minesweeper](https://github.com/muan/emoji-minesweeper/tree/2187e371e9a0f87cf54a207031760fc33b858a9a)，模型只能看到揭开的数字、旗子和未知格。
21. [九宫数独](https://goalgazer.xyz/play/sudokuflow) · 原版集成 [vincenzo-afk/sudokuflow](https://github.com/vincenzo-afk/sudokuflow/tree/8fdf13f81f19771dcc5dca722b584a368c96ff44)，经典中等难度，每次可编辑 1 至 9 格。请求中不包含谜底。

### 经典街机 (Arcade)
22. [经典贪吃蛇](https://goalgazer.xyz/play/classic-snake) · 原版集成 [yusufsefasezer/javascript-snake-game](https://github.com/yusufsefasezer/javascript-snake-game/tree/8e33c963ebe68fb025e06f44e8ef1cfa60936e09)，按默认速度行进。每次规划 1 至 12 步，吃到食物会重新决策。
23. [弹球打砖块](https://goalgazer.xyz/play/brick-breaker) · 原版集成 [LuciaMezquida/breakout-game](https://github.com/LuciaMezquida/breakout-game/tree/13bd3a23a4064467fb821edbf9299f855f7576fa)，模型预测落点并选择挡板位置，原版引擎处理碰撞和胜负。

以上五款游戏均使用 MIT 许可，构建时从[固定版本清单](apps/web/lib/upstreams.json)拉取原版页面、逻辑和许可，并逐文件校验。游戏页提供许可全文与上游版本链接。游戏在隔离的 iframe 内运行，由控制台负责开始、暂停和重开。重置会丢弃本局存储。

适配保留原版棋盘、画布和核心规则。扫雷使用原生表情选项，数独使用本局临时存储并停用音效与外部彩纸特效，窄屏会折叠侧栏。外部字体、统计、离线服务和原版菜单不参与托管。街机等待决策时冻结模拟，贪吃蛇可以附上画布截图，其余四款使用结构化局面。模型每次请求都可能计费，点击暂停即可停止后续请求。

## 逐回合决策

回合挑战、体育竞速、模拟经营和桌面对战共九款原创游戏，每回合向模型发送当前局面与可选动作。模型给出合法动作后对局才会推进。暂停可取消请求，继续时会重新决策。模型回复不完整时会自动重试一次，可能产生额外的模型费用。

## 荒原哨站

进入 `/play/barrens-outpost`，点击「启动 AI 自动游玩」或原版「部署哨塔」。原版哨塔自动瞄准开火，击杀获取经验。升级时战斗暂停，模型从三张卡中选一张，可同时微调一步位置。原版无尽模式以防线失守结束，控制台显示波次、击杀数、等级与生存时间。

每次出现选卡机会才请求模型，定时决策间隔和倍速不适用于本游戏。暂停会取消当前请求。模型输出截断、为空或缺少完整 JSON 动作时，同一局面自动重试一次。两次请求都可能收费，控制台会累计服务端报告的用量。重试仍失败、选卡参数无效、网络错误或超时会停在当前选择，修正配置后点击「继续 AI 托管」即可重试。重置会清除当前局及统计。

## 本地运行与部署

使用 Node.js 22 或更高版本，在仓库根目录运行以下命令。

```bash
npm --prefix apps/web ci
npm run dev
```

`npm run dev` 和 `npm run build` 会自动准备游戏依赖。首次需要联网获取固定版本的运行文件并校验 SHA-256，后续优先使用本机缓存。游戏运行期间无需访问 GitHub。Vercel 项目根目录为 `apps/web` 时使用 `npm run build`，保留 npm 生命周期脚本。

## 回归测试

```bash
cd apps/web
npx playwright install chromium
npm run build
npm test
```

已装 Chrome 的机器也可将 `PLAYWRIGHT_CHANNEL` 设为 `chrome`。测试启动本机生产服务器，拦截 OpenRouter 请求并使用模拟回复，不需要 API Key。测试涵盖原版画面对照、自动选卡、暂停重开、错误恢复、战败、九款原创游戏的通关与重开、移动端导航和预览图，五款新增原版游戏的动作和结算、以及其余八款游戏的基本操作。设置环境变量 `GOALGAZER_LIVE=1` 后，测试会改用线上站点 `https://goalgazer.xyz`，仍会拦截模型请求。
