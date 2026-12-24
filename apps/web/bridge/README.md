# 统一 AI 控制接口

主站负责 OpenRouter、暂停和重开按钮、日志与统计。游戏在沙盒内运行，负责规则、绘制、提供状态和检查动作。参见 [接口定义](protocol.ts)、[通用运行时](runtime.ts)、[荒原哨站适配器](barrens-outpost.ts) 和 [React 端](../components/games/FrameGame.tsx)。

## 接入上游原版游戏

1. 在 [catalog.ts](../lib/catalog.ts) 设定唯一 id、`engine: "original"`、`sourceUrl`、`aiCapabilities` 和说明决策时机的 `decisionHint`。
2. 用一个单独的 TS 文件实现 `GameAdapter`，在原版初始化之后调用 `installGame(adapter)`。不要让适配器导入 OpenRouter 配置或读取密钥。
3. 在 [构建脚本](../scripts/build-games.mjs) 中固定上游版本和校验值，生成 `public/arcade/<id>.json` 及 `<id>.LICENSE.txt`。JSON 包含 `ref` 与自包含的 `html`，后者保留授权信息、游戏本体及独立编译的适配器。构建时缺少依赖或校验失败会报错。开发时改动适配器后在 apps/web 运行 `npm run games` 并刷新。
4. 对照原版相同视口和状态的画面，验证开局、暂停、恢复、过期动作、结算、无密钥和错误路径。测试示例在 [arena.spec.ts](../tests/arena.spec.ts)。

## 直接集成的 GitHub 游戏

[固定版本清单](../lib/upstreams.json)保存仓库、提交和各文件的 SHA-256。更新前核对许可、依赖和原版输入路径，避免将未审核的脚本加入打包流程。[打包脚本](../scripts/package-upstreams.mjs)仅保留指定的脚本和样式。包内含许可，游戏页也链接独立的许可文件。

[共用适配器](upstream/common.ts)将公开局面交给主站，校验后由各游戏调用原生函数或分发点击。手动输入不改变棋盘。重置通过 React 替换整个 iframe，清理原脚本闭包、定时器和通讯端口。贪吃蛇与打砖块只在执行已选动作时按原版步长推进，浏览器隐藏、暂停或等待模型时不走帧。扫雷和数独使用原有计时逻辑，暂停托管时同步暂停计时。

在 `apps/web` 运行 `npm run games` 后，可用 `node scripts/preview-upstreams.mjs` 在本地生成对局预览图，运行 `npm test -- upstreams.spec.ts` 测试五款游戏。测试使用模拟回复，不需要真实 API 密钥。

## 新增回合挑战

在 [games](../games) 中编写工厂函数，每局创建全新的 `Challenge` 实例，交给 [mount](../games/rounds.ts) 管理。实现 `state()` 和 `choices()` 提供局面和合法动作，使用 `play()` 更新本局状态，`draw()` 负责绘制。共用运行时校验动作、计算回合数、处理暂停重置和截图，并在胜利、无合法动作或回合耗尽时结束。参见[星潮航线](../games/star-route.ts)。

在目录中设置 `engine: "turn-based"` 和游戏信息，将 id 加入构建脚本的回合游戏列表，并参照 [challenges.spec.ts](../tests/challenges.spec.ts) 和 [expansion.spec.ts](../tests/expansion.spec.ts) 验证自动游玩。

在 `apps/web` 下先运行 `npm run games`，再用 `node scripts/preview-games.mjs` 通过 Playwright 导出原创游戏开局画布到 `public/previews/`。该脚本会刷新所有原创游戏预览，随机开局可能有所不同。仅提交需要更新的预览。首页「最近上架」展示五款新接入的原版游戏。

## 适配器约定

| 方法 | 作用 |
| --- | --- |
| `start()` | 从标题进入战斗，或从暂停恢复。不要覆盖暂停时的候选项。 |
| `pause()` | 冻结模拟，释放持续输入。已在等待决策时保持原状态。 |
| `reset()` | 回到初始界面并清理局内状态。 |
| `telemetry()` | 返回公共 HUD 数据。无尽波次或没有分数时对应字段填 null。结束时返回 gameover 或 victory。 |
| `decision()` | 需要模型时返回 systemPrompt 和可以序列化的 state。正常战斗时返回 null。实时游戏自行限制请求节奏。 |
| `execute(action)` | 按当前局面校验操作及参数，调用原生动作并返回 ok、summary。无效动作应返回失败并保留现场。 |
| `snapshot?()` | 在视觉模式下提供可选画布图片，界面文字和可选动作仍通过 state 传递。 |

原生的开始或暂停按钮可调用 `installGame` 返回的 `toggle()`，由主站统一判断密钥与运行状态。对局内禁止玩家替模型提交动作。原始 AI 返回值属于不可信输入，不能当作代码或任意函数名执行。

## 通信与运行状态

- React 使用 `sandbox="allow-scripts"` 的 srcDoc iframe。子页面握手会验证父窗口、来源和协议版本，随后仅通过独立 MessagePort 通信。主站只向指定的子窗口转交端口。当前打包方式适用于自包含网页，依赖独立服务器、持久化存储或跨源资源的项目需另行适配加载方式。
- 每次开始或恢复都有新的 run。游戏向主站报告带 run 和递增 turn 的决策机会，未执行前不会重复请求。暂停或重置会取消请求并废弃旧 turn。只有匹配的结果回执才进入日志。模型超时为 60 秒，游戏确认动作的超时为 5 秒。
- 荒原哨站使用上游 [6466053](https://github.com/CNSleepybear/tower-defense-roguelike-afk/tree/6466053dd32a56c5fb10bff5fe1e2baa5bae987e) 的 index.html、styles.css、art.js、ui.js 和 MIT 许可。模型返回 `{"action":"PICK_CARD","cardIndex":1,"move":"stay","reasoning":"提升射速"}`。索引从 0 开始，move 允许 stay、left、right、up、down，省略时不移动。原版的经验、随机卡池、战斗与胜负规则保持不变。
