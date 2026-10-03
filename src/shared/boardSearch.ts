export interface SearchGame<M> {
  moves: () => M[];
  play: (move: M) => void;
  undo: () => void;
  evaluate: () => number;
  terminal: () => number | null;
  noMoves: (ply: number) => number;
}
// 迭代加深的负极大值搜索；仅采纳完整搜索层，超时保留上一层合法结果。
export function searchBest<M>(
  game: SearchGame<M>,
  budgetMs = 650,
  maxDepth = 3,
): M | null {
  const deadline = performance.now() + budgetMs,
    timeout = Symbol("timeout");
  const initial = game.moves();
  if (!initial.length || game.terminal() !== null) return null;
  let best = initial[0];
  // 在搜索节点检查截止时间，避免复杂局面长时间占用后台线程。
  function check(): void {
    if (performance.now() >= deadline) throw timeout;
  }
  // 以当前行棋方视角评价，递归后翻转符号并使用 alpha-beta 剪枝。
  function negamax(
    depth: number,
    alpha: number,
    beta: number,
    ply: number,
  ): number {
    check();
    const terminal = game.terminal();
    if (terminal !== null) return terminal;
    const moves = game.moves();
    check();
    if (!moves.length) return game.noMoves(ply);
    // 合法走法数量作为低权重行动空间奖励，不盖过子力和将死分值。
    if (depth === 0) return game.evaluate() + Math.min(moves.length, 60) * 2;
    let value = -Infinity;
    for (const move of moves) {
      check();
      game.play(move);
      let score: number;
      try {
        score = -negamax(depth - 1, -beta, -alpha, ply + 1);
      } finally {
        game.undo();
      }
      value = Math.max(value, score);
      alpha = Math.max(alpha, score);
      if (alpha >= beta) break;
    }
    return value;
  }
  for (let depth = 1; depth <= maxDepth; depth++) {
    try {
      let candidate = best,
        score = -Infinity;
      for (const move of initial) {
        check();
        game.play(move);
        let value: number;
        try {
          value = -negamax(depth - 1, -Infinity, -score, 1);
        } finally {
          game.undo();
        }
        if (value > score) {
          score = value;
          candidate = move;
        }
      }
      best = candidate;
    } catch (error) {
      if (error !== timeout) throw error;
      break;
    }
  }
  return best;
}
