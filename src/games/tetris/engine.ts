export const WIDTH = 10,
  HEIGHT = 20;
export const SHAPES: number[][][] = [
  [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  [
    [2, 2],
    [2, 2],
  ],
  [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0],
  ],
  [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0],
  ],
  [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0],
  ],
  [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0],
  ],
  [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0],
  ],
];
export interface Falling {
  shape: number[][];
  x: number;
  y: number;
  kind: number;
}
export interface TetrisState {
  board: number[];
  active: Falling;
  queue: number[];
  score: number;
  lines: number;
  over: boolean;
}
// 七袋随机生成器，每批七种方块各出现一次。
export function bag(): number[] {
  const values = [0, 1, 2, 3, 4, 5, 6];
  for (let i = 6; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}
// 在棋盘顶部中央生成方块，允许部分格子暂时位于可见区上方。
function falling(kind: number): Falling {
  return {
    kind,
    shape: SHAPES[kind].map((row) => [...row]),
    x: Math.floor((WIDTH - SHAPES[kind].length) / 2),
    y: -1,
  };
}
// 创建新局和预生成队列，清空分数、消行及失败状态。
export function createGame(): TetrisState {
  const queue = bag();
  const active = falling(queue.shift()!);
  return {
    board: Array(WIDTH * HEIGHT).fill(0),
    active,
    queue: [...queue, ...bag()],
    score: 0,
    lines: 0,
    over: false,
  };
}
// 返回方块非空格子的棋盘坐标，统一供碰撞与绘制使用。
export function blocks(
  piece: Falling,
): { x: number; y: number; value: number }[] {
  const result: { x: number; y: number; value: number }[] = [];
  piece.shape.forEach((row, y) =>
    row.forEach((value, x) => {
      if (value) result.push({ x: piece.x + x, y: piece.y + y, value });
    }),
  );
  return result;
}
// 上方隐藏格可暂时存在，左右边界、底部和已落地方块均阻止移动。
export function fits(board: number[], piece: Falling): boolean {
  return blocks(piece).every(
    (p) =>
      p.x >= 0 &&
      p.x < WIDTH &&
      p.y < HEIGHT &&
      (p.y < 0 || !board[p.y * WIDTH + p.x]),
  );
}
// 平移活动方块，非法移动保持原状态。
export function shift(state: TetrisState, dx: number): TetrisState {
  if (state.over) return state;
  const active = { ...state.active, x: state.active.x + dx };
  return fits(state.board, active) ? { ...state, active } : state;
}
// 顺时针旋转，尝试少量水平和向上修正，提供休闲玩法的贴墙旋转。
export function rotate(state: TetrisState): TetrisState {
  if (state.over) return state;
  const old = state.active.shape,
    n = old.length;
  const shape = Array.from({ length: n }, (_, y) =>
    Array.from({ length: n }, (_, x) => old[n - 1 - x][y]),
  );
  for (const [dx, dy] of [
    [0, 0],
    [-1, 0],
    [1, 0],
    [-2, 0],
    [2, 0],
    [0, -1],
    [0, -2],
  ]) {
    const active = {
      ...state.active,
      shape,
      x: state.active.x + dx,
      y: state.active.y + dy,
    };
    if (fits(state.board, active)) return { ...state, active };
  }
  return state;
}
// 等级每消除十行提升一级，计分倍率取消行前等级。
export function level(state: TetrisState): number {
  return Math.floor(state.lines / 10) + 1;
}
// 下落间隔随等级缩短，保留最低 100ms 间隔。
export function gravityMs(state: TetrisState): number {
  return Math.max(100, 800 - (level(state) - 1) * 65);
}
// 固定方块、统一消除满行、更新分数并生成下一个；顶出时结束。
function lock(state: TetrisState): TetrisState {
  const occupied = blocks(state.active);
  if (occupied.some((p) => p.y < 0)) return { ...state, over: true };
  const board = [...state.board];
  for (const p of occupied) board[p.y * WIDTH + p.x] = p.value;
  const rows: number[][] = [];
  for (let y = 0; y < HEIGHT; y++)
    rows.push(board.slice(y * WIDTH, (y + 1) * WIDTH));
  const kept = rows.filter((row) => row.some((value) => !value)),
    cleared = HEIGHT - kept.length;
  while (kept.length < HEIGHT) kept.unshift(Array(WIDTH).fill(0));
  const queue = [...state.queue],
    active = falling(queue.shift()!);
  if (queue.length < 7) queue.push(...bag());
  const next = kept.flat();
  return {
    ...state,
    board: next,
    active,
    queue,
    lines: state.lines + cleared,
    score: state.score + [0, 100, 300, 500, 800][cleared] * level(state),
    over: !fits(next, active),
  };
}
// 重力和软降共享碰撞逻辑；手动软降每格额外获得一分。
export function descend(state: TetrisState, soft = false): TetrisState {
  if (state.over) return state;
  const active = { ...state.active, y: state.active.y + 1 };
  return fits(state.board, active)
    ? { ...state, active, score: state.score + (soft ? 1 : 0) }
    : lock(state);
}
// 计算不会穿过堆积方块的最终落点，供落点预览和硬降共用。
export function landing(state: TetrisState): Falling {
  let active = state.active;
  while (fits(state.board, { ...active, y: active.y + 1 }))
    active = { ...active, y: active.y + 1 };
  return active;
}
// 空格硬降立即固定方块，每下降一格额外获得两分。
export function hardDrop(state: TetrisState): TetrisState {
  if (state.over) return state;
  const active = landing(state);
  return lock({
    ...state,
    active,
    score: state.score + (active.y - state.active.y) * 2,
  });
}
