import { hasWon } from "./engine";

// 穷举后续棋局，双方都选择最优结果；深度用于优先快赢、推迟失败。
function minimax(
  board: number[],
  turn: number,
  computer: number,
  depth: number,
): number {
  for (let i = 0; i < 9; i++) {
    if (board[i] && hasWon(board, 3, i, 3))
      return board[i] === computer ? 10 - depth : depth - 10;
  }
  if (board.every(Boolean)) return 0;
  let best = turn === computer ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (board[i]) continue;
    board[i] = turn;
    const value = minimax(board, 3 - turn, computer, depth + 1);
    board[i] = 0;
    best = turn === computer ? Math.max(best, value) : Math.min(best, value);
  }
  return best;
}

// 在副本中计算最佳落点，已结束的棋局不再落子。
export function chooseTicMove(cells: number[], player: number): number | null {
  for (let i = 0; i < 9; i++)
    if (cells[i] && hasWon(cells, 3, i, 3)) return null;
  const board = [...cells];
  let best = -Infinity,
    index: number | null = null;
  for (let i = 0; i < 9; i++) {
    if (board[i]) continue;
    board[i] = player;
    const value = minimax(board, 3 - player, player, 1);
    board[i] = 0;
    if (value > best) {
      best = value;
      index = i;
    }
  }
  return index;
}
