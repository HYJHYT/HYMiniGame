import type { Match3Gem } from "./engine";

export type Match3Goal =
  | { type: "score"; target: number }
  | { type: "collect"; target: number; gem: Match3Gem };

export interface Match3Level {
  moves: number;
  goal: Match3Goal;
}

// 关卡目标交替安排得分与指定宝石收集，逐步提高步数规划要求。
export const MATCH3_LEVELS: Match3Level[] = [
  { moves: 14, goal: { type: "score", target: 700 } },
  { moves: 16, goal: { type: "collect", target: 15, gem: "🍋" } },
  { moves: 16, goal: { type: "score", target: 1350 } },
  { moves: 17, goal: { type: "collect", target: 18, gem: "🍇" } },
  { moves: 17, goal: { type: "score", target: 2100 } },
  { moves: 18, goal: { type: "collect", target: 22, gem: "🥝" } },
  { moves: 18, goal: { type: "score", target: 2900 } },
  { moves: 19, goal: { type: "collect", target: 26, gem: "🫐" } },
  { moves: 19, goal: { type: "score", target: 3800 } },
  { moves: 20, goal: { type: "collect", target: 30, gem: "🍊" } },
  { moves: 21, goal: { type: "score", target: 5000 } },
  { moves: 22, goal: { type: "collect", target: 34, gem: "🍒" } },
];
