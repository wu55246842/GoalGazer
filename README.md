# AI Arcade — LLM 全自动玩游戏竞技场

一个完全由 **OpenRouter LLM API** 驱动的纯 AI 自动游玩网站。进入网站选择游戏类型（塔防策略 / 动作射击），挑选心仪的开源灵感游戏，填入你的 OpenRouter API Key 并选择模型，即可观看 AI 实时读取游戏状态、思考战术并全自动操控游玩。

## 核心特性

- **分类清晰的游戏大厅**：首页选择游戏类型（塔防策略 / 动作射击），点击类型浏览全部游戏，点进游戏即刻进入 AI 观战竞技场。
- **纯 AI 自动游玩模式**：画布锁定为观战视角，所有建造、升级、出售、选卡、瞄准、走位、切换武器与开火均由 OpenRouter LLM 自主决策执行。
- **OpenRouter BYOK 接入**：支持任意 OpenRouter 模型（Gemini / GPT / Claude / DeepSeek / Llama 或自定义模型 ID），支持结构化状态 + 可选多模态画布截图（Vision Mode），API Key 仅保存在本地浏览器 `localStorage`。
- **实时 AI 思维链与指令流**：右侧控制台实时展示每次 LLM 调用的战术推理、JSON 动作指令、耗时与 Token 消耗。

## 收录游戏（共 9 款）

### 塔防策略 (Tower Defense)
1. **Princeton Tower Defense**（普林斯顿校园塔防）— 灵感源自 `Kevin-Liu-01/Princeton-Tower-Defense`
2. **Sentinel Grid**（哨兵网格·刷怪流）— 灵感源自 `gauravsondhiya/Tower-Defense-Game`
3. **晶核守线**（Crystal Core TD）— 灵感源自 `greatjiang/h5-tower-defense`
4. **摸鱼保卫战**（Moyu Defense）— 灵感源自 `Spark-Relics/Moyu-Defense`
5. **荒原哨站**（Barrens Outpost AFK）— 灵感源自 `CNSleepybear/tower-defense-roguelike-afk`

### 动作射击 (Shooter & FPS)
6. **Cordon**（警戒线 3D FPS）— 灵感源自 `chaxus/cordon`
7. **Enari Arena**（CS 风格 3D 竞技场）— 灵感源自 `iErcann/enari-engine`
8. **Top-Shooter**（俯视角肉鸽射击）— 灵感源自 `wanglongxiao/top-shooter`
9. **Doom Dungeon**（复古地牢 3D FPS）— 灵感源自 `Rodgervvv/game-doom-dungeon`

## 本地运行 & Vercel 部署

项目前端位于 `apps/web`（Next.js 14 + React 18 + TypeScript + Tailwind CSS）：

```bash
npm --prefix apps/web install
npm run dev
```

推送到 `main` 分支后，Vercel 会自动构建 `apps/web` 并完成部署。
