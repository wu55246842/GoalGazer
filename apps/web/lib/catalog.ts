import upstreams from "./upstreams.json";

export type CategorySlug = "logic" | "arcade" | "sports" | "management" | "tabletop" | "turn-based" | "tower-defense" | "shooter";

export type EngineKind = "turn-based" | "original" | "tower-defense" | "fps-raycast" | "top-shooter";

export interface GameCategory {
  slug: CategorySlug;
  name: string;
  enName: string;
  tagline: string;
  description: string;
  accentFrom: string;
  accentTo: string;
  badgeColor: string;
  aiFocus: string[];
}

export interface GameDefinition {
  id: string;
  category: CategorySlug;
  engine: EngineKind;
  name: string;
  cnName: string;
  tagline: string;
  description: string;
  sourceRepo: string;
  sourceUrl: string;
  techInspiration: string;
  difficulty: "简单" | "中等" | "硬核" | "极难";
  accentHex: string;
  secondaryHex: string;
  features: string[];
  aiCapabilities: string[];
  decisionHint?: string;
  frameHeight?: string;
}

export const CATEGORIES: GameCategory[] = [
  {
    slug: "tower-defense",
    name: "塔防策略",
    enName: "Tower Defense",
    tagline: "AI 经济博弈 · 阵型构筑 · 波次运营",
    description:
      "涵盖校园多生态塔防、赛博海量刷怪流、中文晶核守线、3D办公室摸鱼保卫战与肉鸽卡牌挂机塔防。由 LLM 自主阅读地图路径、统筹金币升级、调动英雄与三选一肉鸽强化。",
    accentFrom: "#38bdf8",
    accentTo: "#6366f1",
    badgeColor: "text-sky-300 bg-sky-500/15 border-sky-400/30",
    aiFocus: ["建塔选位", "经济与升级", "英雄走位/技能", "肉鸽三选一"],
  },
  {
    slug: "shooter",
    name: "动作射击",
    enName: "Shooter & 3D FPS",
    tagline: "AI 空间索敌 · 走位规避 · 武器切换",
    description:
      "包含第一人称 3D 射线投射硬核 FPS、CS 风格战术竞技场、俯视角 3D 肉鸽弹幕射击与复古地牢波次射击。由 LLM 实时分析雷达威胁、制定走位与开火策略并切换枪械。",
    accentFrom: "#f43f5e",
    accentTo: "#f59e0b",
    badgeColor: "text-rose-300 bg-rose-500/15 border-rose-400/30",
    aiFocus: ["雷达索敌", "战术走位", "换弹与拾取", "Boss 武器切换"],
  },
  {
    slug: "turn-based",
    name: "回合挑战",
    enName: "Turn-based Challenges",
    tagline: "星际航行 · 棋盘解谜 · 机甲对决",
    description: "每回合由模型做一次选择。规划一条燃料够用的航行路线，点亮花园里的萤灯，或预判对手的攻势赢下机甲对决。",
    accentFrom: "#34d399",
    accentTo: "#14b8a6",
    badgeColor: "text-emerald-300 bg-emerald-500/15 border-emerald-400/30",
    aiFocus: ["路线规划", "空间推理", "攻防时机"],
  },
  {
    slug: "sports",
    name: "体育竞速",
    enName: "Sports & Racing",
    tagline: "山谷射箭 · 霓虹赛车",
    description: "站上山谷箭场，算准侧风再放箭。转战夜间赛道，预判车流，在有限的赛程里用好每一次加速。",
    accentFrom: "#22d3ee",
    accentTo: "#ec4899",
    badgeColor: "text-cyan-300 bg-cyan-500/15 border-cyan-400/30",
    aiFocus: ["风偏计算", "车道选择", "氮气时机"],
  },
  {
    slug: "management",
    name: "模拟经营",
    enName: "Management",
    tagline: "面包烘焙 · 海岛供电",
    description: "用订单安排每天的烘焙计划，或根据天气预报调度海岛电力。今天留下的库存和电量，明天都能派上用场。",
    accentFrom: "#fbbf24",
    accentTo: "#ea580c",
    badgeColor: "text-amber-300 bg-amber-500/15 border-amber-400/30",
    aiFocus: ["库存管理", "供需预测", "应急储备"],
  },
  {
    slug: "tabletop",
    name: "桌面对战",
    enName: "Cards & Boards",
    tagline: "属性卡牌 · 夹击翻子 · 四子连线",
    description: "用五张符文牌争夺三场胜利，或在玉石棋盘上夹击翻子。先看对手下一步能做什么，再决定是否抢下眼前的分数。",
    accentFrom: "#c084fc",
    accentTo: "#818cf8",
    badgeColor: "text-purple-300 bg-purple-500/15 border-purple-400/30",
    aiFocus: ["手牌分配", "预测反击", "角落争夺"],
  },
  {
    slug: "logic", name: "逻辑解谜", enName: "Logic Puzzles",
    tagline: "数字排雷 · 九宫推理",
    description: "观察已揭开的数字，推断雷区边界，或用行、列和九宫格约束完成数独。模型只能看到公开盘面。",
    accentFrom: "#a3e635", accentTo: "#059669",
    badgeColor: "text-lime-300 bg-lime-500/15 border-lime-400/30",
    aiFocus: ["邻格推断", "候选排除", "纠错"],
  },
  {
    slug: "arcade", name: "经典街机", enName: "Arcade",
    tagline: "贪吃蛇 · 弹球打砖",
    description: "规划下一次转向，或预判小球落点。等待 AI 回复时游戏时钟暂停，做出决定后按原速继续。",
    accentFrom: "#fb7185", accentTo: "#db2777",
    badgeColor: "text-pink-300 bg-pink-500/15 border-pink-400/30",
    aiFocus: ["连续移动", "轨迹预判", "碰撞规避"],
  },
];

function upstreamGame(id: keyof typeof upstreams, info: Omit<GameDefinition,
    "id" | "engine" | "sourceRepo" | "sourceUrl" | "techInspiration">): GameDefinition {
  const { repo, ref } = upstreams[id];
  return {
    ...info, id, engine: "original", sourceRepo: repo,
    sourceUrl: `https://github.com/${repo}/tree/${ref}`,
    techInspiration: "GitHub 原版 · MIT",
  };
}

function originalGame(game: Omit<GameDefinition, "engine" | "sourceRepo" | "sourceUrl" | "techInspiration">): GameDefinition {
  return {
    ...game,
    engine: "turn-based",
    sourceRepo: "GoalGazer / " + game.id,
    sourceUrl: `https://github.com/wu55246842/GoalGazer/blob/main/apps/web/games/${game.id}.ts`,
    techInspiration: "GoalGazer 原创 · " + game.tagline,
  };
}

export const GAMES: GameDefinition[] = [
  // ================= TOWER DEFENSE (5) =================
  {
    id: "princeton-td",
    category: "tower-defense",
    engine: "tower-defense",
    name: "Princeton Tower Defense",
    cnName: "普林斯顿校园塔防",
    tagline: "5大生态地形 · 分支炮塔升级 · 可控英雄大招",
    description:
      "灵感源自全功能 2D 策略塔防 Princeton-Tower-Defense。AI 可在草原/沼泽/沙漠/寒冬/火山等生态轮换中部署箭塔、寒冰塔、迫击炮与奥术塔，并亲自指挥英雄卡位释放范围大招。",
    sourceRepo: "Kevin-Liu-01/Princeton-Tower-Defense",
    sourceUrl: "https://github.com/Kevin-Liu-01/Princeton-Tower-Defense",
    techInspiration: "Next.js + Canvas 2D 策略引擎",
    difficulty: "中等",
    accentHex: "#f97316",
    secondaryHex: "#22c55e",
    features: ["5大生态地形切换", "4系分支防御塔", "AI可移动英雄与大招", "多波次Boss进攻"],
    aiCapabilities: ["BUILD_TOWER", "UPGRADE_TOWER", "MOVE_HERO", "HERO_SKILL", "SELL_TOWER"],
  },
  {
    id: "sentinel-grid",
    category: "tower-defense",
    engine: "tower-defense",
    name: "Sentinel Grid",
    cnName: "哨兵网格 · 刷怪流塔防",
    tagline: "高频霓虹敌群 · 1x/2x/4x 倍速 · 50波渐进潮汐",
    description:
      "灵感源自高性能刷怪流塔防 Sentinel Grid。赛博网格地图上将涌现高密度敌群，AI 需要合理搭配脉冲炮、穿透激光、连锁电弧与超新星炮台扛住 50 波潮汐冲击。",
    sourceRepo: "gauravsondhiya/Tower-Defense-Game",
    sourceUrl: "https://github.com/gauravsondhiya/Tower-Defense-Game",
    techInspiration: "数据导向高密度刷怪流架构",
    difficulty: "硬核",
    accentHex: "#06b6d4",
    secondaryHex: "#a855f7",
    features: ["赛博霓虹网格", "高密度群体敌潮", "连锁电弧与范围AOE", "1x/2x/4x 极速观战"],
    aiCapabilities: ["BUILD_TOWER", "UPGRADE_TOWER", "SELL_TOWER", "OVERCLOCK"],
  },
  {
    id: "crystal-core",
    category: "tower-defense",
    engine: "tower-defense",
    name: "Crystal Core Defense",
    cnName: "晶核守线",
    tagline: "纯正中文H5塔防 · 双弯道经济博弈 · 升级出售策略",
    description:
      "灵感源自轻量中文塔防《晶核守线》。围绕能源晶核展开阵地攻防，AI 通过精准布局连射晶塔、寒冰晶塔与重炮晶塔，在有限金币下平衡前期防漏与后期满级炮阵。",
    sourceRepo: "greatjiang/h5-tower-defense",
    sourceUrl: "https://github.com/greatjiang/h5-tower-defense",
    techInspiration: "轻量中文 H5 晶核塔防",
    difficulty: "简单",
    accentHex: "#3b82f6",
    secondaryHex: "#38bdf8",
    features: ["全中文晶核战术界面", "3大核心晶塔体系", "双弯道黄金交叉火力点", "经典升级与出售回血"],
    aiCapabilities: ["BUILD_TOWER", "UPGRADE_TOWER", "SELL_TOWER"],
  },
  {
    id: "moyu-defense",
    category: "tower-defense",
    engine: "tower-defense",
    name: "Moyu Defense",
    cnName: "摸鱼保卫战",
    tagline: "等距3D办公室工位 · 绿植咖啡抵御KPI与老板",
    description:
      "灵感源自趣味 3D 办公室塔防 Moyu-Defense！在等距 3D 办公室工位上，AI 化身摸鱼大师，部署“绿萝盆栽 / 冰美式咖啡机 / 降噪耳机 / 带薪如厕”拦截“KPI指标 / 需求变更 / 周报 / 老板巡视”！",
    sourceRepo: "Spark-Relics/Moyu-Defense",
    sourceUrl: "https://github.com/Spark-Relics/Moyu-Defense",
    techInspiration: "等距 3D 办公室趣味塔防",
    difficulty: "中等",
    accentHex: "#10b981",
    secondaryHex: "#f59e0b",
    features: ["等距 3D 办公室场景", "社畜专属摸鱼防御塔", "KPI/甲方/老板趣味Boss", "撑到下班打卡胜利"],
    aiCapabilities: ["BUILD_TOWER", "UPGRADE_TOWER", "SELL_TOWER", "HERO_SKILL"],
  },
  {
    id: "barrens-outpost",
    category: "tower-defense",
    engine: "original",
    name: "Barrens Outpost AFK",
    cnName: "荒原哨站 · 肉鸽卡牌塔防",
    tagline: "原版无尽防御 · 单塔自动开火 · 升级三选一",
    description:
      "守住荒原上的最后一道防线。哨塔自动索敌，击杀敌人获得经验。每次升级时，OpenRouter 根据当前装甲、火力和已有模块选择强化，组合弹幕、元素与生存能力。",
    sourceRepo: "CNSleepybear/tower-defense-roguelike-afk",
    sourceUrl: "https://github.com/CNSleepybear/tower-defense-roguelike-afk",
    techInspiration: "原版 HTML5 Canvas · AI 自动选卡",
    difficulty: "中等",
    accentHex: "#eab308",
    secondaryHex: "#ef4444",
    features: ["升级三选一", "四种元素效果", "哨塔自动索敌", "无尽波次生存"],
    aiCapabilities: ["PICK_CARD"],
    decisionHint: "哨塔自动开火。每次升级才调用 OpenRouter，选卡结果和理由会显示在这里。",
  },

  // ================= SHOOTER & 3D FPS (4) =================
  {
    id: "cordon-fps",
    category: "shooter",
    engine: "fps-raycast",
    name: "Cordon 3D FPS",
    cnName: "Cordon · 警戒线 3D FPS",
    tagline: "第一人称3D程序化走廊 · 战术雷达 · 多枪械清剿",
    description:
      "灵感源自原生程序化 3D FPS 项目 Cordon。内置 60FPS 第一人称 3D 射线投射渲染器与程序化金属设施，AI 通过实时空间感知操控走位、瞄准、切换突击步枪/霰弹枪/狙击枪清剿敌军。",
    sourceRepo: "chaxus/cordon",
    sourceUrl: "https://github.com/chaxus/cordon",
    techInspiration: "程序化第一人称 3D 射线投射 FPS",
    difficulty: "硬核",
    accentHex: "#38bdf8",
    secondaryHex: "#f43f5e",
    features: ["60FPS 3D 第一人称视角", "程序化掩体走廊与雷达", "步枪/霰弹/狙击三枪切换", "AI 自动索敌与战术换弹"],
    aiCapabilities: ["ENGAGE_TARGET", "STRAFE_AND_FIRE", "RETREAT_AND_RELOAD", "SWITCH_WEAPON", "SEEK_PICKUP"],
  },
  {
    id: "enari-arena",
    category: "shooter",
    engine: "fps-raycast",
    name: "Enari Engine",
    cnName: "Enari · CS 风格 3D 竞技场",
    tagline: "沙尘风格 3D 靶场对抗 · AK/AWP/沙鹰 · 爆头判定",
    description:
      "灵感源自 CS 风格浏览器 3D 射击项目 Enari Engine。复刻经典沙尘掩体竞技场，AI 驾驶第一人称特勤干员在掩体间拉枪对决，自由切换 AK-47、AWP 狙击枪与沙鹰追求高额爆头击杀。",
    sourceRepo: "iErcann/enari-engine",
    sourceUrl: "https://github.com/iErcann/enari-engine",
    techInspiration: "CS 风格 3D 第一人称射击竞技场",
    difficulty: "硬核",
    accentHex: "#f59e0b",
    secondaryHex: "#ef4444",
    features: ["沙尘地图掩体箱布局", "AK-47 / AWP / 沙鹰武器库", "精准爆头倍率反馈", "AI 拉枪走位与弹药管理"],
    aiCapabilities: ["ENGAGE_TARGET", "STRAFE_AND_FIRE", "RETREAT_AND_RELOAD", "SWITCH_WEAPON", "SEEK_PICKUP"],
  },
  {
    id: "top-shooter",
    category: "shooter",
    engine: "top-shooter",
    name: "Top-Shooter",
    cnName: "Top-Shooter · 俯视角肉鸽射击",
    tagline: "360° 弹幕躲避 · 多武器解锁 · 巨型 Boss 波次战",
    description:
      "灵感源自俯视角肉鸽射击 Top-Shooter。AI 在 360° 竞技场内实时分析敌群包围网与弹幕轨迹，灵活风筝走位、收集经验解锁冲锋枪/散弹/等离子炮/轨道激光，并在每3波迎战巨型 Boss。",
    sourceRepo: "wanglongxiao/top-shooter",
    sourceUrl: "https://github.com/wanglongxiao/top-shooter",
    techInspiration: "俯视角 3D 风格肉鸽波次射击",
    difficulty: "中等",
    accentHex: "#a855f7",
    secondaryHex: "#22d3ee",
    features: ["360° 弹幕风筝走位", "4大武器解锁与切换", "周期性巨型弹幕 Boss", "升级强化三选一"],
    aiCapabilities: ["KITE_AND_SHOOT", "DODGE_AND_COLLECT", "FOCUS_BOSS", "SWITCH_WEAPON", "PICK_UPGRADE"],
  },
  {
    id: "doom-dungeon",
    category: "shooter",
    engine: "fps-raycast",
    name: "Game-Doom-Dungeon",
    cnName: "复古地牢 3D FPS",
    tagline: "经典 Doom 复古 3D 地牢 · 恶魔火球波次 · 血包拾取",
    description:
      "灵感源自轻量 3D 地牢射击 Game-Doom-Dungeon。在阴暗火把砖石迷宫中，AI 操控地牢战士迎战成群恶魔与火球术士，使用超级霰弹枪、等离子步枪与火箭筒轰杀怪物并主动搜寻血包与弹药。",
    sourceRepo: "Rodgervvv/game-doom-dungeon",
    sourceUrl: "https://github.com/Rodgervvv/game-doom-dungeon",
    techInspiration: "Doom 风格复古 3D 地牢射击",
    difficulty: "极难",
    accentHex: "#dc2626",
    secondaryHex: "#fb923c",
    features: ["暗黑砖石火把 3D 地牢", "多类型恶魔与远程火球", "超级霰弹/等离子/火箭筒", "AI 主动搜寻血包弹药"],
    aiCapabilities: ["ENGAGE_TARGET", "STRAFE_AND_FIRE", "RETREAT_AND_RELOAD", "SWITCH_WEAPON", "SEEK_PICKUP"],
  },
  {
    id: "star-route",
    category: "turn-based",
    engine: "turn-based",
    name: "Stellar Passage",
    cnName: "星潮航线",
    tagline: "星图导航 · 收集信标 · 限量燃料",
    description: "从母港出发，沿星图收集两枚不同的信标，再抵达远端星门。航段各有油耗，中继站只能补给一次。",
    sourceRepo: "GoalGazer / star-route",
    sourceUrl: "https://github.com/wu55246842/GoalGazer/blob/main/apps/web/games/star-route.ts",
    techInspiration: "GoalGazer 原创 · 路径规划",
    difficulty: "中等",
    accentHex: "#67e8f9", secondaryHex: "#818cf8",
    features: ["九座星站", "加权航道", "一次补给", "剩余燃料奖励"],
    aiCapabilities: ["JUMP"],
    decisionHint: "每次跃迁前，AI 读取航道、信标与剩余燃料，决定下一站。",
  },
  {
    id: "glow-garden",
    category: "turn-based",
    engine: "turn-based",
    name: "Firefly Garden",
    cnName: "萤火庭院",
    tagline: "联动花灯 · 明暗翻转 · 八步解谜",
    description: "轻触一株花会翻转它和上下左右邻花的明暗。每局从可解的花阵开始，八步内让十六朵花同时发光。",
    sourceRepo: "GoalGazer / glow-garden",
    sourceUrl: "https://github.com/wu55246842/GoalGazer/blob/main/apps/web/games/glow-garden.ts",
    techInspiration: "GoalGazer 原创 · 空间解谜",
    difficulty: "硬核",
    accentHex: "#a3e635", secondaryHex: "#10b981",
    features: ["四乘四庭院", "十字联动", "可解花阵", "步数奖励"],
    aiCapabilities: ["BLOOM"],
    decisionHint: "AI 逐步选择花格。每次决策都能看到完整的明暗分布和可选坐标。",
  },
  {
    id: "forge-duel",
    category: "turn-based",
    engine: "turn-based",
    name: "Forge Duel",
    cnName: "熔炉机甲",
    tagline: "预判攻击 · 能量管理 · 十回合决胜",
    description: "在熔炉峡谷迎战赤岩守卫。预读敌方攻势，选择速射、护盾蓄能或重炮，争取在十回合内击破守卫。",
    sourceRepo: "GoalGazer / forge-duel",
    sourceUrl: "https://github.com/wu55246842/GoalGazer/blob/main/apps/web/games/forge-duel.ts",
    techInspiration: "GoalGazer 原创 · 回合战斗",
    difficulty: "中等",
    accentHex: "#fb923c", secondaryHex: "#e11d48",
    features: ["敌方意图预告", "护盾蓄能", "重炮破防", "十回合限时"],
    aiCapabilities: ["PULSE", "GUARD", "CANNON"],
    decisionHint: "AI 按预告的敌方动作选择攻防策略，每回合选择一个动作。",
  },
  originalGame({
    id: "wind-archer", category: "sports", name: "Wind Valley", cnName: "岚谷箭场",
    tagline: "随风修正 · 五箭争环",
    description: "山谷里的风向每箭都会变化。根据距离和靶偏修正瞄点，五箭合计达到 42 环即可获胜。",
    difficulty: "简单", accentHex: "#ffcf76", secondaryHex: "#5b9dd8",
    features: ["五箭赛制", "风力变化", "落点记录"], aiCapabilities: ["SHOOT"],
    decisionHint: "AI 根据风力、靶偏与距离选择本箭的水平修正量。",
  }),
  originalGame({
    id: "neon-sprint", category: "sports", name: "Neon Sprint", cnName: "霓虹飞驰",
    tagline: "三车道 · 夜间冲刺",
    description: "在七段赛道里跑满 12 公里。绕过红车、驶上加速带，合理安排两次氮气加速。撞车两次即出局。",
    difficulty: "中等", accentHex: "#68ecff", secondaryHex: "#ec4899",
    features: ["变道超车", "加速带", "氮气冲刺"], aiCapabilities: ["DRIVE","BOOST"],
    decisionHint: "AI 在每段开始前读取路况，选择车道和加速时机。",
  }),
  originalGame({
    id: "sunrise-bakery", category: "management", name: "Sunrise Bakery", cnName: "晨光面包房",
    tagline: "每日一炉 · 六日营业",
    description: "法棍、甜圈、草莓卷每天只能烤一款。提前安排库存，六天内满足至少 16 份订单。",
    difficulty: "中等", accentHex: "#ffc67e", secondaryHex: "#fb7185",
    features: ["三种烘焙", "库存结转", "营业额计分"], aiCapabilities: ["BAKE"],
    decisionHint: "AI 比较现有库存与未来订单，决定今天烤什么。",
  }),
  originalGame({
    id: "tide-grid", category: "management", name: "Tidal Microgrid", cnName: "潮汐电站",
    tagline: "风光发电 · 海岛保供",
    description: "为海岛连续供电七天。在风电和光伏之间切换，用有限的蓄电和一次应急机会度过低发电日。",
    difficulty: "简单", accentHex: "#77efd7", secondaryHex: "#0891b2",
    features: ["七日预报", "电池储能", "应急电源"], aiCapabilities: ["WIND","SOLAR"],
    decisionHint: "AI 每天根据发电预报、用电量和蓄电余额选择电源。",
  }),
  originalGame({
    id: "rune-trials", category: "tabletop", name: "Rune Trials", cnName: "符文擂台",
    tagline: "五局三胜 · 场地加成",
    description: "五张牌各用一次。同属性场地能让弱牌反胜，强牌也可能需要留到决胜局。",
    difficulty: "中等", accentHex: "#efbaff", secondaryHex: "#a855f7",
    features: ["三种属性", "对手预告", "连胜加分"], aiCapabilities: ["CAST"],
    decisionHint: "AI 结合后续场地和对手战力，从剩余手牌中选一张。",
  }),
  originalGame({
    id: "jade-lines", category: "tabletop", name: "Jade Lines", cnName: "玉石弈境",
    tagline: "横竖夹击 · 金角双分",
    description: "青白双方轮流在四乘四棋盘上落子。夹住一行或一列敌子即可翻色，金框角落价值双倍，终局高分方获胜。",
    difficulty: "硬核", accentHex: "#89e9be", secondaryHex: "#b45309",
    features: ["自动对手", "双分角落", "翻子连击"], aiCapabilities: ["PLACE"],
    decisionHint: "AI 执青先行，每次白方回应后重新分析可落子位置。",
  }),
  upstreamGame("emoji-minesweeper", {
    category:"logic", name:"Emoji Minesweeper", cnName:"表情扫雷",
    tagline:"十乘十雷区 · 八邻域推断", difficulty:"中等",
    description:"在 100 个格子里排查 10 枚雷。AI 通过已知数字推断安全格，插旗或揭开下一格。",
    accentHex:"#c4b5fd", secondaryHex:"#a855f7", features:["原版连锁展开","标记与取消","系统表情"],
    aiCapabilities:["OPEN","FLAG"], frameHeight:"clamp(520px, 100cqw + 200px, 570px)",
    decisionHint:"每次揭开一格或切换标记。只发送已知数字与标记，不发送暗格内容。",
  }),
  upstreamGame("sudokuflow", {
    category:"logic", name:"SudokuFlow", cnName:"九宫数独",
    tagline:"经典中等难度 · 多格推理", difficulty:"硬核",
    description:"在原版九宫格上推导候选数字，检查行列冲突。AI 可一次填写多格，也能回头修正。",
    accentHex:"#93c5fd", secondaryHex:"#6366f1", features:["随机题面","冲突反馈","批量填写"],
    aiCapabilities:["FILL"], frameHeight:"clamp(550px, 100cqw + 218px, 840px)",
    decisionHint:"标准经典模式。AI 每次填写或修改 1 至 9 格，只读取公开盘面与候选数。",
  }),
  upstreamGame("classic-snake", {
    category:"arcade", name:"JavaScript Snake Game", cnName:"经典贪吃蛇",
    tagline:"原速推进 · 分段转向", difficulty:"中等",
    description:"在 20 × 30 的画布里吃到食物、延长身体。每段可走最多 12 步，撞墙或碰到身体就结束。",
    accentHex:"#67e8f9", secondaryHex:"#0d9488", features:["原版画布","速度 5","路径规划"],
    aiCapabilities:["STEER"], frameHeight:"min(710px, 150cqw + 109px)",
    decisionHint:"AI 指定一段直行的方向和长度，吃到食物即提前重新规划。支持视觉截图。",
  }),
  upstreamGame("brick-breaker", {
    category:"arcade", name:"Breakout Game", cnName:"弹球打砖块",
    tagline:"三排砖墙 · 接球反弹", difficulty:"中等",
    description:"移动挡板接住小球，击碎三排共 15 块砖。模型需根据当前方向和墙面反弹判断下一次落点。",
    accentHex:"#fb923c", secondaryHex:"#ef4444", features:["原版碰撞","挡板接球","单球挑战"],
    aiCapabilities:["PADDLE"], frameHeight:"clamp(245px, 60cqw + 72px, 448px)",
    decisionHint:"开局及小球接近挡板时，AI 选择接球位置。球飞行时不调用模型。",
  }),
  upstreamGame("four-in-row", {
    category:"tabletop", name:"Two-player Connect Four", cnName:"四子连线",
    tagline:"双人原版 · 一个模型分执两方", difficulty:"中等",
    description:"在七列棋盘里投下黑红棋子，横、竖或斜线先连成四子即获胜。双方轮流由当前模型决策。",
    accentHex:"#fda4af", secondaryHex:"#818cf8", features:["黑红交替","重力落子","连四判胜"],
    aiCapabilities:["DROP"], frameHeight:"clamp(445px, 110cqw + 60px, 648px)",
    decisionHint:"每次只决定当前一方落在哪一列。双方共用所选模型，单独接收当前局面。",
  }),
];

export function getCategoryBySlug(slug: string): GameCategory | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}

export function getGamesByCategory(slug: CategorySlug): GameDefinition[] {
  return GAMES.filter((g) => g.category === slug);
}

export function getGameById(id: string): GameDefinition | undefined {
  return GAMES.find((g) => g.id === id);
}
