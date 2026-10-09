export const PLAYER_ONE = 1;
export const PLAYER_TWO = 2;
export type Player = typeof PLAYER_ONE | typeof PLAYER_TWO;

export interface Cell {
  q: number;
  r: number;
}

export interface Move {
  from: number;
  to: number;
}

export interface MoveResult {
  board: number[];
  nextPlayer: Player;
  winner: Player | null;
}

const DIRECTIONS: readonly Cell[] = [
  { q: 1, r: 0 },
  { q: -1, r: 0 },
  { q: 0, r: 1 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
  { q: -1, r: 1 },
];

// 将六边形棋盘坐标转换为可索引的字符串。
function coordinateKey(cell: Cell): string {
  return cell.q + "," + cell.r;
}

// 将坐标绕棋盘中心旋转六分之一圈。
function rotateCell(cell: Cell): Cell {
  return { q: -cell.r, r: cell.q + cell.r };
}

// 生成中央六边形与六个三角营地共 121 个棋位。
function buildCells(): Cell[] {
  const cells = new Map<string, Cell>();
  for (let q = -4; q <= 4; q++) {
    for (let r = -4; r <= 4; r++) {
      if (Math.abs(q + r) > 4) continue;
      const cell = { q, r };
      cells.set(coordinateKey(cell), cell);
    }
  }
  for (let layer = 1; layer <= 4; layer++) {
    for (let q = layer; q <= 4; q++) {
      let cell = { q, r: -4 - layer };
      for (let rotation = 0; rotation < 6; rotation++) {
        const key = coordinateKey(cell);
        if (!cells.has(key)) cells.set(key, cell);
        cell = rotateCell(cell);
      }
    }
  }
  return Array.from(cells.values());
}

export const CELLS = buildCells();
const CELL_INDEX = new Map<string, number>();
for (let index = 0; index < CELLS.length; index++) {
  CELL_INDEX.set(coordinateKey(CELLS[index]!), index);
}

// 根据旋转次数取得对应三角营地中的全部棋位。
function buildCamp(rotationCount: number): number[] {
  const camp: number[] = [];
  for (let layer = 1; layer <= 4; layer++) {
    for (let q = layer; q <= 4; q++) {
      let cell = { q, r: -4 - layer };
      for (let rotation = 0; rotation < rotationCount; rotation++) {
        cell = rotateCell(cell);
      }
      const index = CELL_INDEX.get(coordinateKey(cell));
      if (index !== undefined) camp.push(index);
    }
  }
  return camp;
}

export const CAMPS: number[][] = [];
for (let rotation = 0; rotation < 6; rotation++) {
  CAMPS.push(buildCamp(rotation));
}
export const PLAYER_ONE_HOME = CAMPS[0]!;
export const PLAYER_TWO_HOME = CAMPS[3]!;
export const PLAYER_ONE_GOAL = PLAYER_TWO_HOME;
export const PLAYER_TWO_GOAL = PLAYER_ONE_HOME;

// 创建双方各十枚棋子的标准对局，第一方先行。
export function createBoard(): number[] {
  const board = Array<number>(CELLS.length).fill(0);
  for (const index of PLAYER_ONE_HOME) board[index] = PLAYER_ONE;
  for (const index of PLAYER_TWO_HOME) board[index] = PLAYER_TWO;
  return board;
}

// 按六边形坐标查找棋盘上的格点索引。
function findCellIndex(q: number, r: number): number | undefined {
  return CELL_INDEX.get(q + "," + r);
}

// 返回指定棋子的单步位置和连续跳跃可到达的位置。
export function getMoveDestinations(board: number[], from: number): number[] {
  if (
    !Number.isInteger(from) ||
    from < 0 ||
    from >= CELLS.length ||
    !board[from]
  )
    return [];

  const destinations = new Set<number>();
  const visited = new Set<number>([from]);
  const queue = [from];
  const occupied = [...board];
  occupied[from] = 0;
  const origin = CELLS[from]!;
  for (const direction of DIRECTIONS) {
    const adjacent = findCellIndex(origin.q + direction.q, origin.r + direction.r);
    if (adjacent !== undefined && board[adjacent] === 0) {
      destinations.add(adjacent);
    }
  }

  let cursor = 0;
  while (cursor < queue.length) {
    const currentIndex = queue[cursor++]!;
    const current = CELLS[currentIndex]!;
    for (const direction of DIRECTIONS) {
      const over = findCellIndex(
        current.q + direction.q,
        current.r + direction.r,
      );
      const landing = findCellIndex(
        current.q + direction.q * 2,
        current.r + direction.r * 2,
      );
      if (
        over === undefined ||
        landing === undefined ||
        occupied[over] === 0 ||
        occupied[landing] !== 0 ||
        visited.has(landing)
      )
        continue;
      visited.add(landing);
      destinations.add(landing);
      queue.push(landing);
    }
  }
  return Array.from(destinations);
}

// 汇总当前一方所有棋子的合法起点与终点。
export function getLegalMoves(board: number[], player: Player): Move[] {
  const moves: Move[] = [];
  for (let from = 0; from < CELLS.length; from++) {
    if (board[from] !== player) continue;
    for (const to of getMoveDestinations(board, from)) moves.push({ from, to });
  }
  return moves;
}

// 判断指定一方的十枚棋子是否全部抵达对侧营地。
export function hasWon(board: number[], player: Player): boolean {
  const target = new Set(
    player === PLAYER_ONE ? PLAYER_ONE_GOAL : PLAYER_TWO_GOAL,
  );
  let pieceCount = 0;
  for (let index = 0; index < board.length; index++) {
    if (board[index] !== player) continue;
    pieceCount++;
    if (!target.has(index)) return false;
  }
  return pieceCount === 10;
}

// 校验并应用一步走子，返回新棋盘、下一方与胜者。
export function movePiece(
  board: number[],
  from: number,
  to: number,
  player: Player,
): MoveResult | null {
  if (board[from] !== player || !getMoveDestinations(board, from).includes(to))
    return null;
  const nextBoard = [...board];
  nextBoard[from] = 0;
  nextBoard[to] = player;
  return {
    board: nextBoard,
    nextPlayer: player === PLAYER_ONE ? PLAYER_TWO : PLAYER_ONE,
    winner: hasWon(nextBoard, player) ? player : null,
  };
}
