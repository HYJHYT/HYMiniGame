import type {
  BoardCell,
  BoardCounts,
  GridCell,
  PlacementCheck,
  PlacedPiece,
  PuzzleLevel,
  PuzzlePiece,
} from "./types";

// 将格子坐标转换为集合键，供占位、目标和禁放格快速查找。
function cellKey(x: number, y: number): string {
  return x + "," + y;
}

// 比较两个格子坐标，按行优先顺序排列。
function compareCells(a: GridCell, b: GridCell): number {
  return a[1] - b[1] || a[0] - b[0];
}

// 将任意格子集合平移到从左上角开始的局部坐标。
function normalizeCells(cells: readonly GridCell[]): GridCell[] {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  for (const [x, y] of cells) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
  }
  const normalized: GridCell[] = [];
  for (const [x, y] of cells) normalized.push([x - minX, y - minY]);
  normalized.sort(compareCells);
  return normalized;
}

// 按顺时针方向旋转拼块，并将旋转后的形状重新对齐到左上角。
export function rotateCells(
  cells: readonly GridCell[],
  rotation: number,
): GridCell[] {
  const turns = ((rotation % 4) + 4) % 4;
  let result = normalizeCells(cells);
  for (let turn = 0; turn < turns; turn++) {
    let maxY = 0;
    for (const [, y] of result) maxY = Math.max(maxY, y);
    const rotated: GridCell[] = [];
    for (const [x, y] of result) rotated.push([maxY - y, x]);
    result = normalizeCells(rotated);
  }
  return result;
}

// 按已放置拼块生成棋盘视图，供界面绘制目标、禁放和占用状态。
export function buildBoard(
  level: PuzzleLevel,
  placements: readonly PlacedPiece[],
): BoardCell[][] {
  const blocked = new Set<string>();
  for (const [x, y] of level.blockedCells) blocked.add(cellKey(x, y));
  const targets = new Set<string>();
  for (const [x, y] of level.targetCells ?? []) targets.add(cellKey(x, y));
  const occupied = new Map<string, { piece: PuzzlePiece }>();

  for (const placement of placements) {
    let piece: PuzzlePiece | undefined;
    for (const candidate of level.pieces) {
      if (candidate.id === placement.pieceId) {
        piece = candidate;
        break;
      }
    }
    if (!piece) continue;
    for (const [dx, dy] of rotateCells(piece.cells, placement.rotation)) {
      occupied.set(cellKey(placement.x + dx, placement.y + dy), { piece });
    }
  }

  const board: BoardCell[][] = [];
  for (let y = 0; y < level.size; y++) {
    const row: BoardCell[] = [];
    for (let x = 0; x < level.size; x++) {
      const key = cellKey(x, y);
      const placed = occupied.get(key);
      row.push({
        x,
        y,
        blocked: blocked.has(key),
        target: targets.has(key),
        pieceId: placed?.piece.id ?? null,
        pieceName: placed?.piece.name ?? null,
        color: placed?.piece.color ?? null,
      });
    }
    board.push(row);
  }
  return board;
}

// 检查拼块是否满足边界、禁放格、重叠和重复放置等硬性限制。
export function checkPlacement(
  level: PuzzleLevel,
  placements: readonly PlacedPiece[],
  pieceId: string,
  x: number,
  y: number,
  rotation: number,
): PlacementCheck {
  let piece: PuzzlePiece | undefined;
  for (const candidate of level.pieces) {
    if (candidate.id === pieceId) {
      piece = candidate;
      break;
    }
  }
  if (!piece) return { valid: false, reason: "没有找到这块拼图。" };
  for (const placement of placements) {
    if (placement.pieceId === pieceId)
      return { valid: false, reason: "这块拼图已经放下了。" };
  }

  const board = buildBoard(level, placements);
  for (const [dx, dy] of rotateCells(piece.cells, rotation)) {
    const nextX = x + dx;
    const nextY = y + dy;
    if (
      nextX < 0 ||
      nextY < 0 ||
      nextX >= level.size ||
      nextY >= level.size
    )
      return { valid: false, reason: "拼块超出棋盘边界了。" };
    const cell = board[nextY]?.[nextX];
    if (!cell || cell.blocked)
      return { valid: false, reason: "这里是禁放格，换个位置试试。" };
    if (cell.pieceId)
      return { valid: false, reason: "拼块不能重叠，试试旁边的空格。" };
  }
  return { valid: true, reason: "放置成功。" };
}

// 找出当前布局中违反图案覆盖或行列数量上限的棋盘格。
export function findGoalViolationCells(
  level: PuzzleLevel,
  placements: readonly PlacedPiece[],
): GridCell[] {
  const board = buildBoard(level, placements);
  const invalidCells: GridCell[] = [];
  if (level.mode === "pattern") {
    const targets = new Set<string>();
    for (const [x, y] of level.targetCells ?? []) targets.add(cellKey(x, y));
    for (let y = 0; y < level.size; y++) {
      for (let x = 0; x < level.size; x++) {
        const cell = board[y]?.[x];
        if (cell?.pieceId && !targets.has(cellKey(x, y)))
          invalidCells.push([x, y]);
      }
    }
    return invalidCells;
  }

  if (!level.rowTargets || !level.columnTargets) return invalidCells;
  const counts = calculateCounts(level, placements);
  const exceededRows: boolean[] = [];
  const exceededColumns: boolean[] = [];
  for (let index = 0; index < level.size; index++) {
    exceededRows.push(counts.rows[index]! > level.rowTargets[index]!);
    exceededColumns.push(
      counts.columns[index]! > level.columnTargets[index]!,
    );
  }
  for (let y = 0; y < level.size; y++) {
    for (let x = 0; x < level.size; x++) {
      const cell = board[y]?.[x];
      if (cell?.pieceId && (exceededRows[y] || exceededColumns[x]))
        invalidCells.push([x, y]);
    }
  }
  return invalidCells;
}

// 统计每行、每列和全盘已占用的格数。
export function calculateCounts(
  level: PuzzleLevel,
  placements: readonly PlacedPiece[],
): BoardCounts {
  const board = buildBoard(level, placements);
  const rows: number[] = [];
  const columns: number[] = [];
  let filled = 0;
  for (let y = 0; y < level.size; y++) {
    let count = 0;
    for (let x = 0; x < level.size; x++) {
      if (board[y]?.[x]?.pieceId) {
        count++;
        filled++;
      }
    }
    rows.push(count);
  }
  for (let x = 0; x < level.size; x++) {
    let count = 0;
    for (let y = 0; y < level.size; y++) {
      if (board[y]?.[x]?.pieceId) count++;
    }
    columns.push(count);
  }
  return { rows, columns, filled };
}

// 判断关卡内的全部拼块是否使用完毕并满足图案或行列数量目标。
export function isLevelSolved(
  level: PuzzleLevel,
  placements: readonly PlacedPiece[],
): boolean {
  if (placements.length !== level.pieces.length) return false;
  const counts = calculateCounts(level, placements);
  if (level.mode === "pattern") {
    const targetCount = level.targetCells?.length ?? 0;
    if (counts.filled !== targetCount) return false;
    const board = buildBoard(level, placements);
    for (const [x, y] of level.targetCells ?? []) {
      if (!board[y]?.[x]?.pieceId) return false;
    }
    return true;
  }
  if (!level.rowTargets || !level.columnTargets) return false;
  for (let index = 0; index < level.size; index++) {
    if (counts.rows[index] !== level.rowTargets[index]) return false;
    if (counts.columns[index] !== level.columnTargets[index]) return false;
  }
  return true;
}

// 围绕玩家右键点中的格子旋转已放置拼块，并校验旋转后的新位置。
export function rotatePlacedPieceAt(
  level: PuzzleLevel,
  placements: readonly PlacedPiece[],
  pieceId: string,
  pivotX: number,
  pivotY: number,
): PlacementCheck & { placement?: PlacedPiece } {
  let currentPlacement: PlacedPiece | undefined;
  let piece: PuzzlePiece | undefined;
  for (const placement of placements) {
    if (placement.pieceId === pieceId) {
      currentPlacement = placement;
      break;
    }
  }
  for (const candidate of level.pieces) {
    if (candidate.id === pieceId) {
      piece = candidate;
      break;
    }
  }
  if (!currentPlacement || !piece)
    return { valid: false, reason: "没有找到这块已放置的拼图。" };

  let pivotFound = false;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  for (const [dx, dy] of rotateCells(piece.cells, currentPlacement.rotation)) {
    const cellX = currentPlacement.x + dx;
    const cellY = currentPlacement.y + dy;
    if (cellX === pivotX && cellY === pivotY) pivotFound = true;
    const offsetX = cellX - pivotX;
    const offsetY = cellY - pivotY;
    const rotatedX = pivotX - offsetY;
    const rotatedY = pivotY + offsetX;
    minX = Math.min(minX, rotatedX);
    minY = Math.min(minY, rotatedY);
  }
  if (!pivotFound)
    return { valid: false, reason: "请在拼块上选择一个格子再旋转。" };

  const rotation = (currentPlacement.rotation + 1) % 4;
  const candidatePlacement: PlacedPiece = {
    pieceId,
    x: minX,
    y: minY,
    rotation,
  };
  const remainingPlacements: PlacedPiece[] = [];
  for (const placement of placements) {
    if (placement.pieceId !== pieceId) remainingPlacements.push(placement);
  }
  const result = checkPlacement(
    level,
    remainingPlacements,
    pieceId,
    candidatePlacement.x,
    candidatePlacement.y,
    candidatePlacement.rotation,
  );
  if (!result.valid) return result;
  return {
    valid: true,
    reason: "拼块已围绕选中的格子旋转。",
    placement: candidatePlacement,
  };
}
