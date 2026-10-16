import type { Player } from "./engine";

// 四子棋战术关卡从每列底部向上描述棋子，红棋始终先解题。
export interface ConnectFourLevel {
  title: string;
  prompt: string;
  goal: "win" | "block";
  columns: Player[][];
  answerColumn: number;
}

// 固定终局前局面，训练一步取胜与拦截对方一步取胜。
export const CONNECT_FOUR_LEVELS: ConnectFourLevel[] = [
  {
    title: "横线先手",
    prompt: "红棋一步取胜。",
    goal: "win",
    columns: [[1], [1], [1], [], [], [], [2, 2, 2]],
    answerColumn: 3,
  },
  {
    title: "继续连线",
    prompt: "红棋一步取胜。",
    goal: "win",
    columns: [[2], [1], [1], [1], [], [], [2, 2]],
    answerColumn: 4,
  },
  {
    title: "边路进攻",
    prompt: "红棋一步取胜。",
    goal: "win",
    columns: [[2, 2], [], [], [1], [1], [1], [2]],
    answerColumn: 2,
  },
  {
    title: "竖线冲顶",
    prompt: "红棋一步取胜。",
    goal: "win",
    columns: [[2, 2, 2], [], [], [1, 1, 1], [], [], []],
    answerColumn: 3,
  },
  {
    title: "高塔连击",
    prompt: "红棋一步取胜。",
    goal: "win",
    columns: [[], [2, 2, 2], [], [], [], [1, 1, 1], []],
    answerColumn: 5,
  },
  {
    title: "守住左侧",
    prompt: "挡住黄棋下一手的横向连线。",
    goal: "block",
    columns: [[2], [2], [2], [], [], [], [1, 1, 1]],
    answerColumn: 3,
  },
  {
    title: "守住右侧",
    prompt: "挡住黄棋下一手的横向连线。",
    goal: "block",
    columns: [[1, 1, 1], [], [], [], [2], [2], [2]],
    answerColumn: 3,
  },
  {
    title: "拦截高塔",
    prompt: "挡住黄棋下一手的竖向连线。",
    goal: "block",
    columns: [[1, 1, 1], [], [], [2, 2, 2], [], [], []],
    answerColumn: 3,
  },
  {
    title: "关键一格",
    prompt: "挡住黄棋下一手的竖向连线。",
    goal: "block",
    columns: [[], [1, 1, 1], [], [], [], [2, 2, 2], []],
    answerColumn: 5,
  },
  {
    title: "中央突破",
    prompt: "红棋一步取胜。",
    goal: "win",
    columns: [[2, 2], [2], [1], [1], [1], [], []],
    answerColumn: 5,
  },
];
