import {
  COLUMNS,
  ROWS,
  dropPiece,
  findWinningLine,
  getValidColumns,
  type Player,
} from "./engine";

const CENTER_ORDER = [3, 2, 4, 1, 5, 0, 6];
const SEARCH_DEPTH = 4;
const DIRECTIONS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

// 为电脑选择一列，优先立即获胜或挡住玩家的下一手胜局。
export function chooseMove(board: number[], player: Player): number | null {
  const columns = orderedColumns(board);
  if (!columns.length) return null;

  const other = opponent(player);
  for (const column of columns) {
    const move = dropPiece(board, column, player);
    if (move?.winningLine.length) return column;
  }
  for (const column of columns) {
    const threat = dropPiece(board, column, other);
    if (threat?.winningLine.length) return column;
  }

  let bestColumn = columns[0]!;
  let bestScore = -Infinity;
  for (const column of columns) {
    const move = dropPiece(board, column, player);
    if (!move) continue;
    const score = search(
      move.board,
      other,
      SEARCH_DEPTH - 1,
      -Infinity,
      Infinity,
      player,
      move.index,
      player,
    );
    if (score > bestScore) {
      bestScore = score;
      bestColumn = column;
    }
  }
  return bestColumn;
}

// 按中心优先排列可落子列，帮助电脑尽早控制棋盘中央。
function orderedColumns(board: number[]): number[] {
  const valid = getValidColumns(board);
  const ordered: number[] = [];
  for (const column of CENTER_ORDER) {
    if (valid.includes(column)) ordered.push(column);
  }
  return ordered;
}

// 返回另一方棋子编号。
function opponent(player: Player): Player {
  return player === 1 ? 2 : 1;
}

// 使用有限深度的极大极小搜索评估候选落子，并以 alpha-beta 剪枝控制开销。
function search(
  board: number[],
  currentPlayer: Player,
  depth: number,
  alpha: number,
  beta: number,
  rootPlayer: Player,
  lastIndex: number | null,
  lastPlayer: Player | null,
): number {
  if (lastIndex !== null && lastPlayer !== null) {
    if (findWinningLine(board, lastIndex, lastPlayer).length) {
      return lastPlayer === rootPlayer ? 100000 + depth : -100000 - depth;
    }
  }

  const columns = orderedColumns(board);
  if (!columns.length) return 0;
  if (depth === 0) return evaluate(board, rootPlayer);

  const maximizing = currentPlayer === rootPlayer;
  let bestScore = maximizing ? -Infinity : Infinity;
  for (const column of columns) {
    const move = dropPiece(board, column, currentPlayer);
    if (!move) continue;
    const score = search(
      move.board,
      opponent(currentPlayer),
      depth - 1,
      alpha,
      beta,
      rootPlayer,
      move.index,
      currentPlayer,
    );
    if (maximizing) {
      bestScore = Math.max(bestScore, score);
      alpha = Math.max(alpha, bestScore);
    } else {
      bestScore = Math.min(bestScore, score);
      beta = Math.min(beta, bestScore);
    }
    if (beta <= alpha) break;
  }
  return bestScore;
}

// 汇总中心控制力及所有可形成四连的棋窗，估算当前局势分数。
function evaluate(board: number[], player: Player): number {
  const other = opponent(player);
  let score = 0;
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const piece = board[row * COLUMNS + column];
      if (piece === player) score += 3 - Math.abs(3 - column);
      else if (piece === other) score -= 3 - Math.abs(3 - column);

      for (const [rowStep, columnStep] of DIRECTIONS) {
        const endRow = row + rowStep * 3;
        const endColumn = column + columnStep * 3;
        if (
          endRow < 0 ||
          endRow >= ROWS ||
          endColumn < 0 ||
          endColumn >= COLUMNS
        )
          continue;

        let ownPieces = 0;
        let otherPieces = 0;
        for (let offset = 0; offset < 4; offset++) {
          const index =
            (row + rowStep * offset) * COLUMNS +
            column + columnStep * offset;
          if (board[index] === player) ownPieces++;
          else if (board[index] === other) otherPieces++;
        }
        score += scoreWindow(ownPieces, otherPieces);
      }
    }
  }
  return score;
}

// 根据四格棋窗中双方棋子数量加减局势分。
function scoreWindow(ownPieces: number, otherPieces: number): number {
  if (ownPieces && otherPieces) return 0;
  if (ownPieces === 3) return 80;
  if (ownPieces === 2) return 12;
  if (ownPieces === 1) return 2;
  if (otherPieces === 3) return -95;
  if (otherPieces === 2) return -14;
  if (otherPieces === 1) return -2;
  return 0;
}
