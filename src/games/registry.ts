import { defineAsyncComponent, type Component } from "vue";
export interface Game {
  id: string;
  name: string;
  en: string;
  category: string;
  players: string;
  description: string;
  rule: string;
  color: string;
  art: string;
  component: Component;
  props?: Record<string, unknown>;
}
// 统一注册游戏；组件按需加载，新增游戏无需修改大厅。
export const games: Game[] = [
  {
    id: "chess",
    name: "国际象棋",
    en: "CHESS",
    category: "棋盘",
    players: "单人 / 双人",
    description: "六种棋子，一场步步为营的较量。",
    rule: "支持人机与本地双人，白方先手。人机模式你执白、电脑执黑，休闲难度。点击己方棋子查看合法落点，支持将军、将死、逼和、王车易位、吃过路兵，兵到达底线后可选择升变为后、车、象或马。子力不足、三次重复局面和五十回合规则自动判和。",
    color: "mint",
    art: "chess",
    component: defineAsyncComponent(() => import("./chess/ChessGame.vue")),
  },
  {
    id: "xiangqi",
    name: "中国象棋",
    en: "XIANGQI",
    category: "棋盘",
    players: "单人 / 双人",
    description: "楚河汉界，与你过上几招。",
    rule: "支持人机与本地双人，红方先手。人机模式你执红、电脑执黑，休闲难度。支持九宫、河界、蹩马腿、塞象眼、炮隔子吃棋、将帅照面和将军判定；必须应将，禁止走入被将军的局面。将死或困毙均判负。首版不裁定长将、长捉及其他竞赛和棋规则。",
    color: "sand",
    art: "xiangqi",
    component: defineAsyncComponent(() => import("./xiangqi/Xiangqi.vue")),
  },
  {
    id: "link",
    name: "连连看",
    en: "LINK MATCH",
    category: "益智",
    players: "单人",
    description: "拐个弯，把相同的小快乐连起来。",
    rule: "8×6 棋盘，共 24 对图案。选择两个相同图案，连线不能穿过其他图块，最多转两次弯，允许从棋盘外围绕行。提供提示、洗牌，无可消除配对时自动洗牌。全部消除通关；首次操作开始计时，不限时，洗牌和提示不重置用时，最佳用时保存在本地。",
    color: "sand",
    art: "link",
    component: defineAsyncComponent(() => import("./link/LinkGame.vue")),
  },
  {
    id: "reversi",
    name: "黑白棋",
    en: "REVERSI",
    category: "棋盘",
    players: "单人 / 双人",
    description: "黑白翻转之间，让局势逆转。",
    rule: "8×8 棋盘，支持人机与本地双人对战，黑棋先手。人机模式你执黑、电脑执白，切换模式将重新开局。点击提示落点，在横、竖或斜线夹住连续对手棋子即可翻转；每手必须翻子。无合法落点时自动跳过，双方都不能落子时结束，棋子多者获胜，同数为平局。",
    color: "mint",
    art: "reversi",
    component: defineAsyncComponent(() => import("./reversi/Reversi.vue")),
  },
  {
    id: "snake",
    name: "贪吃蛇",
    en: "SNAKE",
    category: "街机",
    players: "单人",
    description: "再吃一口，就打破自己的纪录。",
    rule: "支持单人模式与十关同盘闯关。前五关递增随机障碍，第六至八关增至四条电脑蛇，第九关电脑提至同速，第十关增加围堵策略；获胜解锁下一关，重试重新生成地图。方向键 / WASD 或屏幕按钮移动，空格暂停。吃食物加 10 分；撞墙、自己或其他蛇身死亡，头碰头或交换头部位置双方死亡，死蛇身体立即消失。竞赛中玩家死亡判负（同时死亡也判负），电脑全灭判胜；60 秒到时与存活电脑最高分比较，同分为平局。",
    color: "mint",
    art: "snake",
    component: defineAsyncComponent(() => import("./snake/Snake.vue")),
  },
  {
    id: "gomoku",
    name: "五子棋",
    en: "GOMOKU",
    category: "棋盘",
    players: "单人 / 双人",
    description: "方寸之间，藏着你的下一步。",
    rule: "支持人机与本地双人，黑棋先手；人机模式你执黑、电脑执白。横、竖或斜线连成至少五子即胜；采用自由规则，无禁手。",
    color: "sand",
    art: "gomoku",
    component: defineAsyncComponent(() => import("./line/LineGame.vue")),
    props: { size: 15, target: 5 },
  },
  {
    id: "go",
    name: "围棋",
    en: "GO",
    category: "棋盘",
    players: "单人 / 双人",
    description: "从一颗棋子，开始一场布局。",
    rule: "9 路围棋，支持人机与本地双人；人机模式你执黑、电脑执白，休闲棋力，死子由你确认。黑先白后，支持提子、禁自杀与简单劫。连续两次停一手结束。双方可点击死子整块标记后计分；数子法，白贴 7.5 目，共活区域请保留中立。",
    color: "lavender",
    art: "go",
    component: defineAsyncComponent(() => import("./go/GoGame.vue")),
  },
  {
    id: "memory",
    name: "记忆翻牌",
    en: "MATCH PAIRS",
    category: "益智",
    players: "单人",
    description: "翻开小惊喜，也唤醒好记性。",
    rule: "每次翻开两张牌，相同则配对成功。找齐 8 对即完成，尝试用更少的步数通关。",
    color: "peach",
    art: "memory",
    component: defineAsyncComponent(() => import("./memory/Memory.vue")),
  },
  {
    id: "tic",
    name: "井字棋",
    en: "TIC TAC TOE",
    category: "益智",
    players: "单人 / 双人",
    description: "简单三步？可没那么简单。",
    rule: "支持人机与本地双人；人机模式你执 X、电脑执 O。X 先手，横、竖或斜线连成三子即胜。",
    color: "blue",
    art: "tic",
    component: defineAsyncComponent(() => import("./line/LineGame.vue")),
    props: { size: 3, target: 3 },
  },
];
