export const COLS = 8;
export const ROWS = 6;
export interface Point {
  x: number;
  y: number;
}
const DIRECTIONS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

// 将格子索引转换为带一圈空白边界的坐标，外围用于绕行。
export function position(index: number, cols: number = COLS): Point {
  return { x: (index % cols) + 1, y: Math.floor(index / cols) + 1 };
}

// 按位置、方向、转弯次数搜索路径，最多转弯两次且不能穿过其他图块。
export function connection(
  board: number[],
  from: number,
  to: number,
  cols: number = COLS,
  rows: number = ROWS,
): Point[] | null {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= cols * rows ||
    to >= cols * rows ||
    board.length !== cols * rows ||
    !board[from] ||
    !board[to]
  )
    return null;
  const start = position(from, cols),
    end = position(to, cols);
  const queue = [{ ...start, direction: -1, turns: 0, path: [start] }],
    seen = new Map<string, number>();
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    for (let d = 0; d < 4; d++) {
      const turns =
        current.turns +
        (current.direction === -1 || current.direction === d ? 0 : 1);
      if (turns > 2) continue;
      const x = current.x + DIRECTIONS[d][0],
        y = current.y + DIRECTIONS[d][1];
      if (x < 0 || y < 0 || x > cols + 1 || y > rows + 1) continue;
      const path = [...current.path, { x, y }];
      if (x === end.x && y === end.y) return path;
      if (
        x >= 1 &&
        x <= cols &&
        y >= 1 &&
        y <= rows &&
        board[(y - 1) * cols + x - 1]
      )
        continue;
      const key = `${x},${y},${d}`;
      if ((seen.get(key) ?? Infinity) <= turns) continue;
      seen.set(key, turns);
      queue.push({ x, y, direction: d, turns, path });
    }
  }
  return null;
}
// 仅相同图案可以配对，几何连线规则由公共路径函数负责。
export function findPath(
  board: number[],
  from: number,
  to: number,
  cols: number = COLS,
  rows: number = ROWS,
): Point[] | null {
  return board[from] && board[from] === board[to]
    ? connection(board, from, to, cols, rows)
    : null;
}
// 查找一对当前可消除的图块，用于提示与死局判断。
export function findPair(
  board: number[],
  cols: number = COLS,
  rows: number = ROWS,
): [number, number] | null {
  for (let i = 0; i < board.length; i++)
    if (board[i])
      for (let j = i + 1; j < board.length; j++)
        if (board[i] === board[j] && connection(board, i, j, cols, rows))
          return [i, j];
  return null;
}
// 仅打乱剩余图块，保留空位及图案数量；随机重试后使用确定性修复保证至少一对可消除。
export function shuffleBoard(
  board: number[],
  cols: number = COLS,
  rows: number = ROWS,
): number[] {
  const indices: number[] = [],
    values: number[] = [];
  for (let i = 0; i < board.length; i++)
    if (board[i]) {
      indices.push(i);
      values.push(board[i]);
    }
  if (!values.length) return [...board];
  let next = [...board];
  for (let attempt = 0; attempt < 16; attempt++) {
    for (let i = values.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
    indices.forEach((index, i) => {
      /* 将图案写回原有非空格。 */ next[index] = values[i];
    });
    if (findPair(next, cols, rows)) return next;
  }
  for (let a = 0; a < indices.length; a++)
    for (let b = a + 1; b < indices.length; b++) {
      const i = indices[a],
        j = indices[b];
      if (!connection(next, i, j, cols, rows)) continue;
      const partner = indices.find(
        (index) => index !== i && next[index] === next[i],
      );
      if (partner !== undefined) {
        [next[j], next[partner]] = [next[partner], next[j]];
        return next;
      }
    }
  throw new Error("棋盘图案必须成对出现");
}
// 每种图案生成四张，洗牌后确保初始盘面至少有一对可消除图块。
export function createBoard(cols: number = COLS, rows: number = ROWS): number[] {
  const cellCount = cols * rows;
  if (
    !Number.isInteger(cols) ||
    !Number.isInteger(rows) ||
    cols < 2 ||
    rows < 2 ||
    cellCount > COLS * ROWS ||
    cellCount % 4 !== 0
  )
    throw new RangeError("连连看棋盘必须至少有四格且格数为四的倍数");
  return shuffleBoard(
    Array.from({ length: cellCount }, (_, i) => Math.floor(i / 4) + 1),
    cols,
    rows,
  );
}
