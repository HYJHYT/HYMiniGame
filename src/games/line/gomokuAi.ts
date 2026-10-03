import { hasWon } from "./engine";
const SIZE = 15;
const DIRECTIONS = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];

// 检查某点是否还在棋盘内，避免跨行计入连子。
function inside(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < SIZE && y < SIZE;
}

// 按连续棋子的长度及两端是否开放评价攻击威胁，多个方向的威胁叠加。
function threat(board: number[], index: number, player: number): number {
  let value = 0;
  for (const [dx, dy] of DIRECTIONS) {
    let count = 1,
      open = 0;
    for (const sign of [-1, 1]) {
      let x = (index % SIZE) + dx * sign,
        y = Math.floor(index / SIZE) + dy * sign;
      while (inside(x, y) && board[y * SIZE + x] === player) {
        count++;
        x += dx * sign;
        y += dy * sign;
      }
      if (inside(x, y) && board[y * SIZE + x] === 0) open++;
    }
    if (count >= 5) value += 1000000;
    else if (open)
      value += (open === 2 ? [0, 2, 80, 1500, 30000] : [0, 1, 10, 100, 5000])[
        count
      ];
  }
  return value;
}

// 优先成五、堵五，再在已有棋子两格以内评估进攻、防守与中心位置。
export function chooseGomokuMove(
  cells: number[],
  player: number,
): number | null {
  const board = [...cells],
    empty: number[] = [],
    candidates = new Set<number>();
  for (let i = 0; i < board.length; i++) {
    if (!board[i]) {
      empty.push(i);
      continue;
    }
    if (hasWon(board, SIZE, i, 5)) return null;
    const x = i % SIZE,
      y = Math.floor(i / SIZE);
    for (let dx = -2; dx <= 2; dx++)
      for (let dy = -2; dy <= 2; dy++) {
        if (inside(x + dx, y + dy) && !board[(y + dy) * SIZE + x + dx])
          candidates.add((y + dy) * SIZE + x + dx);
      }
  }
  if (!empty.length) return null;
  if (!candidates.size) return 112;
  for (const side of [player, 3 - player])
    for (const i of empty) {
      board[i] = side;
      const won = hasWon(board, SIZE, i, 5);
      board[i] = 0;
      if (won) return i;
    }
  let best = -Infinity,
    index: number | null = null;
  for (const i of candidates) {
    const value =
      threat(board, i, player) +
      threat(board, i, 3 - player) * 1.1 -
      (Math.abs((i % SIZE) - 7) + Math.abs(Math.floor(i / SIZE) - 7));
    if (value > best) {
      best = value;
      index = i;
    }
  }
  return index;
}
