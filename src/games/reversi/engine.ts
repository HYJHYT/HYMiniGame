export const SIZE = 8;
export type Player = 1 | 2;
export interface Counts {
  black: number;
  white: number;
}
const DIRECTIONS = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

// 创建标准开局，中央四子交错排列，黑棋先手。
export function createBoard(): number[] {
  const board = Array<number>(SIZE * SIZE).fill(0);
  board[27] = board[36] = 2;
  board[28] = board[35] = 1;
  return board;
}

// 返回对手的棋子颜色。
export function opponent(player: Player): Player {
  return player === 1 ? 2 : 1;
}

// 查找落子在八个方向夹住的连续对手棋子，越界、空隙均会中断夹击。
export function flipsFor(
  board: number[],
  index: number,
  player: Player,
): number[] {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= SIZE * SIZE ||
    board[index] !== 0
  )
    return [];
  const flips: number[] = [];
  for (const [dx, dy] of DIRECTIONS) {
    let x = (index % SIZE) + dx,
      y = Math.floor(index / SIZE) + dy;
    const line: number[] = [];
    while (x >= 0 && x < SIZE && y >= 0 && y < SIZE) {
      const point = y * SIZE + x;
      if (board[point] === opponent(player)) line.push(point);
      else {
        if (board[point] === player && line.length) flips.push(...line);
        break;
      }
      x += dx;
      y += dy;
    }
  }
  return flips;
}

// 汇总所有至少能翻转一颗棋子的合法落点。
export function legalMoves(board: number[], player: Player): number[] {
  const moves: number[] = [];
  for (let i = 0; i < board.length; i++)
    if (flipsFor(board, i, player).length) moves.push(i);
  return moves;
}

// 统计双方棋子数量，用于实时比分与终局判定。
export function countStones(board: number[]): Counts {
  let black = 0,
    white = 0;
  for (const cell of board) {
    if (cell === 1) black++;
    else if (cell === 2) white++;
  }
  return { black, white };
}

// 在副本上落子并翻转棋子；自动跳过无法落子的对手，双方均无着时结束。
export function playMove(board: number[], index: number, player: Player) {
  const flips = flipsFor(board, index, player);
  if (!flips.length) return null;
  const next = [...board];
  next[index] = player;
  for (const point of flips) next[point] = player;
  const other = opponent(player);
  const otherCanPlay = legalMoves(next, other).length > 0;
  const selfCanPlay = !otherCanPlay && legalMoves(next, player).length > 0;
  return {
    board: next,
    nextPlayer: otherCanPlay ? other : player,
    passed: selfCanPlay ? other : null,
    finished: !otherCanPlay && !selfCanPlay,
    flipped: flips.length,
  };
}
