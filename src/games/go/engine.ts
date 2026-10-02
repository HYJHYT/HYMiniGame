export const SIZE = 9;
// 获取棋盘内上下左右的相邻交叉点。
export function neighbors(i: number): number[] {
  const x = i % SIZE,
    y = Math.floor(i / SIZE);
  return [
    x > 0 ? i - 1 : -1,
    x < SIZE - 1 ? i + 1 : -1,
    y > 0 ? i - SIZE : -1,
    y < SIZE - 1 ? i + SIZE : -1,
  ].filter((n) => n >= 0);
}
// 搜索一整块棋及其所有气。
export function group(
  board: number[],
  start: number,
): { stones: number[]; liberties: Set<number> } {
  const stones = new Set<number>(),
    liberties = new Set<number>(),
    pending = [start],
    color = board[start];
  while (pending.length) {
    const i = pending.pop()!;
    if (stones.has(i)) continue;
    stones.add(i);
    for (const n of neighbors(i)) {
      if (!board[n]) liberties.add(n);
      else if (board[n] === color && !stones.has(n)) pending.push(n);
    }
  }
  return { stones: [...stones], liberties };
}
// 在副本上尝试落子，拒绝自杀及恢复上一手之前局面的简单劫。
export function place(
  board: number[],
  index: number,
  player: number,
  previous: string,
): { board?: number[]; captured: number; error?: string } {
  if (index < 0 || index >= SIZE ** 2 || board[index])
    return { captured: 0, error: "这里已有棋子，请选择空位" };
  const next = [...board];
  next[index] = player;
  let captured = 0;
  for (const n of neighbors(index)) {
    if (next[n] === 3 - player) {
      const block = group(next, n);
      if (!block.liberties.size) {
        captured += block.stones.length;
        for (const stone of block.stones) next[stone] = 0;
      }
    }
  }
  if (!group(next, index).liberties.size)
    return { captured: 0, error: "禁自杀：这手棋没有气" };
  if (next.join(",") === previous)
    return { captured: 0, error: "打劫：不能立即回提，请先在别处落子" };
  return { board: next, captured };
}
// 数子法：棋子与仅邻接单一颜色的空点计入面积，白贴 7.5 目。
export function score(board: number[]): { black: number; white: number } {
  let black = board.filter((x) => x === 1).length,
    white = board.filter((x) => x === 2).length + 7.5;
  const visited = new Set<number>();
  for (let i = 0; i < board.length; i++) {
    if (board[i] || visited.has(i)) continue;
    const pending = [i],
      area = new Set<number>(),
      borders = new Set<number>();
    while (pending.length) {
      const point = pending.pop()!;
      if (area.has(point)) continue;
      area.add(point);
      visited.add(point);
      for (const n of neighbors(point)) {
        if (board[n]) borders.add(board[n]!);
        else if (!area.has(n)) pending.push(n);
      }
    }
    if (borders.size === 1) {
      if (borders.has(1)) black += area.size;
      else white += area.size;
    }
  }
  return { black, white };
}
