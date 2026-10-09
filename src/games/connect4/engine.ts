export const ROWS = 6;
export const COLUMNS = 7;
export type Player = 1 | 2;

const WIN_DIRECTIONS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

// 创建六行七列的空棋盘，棋盘按从上到下的顺序保存。
export function createBoard(): number[] {
  return Array<number>(ROWS * COLUMNS).fill(0);
}

// 返回棋盘中仍有空位的列号。
export function getValidColumns(board: number[]): number[] {
  const columns: number[] = [];
  for (let column = 0; column < COLUMNS; column++) {
    if (board[column] === 0) columns.push(column);
  }
  return columns;
}

// 查找指定落子所在的四连线，返回组成连线的格子位置。
export function findWinningLine(
  board: number[],
  index: number,
  player: Player,
): number[] {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= ROWS * COLUMNS ||
    board[index] !== player
  )
    return [];

  const row = Math.floor(index / COLUMNS);
  const column = index % COLUMNS;
  for (const [rowStep, columnStep] of WIN_DIRECTIONS) {
    const line = [index];
    for (const sign of [-1, 1]) {
      let nextRow = row + rowStep * sign;
      let nextColumn = column + columnStep * sign;
      while (
        nextRow >= 0 &&
        nextRow < ROWS &&
        nextColumn >= 0 &&
        nextColumn < COLUMNS &&
        board[nextRow * COLUMNS + nextColumn] === player
      ) {
        line.push(nextRow * COLUMNS + nextColumn);
        nextRow += rowStep * sign;
        nextColumn += columnStep * sign;
      }
    }
    if (line.length >= 4) return line;
  }
  return [];
}

// 将棋子放入指定列的最低空位，并返回新棋盘及胜利连线。
export function dropPiece(
  board: number[],
  column: number,
  player: Player,
): { board: number[]; index: number; winningLine: number[] } | null {
  if (
    !Number.isInteger(column) ||
    column < 0 ||
    column >= COLUMNS ||
    board[column] !== 0
  )
    return null;

  for (let row = ROWS - 1; row >= 0; row--) {
    const index = row * COLUMNS + column;
    if (board[index] !== 0) continue;
    const nextBoard = [...board];
    nextBoard[index] = player;
    return {
      board: nextBoard,
      index,
      winningLine: findWinningLine(nextBoard, index, player),
    };
  }
  return null;
}
