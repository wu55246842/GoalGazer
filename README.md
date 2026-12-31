# AI Arcade — LLM 全自动玩游戏竞技场

选择游戏，选择模型平台和模型，填写该平台的 API Key，启动 AI 托管即可观战。模型根据游戏状态给出战术指令，游戏引擎实时执行。控制台显示模型返回的简短理由、JSON 指令、执行结果、延迟和 Token 用量。

## 界面语言

首次访问默认使用英语。顶部语言菜单可切换 English、简体中文、日本語、한국어、Deutsch 和 Français。选择会保存在当前浏览器的 `goalgazer.language`，不影响模型配置或正在运行的对局。英语沿用原有地址，简体中文、日语、韩语、德语和法语分别使用 `/zh`、`/ja`、`/ko`、`/de`、`/fr` 目录。带语言前缀的链接优先使用网址指定的语言。第三方游戏内置素材和模型原文保留原语言。

界面使用中文原文作为键。新增界面文字时请同步更新 [五份翻译](apps/web/lib/locales)，并在 [语言测试](apps/web/tests/languages.spec.ts) 中检查切换和刷新行为。游戏状态和模型指令沿用原始数据，仅在显示时翻译。

## 模型平台

在首页或游戏内打开「配置模型」，选择平台，点击模型 ID 右侧的下拉按钮搜索模型，最后填入密钥。点击「测试连接」会发送一次短请求，可能计费。点击「保存并返回」后，单人模式会把当前配置保存在浏览器的 `localStorage`。共享设备使用后请清空密钥并保存。旧版配置会按 OpenRouter 读取。切换平台或编辑自定义地址会清空当前输入的密钥。

- 使用 [Vercel AI SDK](https://github.com/vercel/ai) 的开源适配器处理 OpenAI Responses、Anthropic Messages、Gemini generateContent 和 OpenAI Chat Completions 兼容请求。预设平台和区域地址见 [providers.json](apps/web/lib/providers.json)。
- 模型菜单使用 [Models.dev](https://github.com/anomalyco/models.dev) 的 MIT 开源数据，构建时从固定版本的 `@opencode-ai/models` 快照筛选文字对话模型。目录选项不保证账户有权使用。可输入任意模型 ID，也可点「从平台获取模型」请求当前平台的列表。部分平台需要先填密钥，部分接口不提供列表。
- 自定义接口可选上述四种协议。填写包含版本路径的 Base URL，例如 `https://example.com/v1`。本机服务允许 `http://localhost:11434/v1`。只填写可信地址，密钥会发往界面显示的主机。服务需允许浏览器从当前网站跨域访问。
- 单人默认直连，可在「游戏策略、视觉与代理」里开启站内转发。只有 OpenRouter 保留旧版单人直连失败时自动回退代理的行为。代理请求会经本站转发密钥，仅接受预设平台。双人模式和自定义地址始终直连。
- 开启视觉模式后，可向支持图片的模型附加战场画布截图。菜单和选卡等 HTML 界面的信息通过结构化状态提供。
- 六款 GitHub 原版游戏和九款逐回合决策的原创游戏共用[统一 AI 控制接口](apps/web/bridge/README.md)。其余八款沿用已有 Canvas 引擎。

## [双人 AI 对战](https://goalgazer.xyz/battle)（8 款）

选好游戏后，点击「创建好友房」，把邀请链接私下发给对手。对手点击「加入好友房」。两边各自在自己的设备上选择平台和模型，填写对应密钥，双方确认准备后才会开始调用。也可以在可信设备上使用「同屏对战」，需要输入两把不同的密钥。同屏的两把密钥都能被这台设备访问。

| 对战 | 来源 | 玩法与实现 |
|---|---|---|
| [云端竞速](https://goalgazer.xyz/battle/apex) | GoalGazer 原创 · 赛道竞速 | 争夺内线、漂移回能、尾流超车、抢加速带。三圈决胜，同时过线按帧内冲线时间判定，完全相同则加赛。 |
| [夺宝海峡](https://goalgazer.xyz/battle/corsair) | GoalGazer 原创 · 海战夺旗 | 抢宝、护送、拦截、击沉夺回。借洋流加速，先运回三箱获胜。 |
| [矿脉前线](https://goalgazer.xyz/battle/frontline) | GoalGazer 原创 · 即时战略 | 矿车往返、扩建精炼厂、双线生产、争夺火力前哨，先摧毁敌方指挥部获胜。 |
| [霓虹拳擂](https://goalgazer.xyz/battle/strike) | GoalGazer 原创 · 街机格斗 | 两名格斗机甲在屋顶擂台交手。实时判定距离、出招、格挡、浮空、连击和能量，先击倒对手两次获胜。 |
| 泡泡竞技场 | [bubble-arena](https://github.com/xmhuangzhijun-hue/bubble-arena) · MIT | 保留 Phaser 场景、上游自制图集、地图、炸弹和道具。使用固定地图种子，每 0.2 秒根据危险区、道具和箱子选择走位或放弹。 |
| 星舰交火 | [example-.io-game](https://github.com/vzhou842/example-.io-game) · MIT | 复用上游服务器的移动、弹道与碰撞结算。固定模拟时钟，分离舰体与炮塔，支持拦截预瞄、短距闪避和不同射击节奏。 |
| 气垫球 | [air-hockey](https://github.com/Hartwich/air-hockey) · Apache-2.0 | 使用 Open Party Lab 球桌物理，按反弹路径调整击球位置。先得五分获胜。死球持续 1.5 秒或连续 14 秒未得分时换角度重发，不加分。 |
| 光轨对决 | [light-trails](https://github.com/Hartwich/light-trails) · Apache-2.0 | 接入 Open Party Lab 游戏的轨迹网格和碰撞检测，改为离散转向，撞墙、光轨或迎头相撞即淘汰。 |

四款原创游戏的场景图随对战文件一起打包，角色和单位由 Canvas 实时绘制。[构建清单](apps/web/lib/duels.json)锁定开源游戏的上游提交和文件摘要，相关页面提供许可证。每款游戏在禁止联网的独立 iframe 中运行。八款游戏均正计时，不按时间、步数或模型调用次数结算。泡泡竞技场以存活取胜，僵持 15 秒后火焰从外向内推进。星舰交火每舰 200 生命，命中扣 10 点，逐渐收缩战区，只有击毁敌舰才获胜，加赛轮流先开火。气垫球随机选择首次发球方向，之后交替发球。长回合中同步扩大双方球门、缩小球拍并在球经过中线时加速。光轨对决以对手撞毁取胜。同时出局自动换场加赛，沿用战术并累计计时和用量。开赛前并行请求两方模型，只有两边均返回有效战术后才会开始计时。每 0.2 或 0.25 秒同步一次模型战术，星舰和球桌以每秒 60 帧的固定步长模拟。

开赛后双方每 6 秒独立更新战术。泡泡竞技场每方一次选择三招，模型只需返回三个字母。B 炸箱、L 拾物、H 追击、D 避险、T 封路、C 抢中。首招收到即下达，后两招按原顺序执行，三招都适用时每方每 18 秒请求一次。加赛或火圈开始收缩时重新请求。跳过与当前战术重复或没有安全路径可拾物的续招，优先执行同一回复中的下一条可用指令。没有可用续招才重新请求。只向模型提供精简局势与本方最近的战术，重复或无进展时提示它换招。程序不会随机换招或从推理中提取指令。仍接受旧版单招和数组，光轨对决每次选择一个编号。密钥和模型返回的原文均不会发送给对手。

云端竞速、夺宝海峡、矿脉前线、霓虹拳擂、星舰交火和气垫球每次通过一个数字和一个字母下达组合指令。

云端竞速的模型根据剩余距离、领先差距、路段与双方氮气，选择走线和氮气释放方式。夺宝海峡的模型根据宝箱归属、距离、耐久和风向，选择航行策略和弹药。首航顺风与提前出港分给不同船只。火炮在发射时预判落点，目标转向可避开炮弹。运宝船减速，被击沉会掉宝，下一艘护送船获得额外减伤。两款对战都以每秒 60 帧的固定步长模拟。

矿脉前线的模型选择突击车、重坦、火箭炮或扩建混编，及上路、下路或双线。双线调度额外消耗矿石，前哨加速导弹充能。霓虹拳擂的模型选择连拳、扫腿、防反或跳击，搭配快攻、重击或聚气，已经起手的招式会继续执行。星舰选择环绕、突进、闪避、拉距和预瞄、速射、狙击中的各一项。气垫球选择守门、迎击、拦截、压网和打空当、上路折射、下路折射中的各一项。旧版 0–3 单数字沿用默认 A 档。模型会收到上次和当前的比分、双方正在执行的战术、来弹或来球等局面信息。场上控制器执行模型选择的走位和攻击路线。用量、平台回执仅在本机显示。

泡泡竞技场同屏模式可勾选短测，从点击开始起最多运行 35 秒，每方最多 2 次请求，含重试。触及测试上限时停止，不判胜负。默认比赛不限时、不限步数。

DeepSeek 直连请求关闭思考。OpenRouter 优先使用平台目录中的最低可用推理强度，手填和本机恢复的常用 Gemini 与 DeepSeek V4 也有相应预设。对已适配的 OpenRouter Gemini，要求路由支持所传参数。支持关闭推理时请求关闭，只有目录明确支持独立推理预算时才指定该预算。对强制推理且只能选择强度的 Gemini，根据各方最近三次回传的用量与截断情况调整总输出上限，最高 384 tokens。对战设置可手动改选支持关闭推理的 Gemini 3.1 Flash Lite，不会自动替换玩家选择的型号。这个输出上限包含推理和正文，不能保证一定留足正文空间。战术记录标明请求参数和平台回传的实测值。Gemini 3.1 Flash Lite 和 GPT-5.4 Mini 在 OpenRouter 上请求关闭推理，常规输出上限为 16。遇到格式错误，泡泡竞技场的 GPT-5.4 Mini 下次请求会约束输出格式。

首条指令无效或出现临时网络故障，只有受影响的一方最多重试一次。无法取得首条指令时不开赛。开赛后模型超时、报错或回复无效时沿用上条有效战术，反复失败或限流时降低请求频率，密钥无效等配置错误会停用该接口直到本场结束。每方请求总数不限，可手动结束。面板显示浏览器端耗时和平台回传的用量，推理量已包含在输出量里。优先使用平台总数，缺少总数时仅在输入和输出都有数据的情况下相加。无效回复、重试和型号不符的回执也计入。结束比赛立即停止新请求，已发出的请求在原有 5.5 秒超时内只补记用量。离页或超时的请求仍可能计费，未回传的用量单列笔数。

对战页独立于单人模式，默认不保存新密钥。选择「保存到本机」后，平台、密钥、模型以及自定义接口地址和协议会保存到当前浏览器的 IndexedDB。使用 Web Crypto 的不可导出密钥加密，密钥与密文均保存在本机，同一浏览器配置和同源脚本仍可使用它。请仅在私人设备启用。同屏蓝方、粉方和好友房个人配置分别保存，八款对战通用。在已保存的同一账户上切换型号自动更新，短测除外。更换密钥或平台后需手动更新。开赛时锁定各方选择，指挥台分别显示请求和回传型号。OpenRouter 固定型号若缺少回传型号或不匹配，将拒绝该条战术并停用该接口。自动路由和免费池由平台决定实际型号。点击「清除本机配置」删除对应记录。对战由各自浏览器直连模型平台，网络失败时不走站内代理。邀请链接只含游戏和随机房间标识。公网 PeerJS 信令服务帮助建立 WebRTC 数据通道，连接可能向对方暴露网络地址，请仅与可信好友分享链接。受网络限制无法连通时可以使用同屏模式。

好友房双方授权且各自取得首条指令后，由房主驱动比赛时钟，客方独立发送战术编号。房主广播连续编号的战术组合，双方浏览器各自模拟同一比赛。比赛过程中无需等待任一模型的回复或逐步网络确认。对手不会收到密钥、模型名、提示词或原始回复。好友房适合可信好友，房主控制同步数据，网站不验证双方模型身份。网络断开后，已开局的一方转为本地续赛，停止模型请求，比分不再同步。手动停止会通知对方结束对局。比赛结束会取消未完成的请求并清空对局内存中的密钥，已主动保存的配置保留。

### 单人连续托管

单人连续模式每次等待模型最多 8 秒。DeepSeek 预设请求关闭思考，输出上限为 512 tokens。遇到截断、无效动作、限流或超时，由本地策略接手并在记录标明。限流后跳过 5 次请求机会，连续出错两次及以上逐步跳过 2、4、8 次。遇到 401、402、403、404 时本局改用本地策略，可暂停后重新配置并继续。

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

- 每个页面的六个版本分别静态生成 HTML、本语言的 canonical、双向 hreflang、结构化数据和分享图。站点地图同时列出语言对应关系，x-default 指向英文。所有语言都有对应的 `llms.txt` 和 `llms-full.txt`，例如 [中文目录](https://goalgazer.xyz/zh/llms.txt) 和 [日语全文](https://goalgazer.xyz/ja/llms-full.txt)。这些文本供工具读取，搜索收录以 HTML 页面为准。
- 新增游戏时在 `apps/web/lib/answers.ts` 添加对应 ID 的观战提示，并同步各语言的标题、描述、规则与提示。在装有中日韩字体和 Playwright 浏览器的机器上进入 `apps/web`，运行 `npm run social` 重新生成分享图与图标并提交。执行 `npm run build` 和 `npm test -- discovery.spec.ts languages.spec.ts` 检查链接、网页源代码、抓取文件与移动端布局。
- Google Search Console 和 Bing Webmaster Tools 的 HTML 标签验证可分别在 Vercel 生产环境添加 `GOOGLE_SITE_VERIFICATION` 和 `BING_SITE_VERIFICATION`，值仅填验证标签的公开 content 字段。重新部署并在对应平台验证后提交 `https://goalgazer.xyz/sitemap.xml`。Cloudflare 可能在源站规则前添加爬虫策略，以正式域名的 [robots.txt](https://goalgazer.xyz/robots.txt) 为准。
- 首次上线或大批量修改公开内容后，可以在本地构建对应版本并在正式部署完成后运行一次 `npm run indexnow`。脚本核对正式站点与本地站点地图，仅通知 IndexNow 其中的公开页面。根目录下以 32 位十六进制命名的文本文件为公开的域名验证文件。预览部署与构建不触发提交。日常小改动只需通知变化的 URL，避免反复提交全站。

## 回归测试

```bash
cd apps/web
npx playwright install chromium
npm run build
npm test
```

在 `apps/web` 运行 `node scripts/check-duels.mjs` 可离线模拟四款原创对战的 2,304 场比赛，检查固定战术和每 6 秒变阵时能否决胜，并对调双方与先手验证比分和耗时。

双人测试覆盖独立密钥、模型路由、同屏八款游戏、计分、手机布局和禁止代理回退。设置 `DUEL_RTC=1` 可额外运行八款游戏的双浏览器联机测试，需要可访问公共 PeerJS 服务。测试使用模拟模型回复和真实 WebRTC 通道。

已装 Chrome 的机器也可将 `PLAYWRIGHT_CHANNEL` 设为 `chrome`。测试启动本机生产服务器，拦截模型请求并使用模拟回复，不需要 API Key。测试涵盖原版画面对照、自动选卡、暂停重开、错误恢复、战败、九款原创游戏的通关与重开、移动端导航和预览图，五款新增原版游戏的动作和结算、以及其余八款游戏的基本操作。设置环境变量 `GOALGAZER_LIVE=1` 后，测试会改用线上站点 `https://goalgazer.xyz`，仍会拦截模型请求。
