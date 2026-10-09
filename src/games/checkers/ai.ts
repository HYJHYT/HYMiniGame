import {
  CELLS,
  PLAYER_ONE,
  PLAYER_ONE_GOAL,
  PLAYER_TWO,
  PLAYER_TWO_GOAL,
  getLegalMoves,
  getMoveDestinations,
  movePiece,
  type Move,
  type Player,
} from "./engine";

// 计算一个棋位到指定营地的最短六边形距离表。
function buildDistanceTable(goal: number[]): number[] {
  const distances: number[] = [];
  for (const cell of CELLS) {
    let shortest = Infinity;
    for (const goalIndex of goal) {
      const target = CELLS[goalIndex]!;
      const q = Math.abs(cell.q - target.q);
      const r = Math.abs(cell.r - target.r);
      const diagonal = Math.abs(cell.q + cell.r - target.q - target.r);
      const distance = Math.max(q, r, diagonal);
      if (distance < shortest) shortest = distance;
    }
    distances.push(shortest);
  }
  return distances;
}

const PLAYER_ONE_DISTANCES = buildDistanceTable(PLAYER_ONE_GOAL);
const PLAYER_TWO_DISTANCES = buildDistanceTable(PLAYER_TWO_GOAL);

// 评估双方棋子离目标营地的总距离，越高越有利于电脑一方。
function evaluateBoard(board: number[], player: Player): number {
  const ownDistances =
    player === PLAYER_ONE ? PLAYER_ONE_DISTANCES : PLAYER_TWO_DISTANCES;
  const otherDistances =
    player === PLAYER_ONE ? PLAYER_TWO_DISTANCES : PLAYER_ONE_DISTANCES;
  let score = 0;
  for (let index = 0; index < CELLS.length; index++) {
    if (board[index] === player) score -= ownDistances[index]!;
    else if (board[index] !== 0) score += otherDistances[index]!;
  }
  return score;
}

// 选择能推进己方棋子并保留后续跳跃机会的休闲难度走法。
export function chooseMove(board: number[], player: Player): Move | null {
  const moves = getLegalMoves(board, player);
  if (!moves.length) return null;

  let bestMove: Move | null = null;
  let bestScore = -Infinity;
  for (const move of moves) {
    const result = movePiece(board, move.from, move.to, player);
    if (!result) continue;
    if (result.winner === player) return move;

    const followUpCount = getMoveDestinations(result.board, move.to).length;
    const score = evaluateBoard(result.board, player) + followUpCount * 0.01;
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }
  return bestMove;
}
