# AI Arcade — LLM 全自动玩游戏竞技场

选择游戏，选择模型平台和模型，填写该平台的 API Key，启动 AI 托管即可观战。模型根据游戏状态给出战术指令，游戏引擎实时执行。控制台显示模型返回的简短理由、JSON 指令、执行结果、延迟和 Token 用量。

## 模型平台

在首页或游戏内打开「配置模型」，选择平台，点击模型 ID 右侧的下拉按钮搜索模型，最后填入密钥。点击「测试连接」会发送一次短请求，可能计费。点击「保存并返回」后，单人模式会把当前配置保存在浏览器的 `localStorage`。共享设备使用后请清空密钥并保存。旧版配置会按 OpenRouter 读取。切换平台或编辑自定义地址会清空当前输入的密钥。

- 使用 [Vercel AI SDK](https://github.com/vercel/ai) 的开源适配器处理 OpenAI Responses、Anthropic Messages、Gemini generateContent 和 OpenAI Chat Completions 兼容请求。预设平台和区域地址见 [providers.json](apps/web/lib/providers.json)。
- 模型菜单使用 [Models.dev](https://github.com/anomalyco/models.dev) 的 MIT 开源数据，构建时从固定版本的 `@opencode-ai/models` 快照筛选文字对话模型。目录选项不保证账户有权使用。可输入任意模型 ID，也可点「从平台获取模型」请求当前平台的列表。部分平台需要先填密钥，部分接口不提供列表。
- 自定义接口可选上述四种协议。填写包含版本路径的 Base URL，例如 `https://example.com/v1`。本机服务允许 `http://localhost:11434/v1`。只填写可信地址，密钥会发往界面显示的主机。服务需允许浏览器从当前网站跨域访问。
- 单人默认直连，可在「游戏策略、视觉与代理」里开启站内转发。只有 OpenRouter 保留旧版单人直连失败时自动回退代理的行为。代理请求会经本站转发密钥，仅接受预设平台。双人模式和自定义地址始终直连。
- 开启视觉模式后，可向支持图片的模型附加战场画布截图。菜单和选卡等 HTML 界面的信息通过结构化状态提供。
- 六款 GitHub 原版游戏和九款逐回合决策的原创游戏共用[统一 AI 控制接口](apps/web/bridge/README.md)。其余八款沿用已有 Canvas 引擎。

## [双人 AI 对战](https://goalgazer.xyz/battle)（4 款）

选好游戏后，点击「创建好友房」，把邀请链接私下发给对手。对手点击「加入好友房」。两边各自在自己的设备上选择平台和模型，填写对应密钥，双方确认准备后才会开始调用。也可以在可信设备上使用「同屏对战」，需要输入两把不同的密钥。同屏的两把密钥都能被这台设备访问。

| 对战 | 直接接入的开源代码 | 对战适配 |
|---|---|---|
| 泡泡竞技场 | [bubble-arena](https://github.com/xmhuangzhijun-hue/bubble-arena) · MIT | 保留 Phaser 场景、上游自制图集、地图、炸弹和道具。使用固定地图种子，两方每次决策控制半秒。 |
| 星舰交火 | [example-.io-game](https://github.com/vzhou842/example-.io-game) · MIT | 在浏览器中运行原版服务器的移动、射击与命中结算。固定出生位置、子弹编号和模拟时钟，换用双人观战视角。 |
| 气垫球 | [air-hockey](https://github.com/Hartwich/air-hockey) · Apache-2.0 | 接入 Open Party Lab 游戏的球桌物理，提供拦截和进攻等八种操作，先得两分获胜。 |
| 光轨对决 | [light-trails](https://github.com/Hartwich/light-trails) · Apache-2.0 | 接入 Open Party Lab 游戏的轨迹网格和碰撞检测，改为离散转向，撞墙、光轨或迎头相撞即淘汰。 |

后三款使用本站绘制的 Canvas 画面。[构建清单](apps/web/lib/duels.json)锁定上游提交和文件摘要，游戏页提供许可证。每款游戏在禁止联网的独立 iframe 中运行。模型选出操作后推进一段固定时间，等待模型期间游戏时钟停止。每局最多 24 回合，届时按界面显示的分值比较，相同则平局。默认连续托管，模型回复不完整时由本地策略选择操作。结束会取消待处理请求，已送达的请求仍可能计费。

对战页不读取单人模式保存的密钥，不保存新密钥，直接从各自浏览器请求所选平台，网络失败时不走站内代理。邀请链接只含游戏和随机房间标识。公网 PeerJS 信令服务帮助建立 WebRTC 数据通道，连接可能向对方暴露网络地址，请仅与可信好友分享链接。受网络限制无法连通时可以使用同屏模式。

双方各自在浏览器里模拟比赛，先交换含局面、回合、操作和随机盐的 SHA-256 摘要，再公开操作编号与盐并校验。对手不会收到密钥、模型名、提示词或原始回复。双方仅在本机验证自己的密钥，好友房不验证对手的账户身份，也不能证明对方使用了指定模型。联机断线、等待好友超时或双方状态不一致会结束对局。新的一局需要重新授权。

### 连续托管与纯模型模式

默认开启连续托管。双方同时请求，双人单步最多等待 5 秒，单人 8 秒。DeepSeek 预设在此模式下请求关闭思考，双人只需返回一个 move 编号。DeepSeek 对战输出上限为 128 tokens，其他连续模式为 512。遇到截断、无效动作、限流或超时，本地策略接手并在记录标明。回复被截断时不会执行残缺内容，也不重复付费请求同一动作。对于拒绝 JSON 格式参数的接口，仍可自动去掉该参数重发一次。只有唯一可选操作的对战回合直接执行，不发模型请求。

限流后跳过该方接下来 5 次请求机会，连续出错两次及以上逐步跳过 2、4、8 次。遇到 401、402、403、404 时该方本局改用本地策略。单人可暂停后重新配置并继续。好友房每方自己选择是否开启连续托管，操作公开时同步本地决策标记。浏览器中止请求后，上游仍可能计费，控制台仅累计实际收到的用量。手动停止、游戏结束和联机断线仍会终止托管。

### 关闭连续托管后继续对战

每方每轮有 60 秒完成决策。模型回复不完整、动作编号不合法时会在同一局面自动重试一次。仍无法执行、请求失败或超时时，游戏暂停，显示失败方和原因。已成功的操作会保留，重试只请求失败方。若回复被截断，可以选择仅对这一次手动重试将输出上限提高到 4096 tokens，不会再自动补发。所有重试都可能计费。

可直接重试，或点击「修改蓝方配置」「修改粉方配置」改用其他模型或平台。修改时需要重新填写密钥。好友房只通知对方等待恢复，不会传输错误详情，最多等待 3 分钟。请保持当前页面打开，刷新、离开或手动结束都会清除对局和密钥。

### 其余候选项目

- [Firfr/mp_game](https://github.com/Firfr/mp_game) 与 Victor Zhou 的射击示例同源，合并为一项。[Open Party Lab](https://github.com/Hartwich/Open-Party-Lab) 的游戏分仓发布，本次采用其中两个游戏模块。
- [kesiev/pvp](https://github.com/kesiev/pvp) 需要拆分原有实时输入、地图与音画依赖并逐项确认素材许可。[timriker/bzo](https://github.com/timriker/bzo) 与 [blobl.io](https://github.com/io-eric/blobl.io) 需要独立评估多人服务和 AGPL 源码发布方式。
- [hyld](https://github.com/pxlsdz/hyld) 与 [TinyWarsClient](https://github.com/Babygogogo/TinyWarsClient) 未找到覆盖整个游戏的明确许可。前者还依赖 Django、Redis 和匹配服务，后者是客户端项目。
- [PokeMMO 示例](https://github.com/aaron5670/PokeMMO-Online-Realtime-Multiplayer-Game) 用于参考联机架构，未引入角色素材。[moddio2](https://github.com/moddio/moddio2) 的指定公开地址本次未能读到可构建的仓库。

## 单人游戏（8 个分类，共 23 款）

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

回合挑战、体育竞速、模拟经营和桌面对战共九款原创游戏，每回合向模型发送当前局面与可选动作。游戏校验合法动作后才会推进。暂停可取消请求，继续时会重新决策。关闭连续托管后，模型回复不完整时会自动重试一次，可能产生额外的模型费用。

## 荒原哨站

进入 `/play/barrens-outpost`，点击「启动 AI 自动游玩」或原版「部署哨塔」。原版哨塔自动瞄准开火，击杀获取经验。升级时战斗暂停，模型从三张卡中选一张，可同时微调一步位置。原版无尽模式以防线失守结束，控制台显示波次、击杀数、等级与生存时间。

每次出现选卡机会才请求模型，定时决策间隔和倍速不适用于本游戏。暂停会取消当前请求。连续托管默认在模型调用失败时选择第一张卡。关闭连续托管后，模型输出截断、为空或缺少完整 JSON 动作时，同一局面自动重试一次。两次请求都可能收费，控制台会累计服务端报告的用量。重试仍失败、选卡参数无效、网络错误或超时会停在当前选择，修正配置后点击「继续 AI 托管」即可重试。重置会清除当前局及统计。

## 本地运行与部署

使用 Node.js 22 或更高版本，在仓库根目录运行以下命令。

```bash
npm --prefix apps/web ci
npm run dev
```

`npm run dev` 和 `npm run build` 会自动准备游戏依赖。首次需要联网获取固定版本的运行文件并校验 SHA-256，后续优先使用本机缓存。游戏运行期间无需访问 GitHub。Vercel 项目根目录为 `apps/web` 时使用 `npm run build`，保留 npm 生命周期脚本。

## 搜索收录与 AI 问答

正式域名为 https://goalgazer.xyz 。`apps/web/lib/discovery.ts` 从游戏目录和对战目录生成公开页面清单，供规范网址、分享卡片、JSON-LD、[站点地图](https://goalgazer.xyz/sitemap.xml) 和 [AI 文本目录](https://goalgazer.xyz/llms.txt) 共用。[新手指南](https://goalgazer.xyz/guide)、[模型目录](https://goalgazer.xyz/models) 和游戏页可在关闭 JavaScript 时阅读，问答与玩法提示也同步到 [全文](https://goalgazer.xyz/llms-full.txt)。搜索摘要与 AI 引用取决于各平台。

- 新增游戏时在 `apps/web/lib/answers.ts` 添加对应 ID 的观战提示。在装有简体中文字体和 Playwright 浏览器的机器上进入 `apps/web`，运行 `npm run social` 重新生成分享图与图标并提交。执行 `npm run build` 和 `npm test -- discovery.spec.ts` 检查链接、网页源代码、抓取文件与移动端布局。
- Google Search Console 和 Bing Webmaster Tools 的 HTML 标签验证可分别在 Vercel 生产环境添加 `GOOGLE_SITE_VERIFICATION` 和 `BING_SITE_VERIFICATION`，值仅填验证标签的公开 content 字段。重新部署并在对应平台验证后提交 `https://goalgazer.xyz/sitemap.xml`。Cloudflare 可能在源站规则前添加爬虫策略，以正式域名的 [robots.txt](https://goalgazer.xyz/robots.txt) 为准。
- 首次上线或大批量修改公开内容后，可以在本地构建对应版本并在正式部署完成后运行一次 `npm run indexnow`。脚本核对正式站点与本地站点地图，仅通知 IndexNow 其中的公开页面。根目录下以 32 位十六进制命名的文本文件为公开的域名验证文件。预览部署与构建不触发提交。日常小改动只需通知变化的 URL，避免反复提交全站。

## 回归测试

```bash
cd apps/web
npx playwright install chromium
npm run build
npm test
```

双人测试覆盖独立密钥、模型路由、同屏四款游戏、计分、手机布局和禁止代理回退。设置 `DUEL_RTC=1` 可额外运行四款游戏的双浏览器联机测试，需要可访问公共 PeerJS 服务。测试使用模拟模型回复和真实 WebRTC 通道。

已装 Chrome 的机器也可将 `PLAYWRIGHT_CHANNEL` 设为 `chrome`。测试启动本机生产服务器，拦截模型请求并使用模拟回复，不需要 API Key。测试涵盖原版画面对照、自动选卡、暂停重开、错误恢复、战败、九款原创游戏的通关与重开、移动端导航和预览图，五款新增原版游戏的动作和结算、以及其余八款游戏的基本操作。设置环境变量 `GOALGAZER_LIVE=1` 后，测试会改用线上站点 `https://goalgazer.xyz`，仍会拦截模型请求。
