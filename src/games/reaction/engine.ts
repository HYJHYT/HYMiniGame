export const ROUNDS = 5;

export type Phase = "ready" | "waiting" | "signal" | "complete";

export interface ReactionGame {
  phase: Phase;
  round: number;
  results: number[];
  falseStarts: number;
  signalAt: number;
}

// 建立一场五轮反应测试的初始状态。
export function createGame(): ReactionGame {
  return {
    phase: "ready",
    round: 1,
    results: [],
    falseStarts: 0,
    signalAt: 0,
  };
}

// 开始等待随机信号，不改变当前轮数与已完成成绩。
export function waitForSignal(game: ReactionGame): ReactionGame {
  return game.phase === "ready" ? { ...game, phase: "waiting" } : game;
}

// 记录信号出现时间，作为本轮反应计时的起点。
export function showSignal(game: ReactionGame, now: number): ReactionGame {
  return game.phase === "waiting"
    ? { ...game, phase: "signal", signalAt: now }
    : game;
}

// 提前点击会增加误触次数，并允许玩家重试当前轮。
export function registerFalseStart(game: ReactionGame): ReactionGame {
  return game.phase === "waiting"
    ? { ...game, phase: "ready", falseStarts: game.falseStarts + 1 }
    : game;
}

// 计算本轮反应毫秒数，并推进到下一轮或完成状态。
export function recordReaction(game: ReactionGame, now: number): ReactionGame {
  if (game.phase !== "signal") return game;
  const result = Math.max(0, Math.round(now - game.signalAt));
  const results = [...game.results, result];
  return {
    ...game,
    phase: results.length >= ROUNDS ? "complete" : "ready",
    round: Math.min(ROUNDS, results.length + 1),
    results,
  };
}

// 计算已完成反应成绩的平均毫秒数。
export function averageReaction(results: number[]): number {
  if (!results.length) return 0;
  let total = 0;
  for (const result of results) total += result;
  return Math.round(total / results.length);
}
