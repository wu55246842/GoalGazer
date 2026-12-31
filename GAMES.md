# GoalGazer 游戏设计与验收清单

本批共 30 款双模型实时对战和 30 款单模型挑战。每个编号对应一个实际入口。原来的扫雷、数独、贪吃蛇、打砖块和四子连线退出公开目录，原地址指向同类挑战。

## 设计参考

- [boardgame.io](https://github.com/boardgameio/boardgame.io) 的规则分层。卡牌保留手牌、公共信息与结算状态，单人关卡只接受本局合法行动。
- [Phaser 3 示例](https://github.com/phaserjs/examples) 的场景组织和 [Matter.js](https://github.com/liabru/matter-js) 的碰撞示例。这里用独立时钟、确定性步进和命中反馈，比赛不依赖模型响应速度刷新。
- [0 A.D.](https://github.com/0ad/0ad) 的资源与地图控制思路。攻占节点会改变后续生产或胜利进度。

新游戏使用项目的模型适配层和原创 Canvas 实现。没有引入上述项目的代码、音乐或图像。

## 双人对战

双方各用独立模型，每次选择一种战术与一种执行方式。验收时检查对局能决胜、相同输入可回放、双方都能获胜，并核对比赛状态是否反馈到下一次决策。

|游戏|类型|玩法和胜负条件|观战重点|
|---|---|---|---|
|[胧月居合](https://goalgazer.xyz/zh/battle/ronin)|街机格斗|看准刀光格挡反击。破除架势后拔刀斩，先耗尽对手生命获胜。|架势碎裂时突进，避免在对方蓄满反击时抢攻。|
|[天台重摔](https://goalgazer.xyz/zh/battle/ringfall)|街机格斗|逼近抓投，靠连击把对手打下逐渐塌陷的屋顶。|检查脚下的安全距离，蓄力重投可以反转边缘危机。|
|[雷脉过载](https://goalgazer.xyz/zh/battle/volt)|街机格斗|近身攻击叠加电荷，适时引爆或用格挡放电，击倒对手。|多次轻击后转重拳引爆比一味抢攻更有效。|
|[焚心擂台](https://goalgazer.xyz/zh/battle/ember)|街机格斗|压制敌人并避开移动的熔岩喷口，受灼烧时格挡可灭火。|观察下个喷口的位置，踢退可以把对手送进火中。|
|[残影双生](https://goalgazer.xyz/zh/battle/echo-fist)|街机格斗|影子延迟复现上一招，利用跳击与分身夹击击倒对手。|预判影子出招，防住第一击后立即换位。|
|[星象牌阵](https://goalgazer.xyz/zh/battle/oracle)|卡牌策略|轮转星象强化同色牌，争夺三枚星印，抢先集齐获胜。|星象切换前保留高点数同色牌。|
|[猩红契约](https://goalgazer.xyz/zh/battle/blood-deck)|卡牌策略|下注生命换取倍攻，以护盾和汲取牌将敌方生命耗尽。|生命低时用吸血牌反攻，警惕押注带来的自损。|
|[灯市暗拍](https://goalgazer.xyz/zh/battle/lantern)|卡牌策略|用手牌和有限金币竞标宝物，先累计十二点声望。|低价值拍品可以放弃，节约硬币抢下一轮。|
|[铸魂工坊](https://goalgazer.xyz/zh/battle/forge-cards)|卡牌策略|拼接三种符文锻造圣物，抢先完成三次锻造。|缺少一种材料时保留万能牌，抢先完成配方。|
|[凛冬王座](https://goalgazer.xyz/zh/battle/frost-deck)|卡牌策略|布置三路部队，季节结算时控制多数战线，先赢三季。|把强牌放到接近翻盘的一路，避免过量防守。|
|[群岛远征](https://goalgazer.xyz/zh/battle/archipelago)|据点战略|沿航线派出舰队攻取中立岛屿，夺取敌方母港。|占领中继岛可以缩短战舰航程。|
|[日轮圣殿](https://goalgazer.xyz/zh/battle/sunspire)|据点战略|控制中央圣殿积累能量，先充满圣杯，或攻破对方主城。|争夺中央时不要耗尽主城守军。|
|[铁道围城](https://goalgazer.xyz/zh/battle/rail-war)|据点战略|占领铁路枢纽，调动装甲列车护送补给，先运达四批。|补给出发前集中火力夺取接收站。|
|[孢子边境](https://goalgazer.xyz/zh/battle/blight)|据点战略|沿菌丝扩张，隔离感染节点，在腐蚀中先占领五座巢穴。|避开感染最深的巢穴，转攻侧翼。|
|[雷暴电网](https://goalgazer.xyz/zh/battle/stormgrid)|据点战略|占领电站为轨道炮储能，通过跨区放电摧毁敌方核心。|放电前抢下发电站，缩短下一炮的等待。|
|[浮城炮战](https://goalgazer.xyz/zh/battle/skykeep)|弹道炮战|计算风与重力，轰穿浮空要塞的装甲并摧毁核心。|先打穿护甲，再让破片在核心附近炸开。|
|[陨星截击](https://goalgazer.xyz/zh/battle/comet)|弹道炮战|争抢下坠的能量晶体。先击碎五个目标。|靠近地平线的晶体停留时间很短，优先选择快弹。|
|[雪岭迫击](https://goalgazer.xyz/zh/battle/ridge)|弹道炮战|击毁敌方三座分散的山脊炮位，越过不断削低的掩体。|高抛绕过掩体，重弹可以削低山脊。|
|[潮汐舰炮](https://goalgazer.xyz/zh/battle/tideguns)|弹道炮战|预判敌舰起伏与航速，调整火炮提前量，击沉旗舰。|浪峰前瞄准下一段航迹而非当前位置。|
|[极光拦截](https://goalgazer.xyz/zh/battle/bastion)|弹道炮战|在炮击与点防御间分配能量，拦截来弹并摧毁敌方穹顶。|观察敌军弹幕密度后再决定防御投入。|
|[云隼空战](https://goalgazer.xyz/zh/battle/kite)|空海追逐|驾驶战机抢占敌机尾部，规避追踪弹，率先击落敌机。|急转能甩开追踪弹，但会失去速度。|
|[深潜遗迹](https://goalgazer.xyz/zh/battle/vault)|空海追逐|在深海回收四枚珍珠，鱼雷命中会击落携带的珍珠。|带着珍珠时缩短回基地的路线。|
|[耀斑猎场](https://goalgazer.xyz/zh/battle/corona)|空海追逐|绕恒星引力飞行，利用弯曲弹道击毁敌舰。|预判恒星引力，绕到对手侧翼。|
|[蜂群母舰](https://goalgazer.xyz/zh/battle/swarm)|空海追逐|部署护航无人机群，打穿敌方编队，摧毁母舰。|绕开无人机正面防线再齐射。|
|[霓光夺冠](https://goalgazer.xyz/zh/battle/crown)|空海追逐|追上移动王冠并保持占有，累计二十秒获胜。|持有王冠时尽量远离交火中心。|
|[落日排球](https://goalgazer.xyz/zh/battle/beach)|球场竞技|预判抛物线起跳，扣球落进对方半场，先得五分。|根据对手的前后站位决定吊球还是扣杀。|
|[街头抛投](https://goalgazer.xyz/zh/battle/hoops)|球场竞技|带球越过防守，投篮穿过对方篮筐，先得六分。|远投躲开抢断，近投提高命中。|
|[弧光网球](https://goalgazer.xyz/zh/battle/curve)|球场竞技|给球施加弧线和旋转，迫使对方漏接，先赢五球。|逆向旋转可以使击球在末段突然折向。|
|[弹珠攻防](https://goalgazer.xyz/zh/battle/pinrush)|球场竞技|用撞针加速弹珠，利用弹力钉反弹破门，先入四球。|借弹力钉变向，封住中路的直线球。|
|[棱镜攻城](https://goalgazer.xyz/zh/battle/breaker)|球场竞技|用折射球击穿对方的晶墙，率先打碎六块水晶。|封锁尚未破损的水晶，找角度让球穿过球拍。|

## 单人挑战

单个模型根据公开状态、可选操作和剩余机会进行规划。验收需要能开局、能执行、可重置，有可复现的通关路线，并在终局停止请求。

|游戏|类型|目标|策略|
|---|---|---|---|
|[冰镜迷宫](https://goalgazer.xyz/zh/play/frost-path)|logic|滑行直到撞墙，收齐三枚水晶后抵达出口。|倒推终点前可停靠的墙面。|
|[月港推箱](https://goalgazer.xyz/zh/play/cargo)|logic|绕到货箱背后，将两箱推进发光货位。|预留绕箱通道，货箱不能拉回。|
|[雾海灯塔](https://goalgazer.xyz/zh/play/beacon)|logic|转动反射镜，把光束引向偏远的灯塔。|先跟踪第一处偏离目标的反射。|
|[宝石矿脉](https://goalgazer.xyz/zh/play/quarry)|logic|点击成组矿石让上方坠落，连出大组达到目标分数。|先消除隔开的杂色矿石。|
|[机械密钥](https://goalgazer.xyz/zh/play/locksmith)|logic|拨动互锁齿轮让所有指针朝上，一个齿轮会带动相邻指针。|一次检查两个相邻指针的差值。|
|[莲池跃迁](https://goalgazer.xyz/zh/play/lotus)|tabletop|跳过相邻棋子并移除它，只留一颗棋子。|别让边角的棋子失去跳板。|
|[骑士星图](https://goalgazer.xyz/zh/play/knight)|tabletop|用骑士步穿越星图，不得重访，点亮全部星座。|优先照顾后续出路最少的星。|
|[琉璃拼合](https://goalgazer.xyz/zh/play/mosaic)|tabletop|滑动合并相同数字的琉璃方块，合出 128。|把最高等级的玻璃固定在角落。|
|[光谱染坊](https://goalgazer.xyz/zh/play/spectrum)|tabletop|从左上角扩散染色，在步数内统一棋盘。|选择能打开下一个大区域的颜色。|
|[浮雕遗迹](https://goalgazer.xyz/zh/play/tiles)|tabletop|移动空格将石板拼回原来顺序。|先把第一行还原。|
|[飞跃天际](https://goalgazer.xyz/zh/play/railjump)|arcade|在摩天楼间加速、跳跃和俯冲，穿越十座屋顶。|注意每次落地的剩余速度。|
|[珊瑚潜行](https://goalgazer.xyz/zh/play/reef)|arcade|穿越水流和礁石，收集氧气瓶抵达深海站。|当心洋流将潜艇推到礁石上。|
|[彗星快递](https://goalgazer.xyz/zh/play/meteor)|arcade|穿越陨石带，规划航道回收六份货物。|对照下一排陨石调整航道。|
|[游龙灯会](https://goalgazer.xyz/zh/play/dragon)|arcade|舞龙收集六盏灯，龙身会增长，避开烟花和尾巴。|给尾巴留出回旋空间。|
|[重力列车](https://goalgazer.xyz/zh/play/gravity)|arcade|切换重力让列车沿顶轨和底轨穿越带电隧道。|剩余电量决定下一次翻转。|
|[绿洲商队](https://goalgazer.xyz/zh/play/oasis)|management|沿沙海驿站买卖香料，保留饮水并赚够旅费。|对照未来价格和剩余载重。|
|[潮间渔场](https://goalgazer.xyz/zh/play/reef-farm)|management|在繁殖与收获间平衡，让鱼群存活并完成订单。|保留繁殖群比一次捕光更有价值。|
|[蒸汽锻炉](https://goalgazer.xyz/zh/play/foundry)|management|交替采矿、熔炼和冷却，避免过热并交付合金。|连续熔炼前准备冷却。|
|[云上果园](https://goalgazer.xyz/zh/play/orchard)|management|预测降雨，灌溉、种植和采收果树，完成丰收目标。|雨天节约水箱容量。|
|[月面基地](https://goalgazer.xyz/zh/play/luna)|management|用太阳能维护供氧，建造四座月面居住舱。|人口增长前确保能源储备。|
|[寒潮哨兵](https://goalgazer.xyz/zh/play/icewatch)|tower-defense|分配弩塔和冰冻技能抵御三路兽潮，守住十三轮。|预判最早抵达的一路。|
|[天穹防线](https://goalgazer.xyz/zh/play/skyshield)|tower-defense|优先拦截即将落地的火箭，利用连锁爆炸保护城市。|等导弹靠拢时引爆。|
|[深矿护运](https://goalgazer.xyz/zh/play/deep-mine)|tower-defense|保护移动矿车，修复损伤或呼叫火力压制前方伏兵。|提前清除高伤害路段。|
|[荒星虫巢](https://goalgazer.xyz/zh/play/nest)|shooter|在无人区清理繁殖虫巢，管理弹药和敌人逼近的距离。|先打母巢还是清理近身虫群取决于剩余护盾。|
|[极夜狙击](https://goalgazer.xyz/zh/play/sentinel)|shooter|利用有限弹匣追踪移动无人机，优先射击即将逃离的目标。|注意无人机速度和装填空档。|
|[冰河旋壶](https://goalgazer.xyz/zh/play/curling)|sports|选择力度和旋向，将冰壶滑进得分圈，撞开障碍。|碰撞会改变已经停稳的壶的位置。|
|[峡谷高尔夫](https://goalgazer.xyz/zh/play/canyon)|sports|沿起伏峡谷切换球杆，避开沙坑和水塘，推杆入洞。|最后一杆前先计算落点与旗杆距离。|
|[星轨保龄](https://goalgazer.xyz/zh/play/bowling)|sports|调整出手位置和角度，累计击倒十八个球瓶。|瞄准头瓶侧面制造连锁倒瓶。|
|[月湾着陆](https://goalgazer.xyz/zh/play/lander)|turn-based|用有限燃料抵消重力和横风，将登陆舱平稳降落。|最后两次减速要留足燃料。|
|[古塔探险](https://goalgazer.xyz/zh/play/ruins)|turn-based|选路深入古塔，平衡药剂、护盾和钥匙，打开宝库。|遇到精英前先获得护盾。|

## 验收方式

在 `apps/web` 下运行以下命令。

- `node studio/verify.mjs` 为每款对战检查 12 × 12 种固定组合和两种开局，再用 36 组固定及变化战术检查分胜负与数值有效性。额外检查卡牌镜像发牌的胜负。模拟的 18,000 帧上限仅用于发现僵局，线上比赛没有倒计时。
- `node studio/solve.mjs` 重放 30 款单人游戏的合法动作，检查胜利条件。解法只用于测试，打包时不加载。
- `node studio/preview.mjs` 用 Chromium 绘制游戏实景预览。
- 构建后运行 `npm test -- studio.spec.ts battle.spec.ts` 检查实际网页、操作和双模型接口。模拟回复仅验证协议，不能证明真实模型的决策水平。
