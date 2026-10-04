export const SIZE = 9;
export const MINE_COUNT = 10;
export interface Cell {
  mine: boolean;
  adjacent: number;
  open: boolean;
  flag: boolean;
}
export interface MineGame {
  cells: Cell[];
  status: "ready" | "playing" | "won" | "lost";
  exploded: number;
}
// 获取格子周围的八个有效位置，严格限制棋盘边界。
export function neighbors(index: number): number[] {
  const result: number[] = [];
  const x = index % SIZE,
    y = Math.floor(index / SIZE);
  for (let dx = -1; dx <= 1; dx++)
    for (let dy = -1; dy <= 1; dy++) {
      const nx = x + dx,
        ny = y + dy;
      if ((dx || dy) && nx >= 0 && ny >= 0 && nx < SIZE && ny < SIZE)
        result.push(ny * SIZE + nx);
    }
  return result;
}
// 先创建无雷棋盘，第一次翻开时才布雷。
export function createGame(): MineGame {
  return {
    cells: Array.from({ length: SIZE * SIZE }, () => ({
      mine: false,
      adjacent: 0,
      open: false,
      flag: false,
    })),
    status: "ready",
    exploded: -1,
  };
}
// 布雷避开首次翻开的格子及其周边，首步必定安全且可展开。
function plant(cells: Cell[], first: number): void {
  const safe = new Set([first, ...neighbors(first)]),
    pool = cells.map((_, i) => i).filter((i) => !safe.has(i));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  for (const index of pool.slice(0, MINE_COUNT)) cells[index].mine = true;
  for (let i = 0; i < cells.length; i++)
    cells[i].adjacent = neighbors(i).filter((n) => cells[n].mine).length;
}
// 翻开安全区域，使用栈展开空白格；旗子保持关闭，全部安全格打开后获胜。
export function reveal(game: MineGame, index: number): MineGame {
  if (
    !game.cells[index] ||
    game.cells[index].open ||
    game.cells[index].flag ||
    game.status === "won" ||
    game.status === "lost"
  )
    return game;
  const next: MineGame = {
    ...game,
    cells: game.cells.map((cell) => ({ ...cell })),
    status: "playing",
  };
  if (game.status === "ready") plant(next.cells, index);
  if (next.cells[index].mine) {
    next.cells[index].open = true;
    next.exploded = index;
    next.status = "lost";
    return next;
  }
  const pending = [index];
  while (pending.length) {
    const i = pending.pop()!,
      cell = next.cells[i];
    if (cell.open || cell.flag || cell.mine) continue;
    cell.open = true;
    if (!cell.adjacent) pending.push(...neighbors(i));
  }
  if (next.cells.every((cell) => cell.mine || cell.open)) next.status = "won";
  return next;
}
// 仅未翻开的格子可以插旗，旗子总数不能超过地雷数量。
export function toggleFlag(game: MineGame, index: number): MineGame {
  const cell = game.cells[index];
  if (!cell || cell.open || game.status === "won" || game.status === "lost")
    return game;
  if (!cell.flag && game.cells.filter((c) => c.flag).length >= MINE_COUNT)
    return game;
  const cells = game.cells.map((c) => ({ ...c }));
  cells[index].flag = !cell.flag;
  return { ...game, cells };
}
