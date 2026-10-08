import { createTetrominoBag, SHAPES } from "../../shared/tetrominoes";

export const WIDTH = 10,
  HEIGHT = 18,
  PLATFORM_START = 2,
  PLATFORM_END = 7,
  COLLAPSE_LIMIT = 0.88;

export type TowerEndReason = "collapse" | "lives" | "top";

export interface FallingPiece {
  shape: number[][];
  x: number;
  y: number;
  kind: number;
}

export interface TowerState {
  board: number[];
  active: FallingPiece | null;
  queue: number[];
  lives: number;
  placed: number;
  over: boolean;
  reason?: TowerEndReason;
}

export interface TowerMetrics {
  height: number;
  center: number;
  outsideRatio: number;
}

// 按平台中央生成新局，并发出第一块下落方块。
export function createTowerGame(): TowerState {
  return dealNext({
    board: Array(WIDTH * HEIGHT).fill(0),
    active: null,
    queue: createTetrominoBag(),
    lives: 3,
    placed: 0,
    over: false,
  });
}

// 按共享形状数据复制一块方块，避免旋转时改动公共模板。
function createPiece(kind: number): FallingPiece {
  const shape: number[][] = [];
  for (const row of SHAPES[kind]) shape.push([...row]);
  return {
    kind,
    shape,
    x: Math.floor((WIDTH - shape.length) / 2),
    y: HEIGHT - shape.length,
  };
}

// 将方块矩阵转换为棋盘上的实际格子坐标。
export function blocks(piece: FallingPiece): { x: number; y: number; value: number }[] {
  const result: { x: number; y: number; value: number }[] = [];
  for (let row = 0; row < piece.shape.length; row++) {
    for (let column = 0; column < piece.shape[row].length; column++) {
      const value = piece.shape[row][column];
      if (value) {
        result.push({
          x: piece.x + column,
          y: piece.y + piece.shape.length - 1 - row,
          value,
        });
      }
    }
  }
  return result;
}

// 检查方块是否在棋盘内且没有穿入已落定的塔身。
export function fits(board: number[], piece: FallingPiece): boolean {
  const occupied = blocks(piece);
  for (const cell of occupied) {
    if (cell.x < 0 || cell.x >= WIDTH || cell.y >= HEIGHT) return false;
    if (cell.y >= 0 && board[cell.y * WIDTH + cell.x]) return false;
  }
  return true;
}

// 判断方块是否已接触平台或塔身，接触后整块固定。
function touchesSupport(board: number[], piece: FallingPiece): boolean {
  for (const cell of blocks(piece)) {
    if (
      cell.y === 0 &&
      cell.x >= PLATFORM_START &&
      cell.x <= PLATFORM_END
    ) {
      return true;
    }
    if (cell.y > 0 && board[(cell.y - 1) * WIDTH + cell.x]) return true;
  }
  return false;
}

// 统计塔高、加权重心以及平台外悬出的方块比例。
export function towerMetrics(board: number[]): TowerMetrics {
  let height = 0;
  let weightedCenter = 0;
  let totalWeight = 0;
  let outside = 0;
  let occupied = 0;
  const platformCenter = (PLATFORM_START + PLATFORM_END + 1) / 2;

  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      if (!board[y * WIDTH + x]) continue;
      const weight = 1 + y / HEIGHT;
      height = Math.max(height, y + 1);
      weightedCenter += (x + 0.5) * weight;
      totalWeight += weight;
      occupied++;
      if (x < PLATFORM_START || x > PLATFORM_END) outside++;
    }
  }

  return {
    height,
    center: totalWeight ? weightedCenter / totalWeight : platformCenter,
    outsideRatio: occupied ? outside / occupied : 0,
  };
}

// 依据塔高、重心偏移和平台外悬出比例计算稳定度风险。
export function instability(state: TowerState): number {
  const metrics = towerMetrics(state.board);
  const platformCenter = (PLATFORM_START + PLATFORM_END + 1) / 2;
  const halfPlatform = (PLATFORM_END - PLATFORM_START + 1) / 2;
  const balance = Math.min(
    1,
    Math.abs(metrics.center - platformCenter) / halfPlatform,
  );
  return Math.min(
    1,
    (metrics.height / HEIGHT) * 0.42 + balance * 0.62 + metrics.outsideRatio * 0.3,
  );
}

// 返回当前塔高，供得分和本地最高纪录共用。
export function towerHeight(board: number[]): number {
  return towerMetrics(board).height;
}

// 从随机袋取下一块，并在方块袋不足时补入新的一袋。
function dealNext(state: TowerState): TowerState {
  const queue = state.queue.length ? [...state.queue] : createTetrominoBag();
  const kind = queue.shift()!;
  if (queue.length < 7) queue.push(...createTetrominoBag());
  const active = createPiece(kind);
  const next = { ...state, active, queue };
  return fits(next.board, active)
    ? next
    : { ...next, active, over: true, reason: "top" };
}

// 固定当前方块、更新塔身并检查倾倒或顶部碰撞。
function lockPiece(state: TowerState): TowerState {
  if (!state.active) return state;
  const board = [...state.board];
  for (const cell of blocks(state.active)) {
    if (cell.y >= 0) board[cell.y * WIDTH + cell.x] = cell.value;
  }

  const settled: TowerState = {
    ...state,
    board,
    active: null,
    placed: state.placed + 1,
  };
  if (instability(settled) >= COLLAPSE_LIMIT) {
    return { ...settled, over: true, reason: "collapse" };
  }
  return dealNext(settled);
}

// 方块完全错过平台和塔身时扣除一格生命并发出下一块。
function missPiece(state: TowerState): TowerState {
  const lives = state.lives - 1;
  const missed = { ...state, active: null, lives };
  if (lives <= 0) return { ...missed, over: true, reason: "lives" };
  return dealNext(missed);
}

// 按指定列数移动当前方块，非法位置保持原状态。
export function movePiece(state: TowerState, dx: number): TowerState {
  if (state.over || !state.active) return state;
  const active = { ...state.active, x: state.active.x + dx };
  return fits(state.board, active) ? { ...state, active } : state;
}

// 顺时针旋转方块，并尝试小幅侧移以避开边缘碰撞。
export function rotatePiece(state: TowerState): TowerState {
  if (state.over || !state.active) return state;
  const old = state.active.shape;
  const size = old.length;
  const shape: number[][] = [];
  for (let row = 0; row < size; row++) {
    const nextRow: number[] = [];
    for (let column = 0; column < size; column++) {
      nextRow.push(old[size - 1 - column][row]);
    }
    shape.push(nextRow);
  }

  for (const offset of [0, -1, 1, -2, 2]) {
    const active = { ...state.active, shape, x: state.active.x + offset };
    if (fits(state.board, active)) return { ...state, active };
  }
  return state;
}

// 推进方块一个重力步，接触支撑时落定，落空时扣除生命。
export function descend(state: TowerState): TowerState {
  if (state.over || !state.active) return state;
  if (touchesSupport(state.board, state.active)) return lockPiece(state);

  const active = { ...state.active, y: state.active.y - 1 };
  if (!fits(state.board, active)) return lockPiece(state);
  const occupied = blocks(active);
  if (occupied.every((cell) => cell.y < 0)) return missPiece(state);
  return { ...state, active };
}

// 快速下落至首次接触位置，复用同一套支撑和落空判定。
export function hardDrop(state: TowerState): TowerState {
  if (state.over || !state.active) return state;
  let active = state.active;

  for (let step = 0; step < HEIGHT * 2; step++) {
    if (touchesSupport(state.board, active)) {
      return lockPiece({ ...state, active });
    }
    const next = { ...active, y: active.y - 1 };
    if (!fits(state.board, next)) return lockPiece({ ...state, active });
    if (blocks(next).every((cell) => cell.y < 0)) {
      return missPiece({ ...state, active });
    }
    active = next;
  }

  return lockPiece({ ...state, active });
}

// 塔越高、越偏斜，下落间隔越短，最低保持可操作的速度。
export function gravityMs(state: TowerState): number {
  return Math.max(
    170,
    880 - towerHeight(state.board) * 18 - instability(state) * 250,
  );
}
