import { createTetrominoBag, SHAPES } from "../../shared/tetrominoes";

export const WIDTH = 10,
  PLATFORM_START = 2,
  PLATFORM_END = 7,
  COLLAPSE_LIMIT = 0.88;

export type TowerEndReason = "collapse" | "lives";

export interface FallingPiece {
  shape: number[][];
  x: number;
  y: number;
  kind: number;
}

export interface TowerState {
  board: number[][];
  height: number;
  weightedCenterSum: number;
  totalWeight: number;
  outsideCount: number;
  blockCount: number;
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
    board: [],
    height: 0,
    weightedCenterSum: 0,
    totalWeight: 0,
    outsideCount: 0,
    blockCount: 0,
    active: null,
    queue: createTetrominoBag(),
    lives: 3,
    placed: 0,
    over: false,
  });
}

// 按共享形状数据复制方块，并从现有塔顶上方生成。
function createPiece(kind: number, towerHeight: number): FallingPiece {
  const shape: number[][] = [];
  for (const row of SHAPES[kind]) shape.push([...row]);
  return {
    kind,
    shape,
    x: Math.floor((WIDTH - shape.length) / 2),
    y: Math.max(towerHeight + 2, 8),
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

// 检查方块是否超出左右边界或穿入已落定的塔身。
export function fits(board: number[][], piece: FallingPiece): boolean {
  const occupied = blocks(piece);
  for (const cell of occupied) {
    if (cell.x < 0 || cell.x >= WIDTH) return false;
    if (cell.y >= 0 && board[cell.y]?.[cell.x]) return false;
  }
  return true;
}

// 判断方块是否已接触平台或塔身，接触后整块固定。
function touchesSupport(board: number[][], piece: FallingPiece): boolean {
  for (const cell of blocks(piece)) {
    if (
      cell.y === 0 &&
      cell.x >= PLATFORM_START &&
      cell.x <= PLATFORM_END
    ) {
      return true;
    }
    if (cell.y > 0 && board[cell.y - 1]?.[cell.x]) return true;
  }
  return false;
}

// 读取增量维护的塔高、加权重心及平台外悬出比例。
export function towerMetrics(state: TowerState): TowerMetrics {
  const platformCenter = (PLATFORM_START + PLATFORM_END + 1) / 2;
  return {
    height: state.height,
    center: state.totalWeight
      ? state.weightedCenterSum / state.totalWeight
      : platformCenter,
    outsideRatio: state.blockCount ? state.outsideCount / state.blockCount : 0,
  };
}

// 依据塔高、重心偏移和平台外悬出比例计算稳定度风险。
export function instability(state: TowerState): number {
  const metrics = towerMetrics(state);
  const platformCenter = (PLATFORM_START + PLATFORM_END + 1) / 2;
  const halfPlatform = (PLATFORM_END - PLATFORM_START + 1) / 2;
  const balance = Math.min(
    1,
    Math.abs(metrics.center - platformCenter) / halfPlatform,
  );
  return Math.min(
    1,
    (metrics.height / (metrics.height + 18)) * 0.44 +
      balance * 0.62 +
      metrics.outsideRatio * 0.3,
  );
}

// 返回当前塔高，供镜头、计分和纪录共用。
export function towerHeight(state: TowerState): number {
  return state.height;
}

// 从随机袋取下一块，并在方块袋不足时补入新的一袋。
function dealNext(state: TowerState): TowerState {
  const queue = state.queue.length ? [...state.queue] : createTetrominoBag();
  const kind = queue.shift()!;
  if (queue.length < 7) queue.push(...createTetrominoBag());
  const active = createPiece(kind, state.height);
  return { ...state, active, queue };
}

// 固定当前方块、扩展塔身数据并检查倾倒。
function lockPiece(state: TowerState): TowerState {
  if (!state.active) return state;
  const board = state.board;
  let height = state.height;
  let weightedCenterSum = state.weightedCenterSum;
  let totalWeight = state.totalWeight;
  let outsideCount = state.outsideCount;
  let blockCount = state.blockCount;
  for (const cell of blocks(state.active)) {
    if (cell.y < 0) continue;
    while (board.length <= cell.y) board.push([]);
    if (!board[cell.y]) board[cell.y] = [];
    if (board[cell.y][cell.x]) continue;
    board[cell.y][cell.x] = cell.value;
    const weight = 1 + Math.min(cell.y, 48) / 48;
    height = Math.max(height, cell.y + 1);
    weightedCenterSum += (cell.x + 0.5) * weight;
    totalWeight += weight;
    blockCount++;
    if (cell.x < PLATFORM_START || cell.x > PLATFORM_END) outsideCount++;
  }

  const settled: TowerState = {
    ...state,
    board,
    height,
    weightedCenterSum,
    totalWeight,
    outsideCount,
    blockCount,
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

// 推进方块一个重力步，接触支撑时落定，越过平台后立即扣除生命。
export function descend(state: TowerState): TowerState {
  if (state.over || !state.active) return state;
  if (touchesSupport(state.board, state.active)) return lockPiece(state);

  const active = { ...state.active, y: state.active.y - 1 };
  if (!fits(state.board, active)) return lockPiece(state);
  const occupied = blocks(active);
  if (occupied.some((cell) => cell.y < 0)) return missPiece(state);
  return { ...state, active };
}

// 快速下落至首次接触位置，复用同一套支撑和落空判定。
export function hardDrop(state: TowerState): TowerState {
  if (state.over || !state.active) return state;
  let active = state.active;

  const maxSteps = towerHeight(state) + active.shape.length + 8;
  for (let step = 0; step < maxSteps; step++) {
    if (touchesSupport(state.board, active)) {
      return lockPiece({ ...state, active });
    }
    const next = { ...active, y: active.y - 1 };
    if (!fits(state.board, next)) return lockPiece({ ...state, active });
    if (blocks(next).some((cell) => cell.y < 0)) {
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
    880 - towerHeight(state) * 18 - instability(state) * 250,
  );
}
