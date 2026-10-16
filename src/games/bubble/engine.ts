export const BUBBLE_WIDTH = 360;
export const BUBBLE_HEIGHT = 500;
export const BUBBLE_COLUMNS = 10;
export const BUBBLE_ROWS = 14;
export const BUBBLE_RADIUS = 14;
export const BUBBLE_START_X = BUBBLE_WIDTH / 2;
export const BUBBLE_START_Y = 462;
export const BUBBLE_COLORS = ["coral", "blue", "gold", "mint", "violet"] as const;
export type BubbleColor = (typeof BUBBLE_COLORS)[number];
export type BubbleBoard = (BubbleColor | null)[][];

export interface BubblePoint {
  x: number;
  y: number;
}

export interface BubbleHit {
  row: number;
  col: number;
}

export interface BubbleTrajectory {
  points: BubblePoint[];
  impact: BubblePoint;
  hit: BubbleHit | null;
}

export interface BubbleShot {
  board: BubbleBoard;
  placed: boolean;
  popped: number;
  landing: BubbleHit | null;
}

// 计算交错行泡泡的中心坐标，所有绘制和碰撞共用同一套几何数据。
export function bubblePosition(row: number, col: number): BubblePoint {
  const pitchX = BUBBLE_RADIUS * 2;
  const pitchY = BUBBLE_RADIUS * Math.sqrt(3);
  const rowOffset = row % 2 ? BUBBLE_RADIUS : 0;
  const firstX =
    (BUBBLE_WIDTH - (BUBBLE_COLUMNS - 1) * pitchX - BUBBLE_RADIUS) / 2;
  return {
    x: firstX + col * pitchX + rowOffset,
    y: 30 + row * pitchY,
  };
}

// 返回交错六角棋盘中一个泡泡周围最多六个有效位置。
export function bubbleNeighbors(row: number, col: number): BubbleHit[] {
  const neighbors: BubbleHit[] = [];
  const upperLeft = row % 2 ? col : col - 1;
  const upperRight = row % 2 ? col + 1 : col;
  const candidates: BubbleHit[] = [
    { row, col: col - 1 },
    { row, col: col + 1 },
    { row: row - 1, col: upperLeft },
    { row: row - 1, col: upperRight },
    { row: row + 1, col: upperLeft },
    { row: row + 1, col: upperRight },
  ];
  for (const candidate of candidates)
    if (
      candidate.row >= 0 &&
      candidate.row < BUBBLE_ROWS &&
      candidate.col >= 0 &&
      candidate.col < BUBBLE_COLUMNS
    )
      neighbors.push(candidate);
  return neighbors;
}

// 将字符串关卡图转换成固定尺寸棋盘，句点代表空格。
export function createBubbleLevelBoard(pattern: readonly string[]): BubbleBoard {
  const board: BubbleBoard = [];
  for (let row = 0; row < BUBBLE_ROWS; row++) {
    const line: (BubbleColor | null)[] = [];
    for (let col = 0; col < BUBBLE_COLUMNS; col++) {
      const token = pattern[row]?.[col] || ".";
      line.push(
        token === "R"
          ? "coral"
          : token === "B"
            ? "blue"
            : token === "Y"
              ? "gold"
              : token === "G"
                ? "mint"
                : token === "V"
                  ? "violet"
                  : null,
      );
    }
    board.push(line);
  }
  return board;
}

// 生成无尽模式的彩色分组开局，保证玩家能立即寻找匹配目标。
export function createBubbleEndlessBoard(random: () => number = Math.random): BubbleBoard {
  const board: BubbleBoard = [];
  for (let row = 0; row < BUBBLE_ROWS; row++) {
    const line: (BubbleColor | null)[] = [];
    const offset = Math.floor(random() * BUBBLE_COLORS.length);
    for (let col = 0; col < BUBBLE_COLUMNS; col++) {
      if (row >= 5) line.push(null);
      else {
        const colorIndex = (Math.floor(col / 3) + row + offset) % BUBBLE_COLORS.length;
        line.push(BUBBLE_COLORS[colorIndex]!);
      }
    }
    board.push(line);
  }
  return board;
}

// 沿给定角度追踪泡泡轨迹，处理左右反弹及与已有泡泡的碰撞。
export function traceBubbleAim(
  board: BubbleBoard,
  angle: number,
): BubbleTrajectory {
  const safeAngle = Math.max(-1.38, Math.min(1.38, angle));
  let x = BUBBLE_START_X;
  let y = BUBBLE_START_Y;
  let dx = Math.sin(safeAngle);
  const dy = -Math.cos(safeAngle);
  const points: BubblePoint[] = [{ x, y }];
  let hit: BubbleHit | null = null;
  const step = 3;
  for (let distance = step; distance < 1500; distance += step) {
    x += dx * step;
    y += dy * step;
    if (x < BUBBLE_RADIUS || x > BUBBLE_WIDTH - BUBBLE_RADIUS) {
      x = Math.max(BUBBLE_RADIUS, Math.min(BUBBLE_WIDTH - BUBBLE_RADIUS, x));
      dx *= -1;
      points.push({ x, y });
    }
    let collided = false;
    for (let row = 0; row < BUBBLE_ROWS && !collided; row++)
      for (let col = 0; col < BUBBLE_COLUMNS; col++) {
        if (!board[row]![col]) continue;
        const center = bubblePosition(row, col);
        const gapX = center.x - x;
        const gapY = center.y - y;
        if (gapX * gapX + gapY * gapY <= (BUBBLE_RADIUS * 2 - 1) ** 2) {
          hit = { row, col };
          collided = true;
          break;
        }
      }
    if (distance % 12 === 0) points.push({ x, y });
    if (collided || y <= BUBBLE_RADIUS + 4) break;
  }
  const impact = { x, y };
  const last = points[points.length - 1]!;
  if (last.x !== impact.x || last.y !== impact.y) points.push(impact);
  return { points, impact, hit };
}

// 为落点候选选择离碰撞位置最近的空格，碰顶时优先填最上方空行。
function chooseBubbleLanding(
  board: BubbleBoard,
  trajectory: BubbleTrajectory,
): BubbleHit | null {
  let candidates: BubbleHit[] = [];
  if (trajectory.hit) {
    for (const neighbor of bubbleNeighbors(trajectory.hit.row, trajectory.hit.col))
      if (!board[neighbor.row]![neighbor.col]) candidates.push(neighbor);
  }
  if (!candidates.length) {
    let firstOpenRow = -1;
    for (let row = 0; row < BUBBLE_ROWS; row++) {
      for (let col = 0; col < BUBBLE_COLUMNS; col++)
        if (!board[row]![col]) {
          firstOpenRow = row;
          break;
        }
      if (firstOpenRow >= 0) break;
    }
    if (firstOpenRow < 0) return null;
    const preferredRow = trajectory.hit ? trajectory.hit.row : firstOpenRow;
    const maxRow = trajectory.hit ? Math.min(BUBBLE_ROWS - 1, preferredRow + 1) : firstOpenRow;
    const minRow = trajectory.hit ? Math.max(0, preferredRow - 1) : firstOpenRow;
    for (let row = minRow; row <= maxRow; row++)
      for (let col = 0; col < BUBBLE_COLUMNS; col++)
        if (!board[row]![col]) candidates.push({ row, col });
  }

  let best: BubbleHit | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    const center = bubblePosition(candidate.row, candidate.col);
    const rowPenalty = trajectory.hit
      ? Math.abs(candidate.row - trajectory.hit.row) * 180
      : candidate.row * 180;
    const gapX = center.x - trajectory.impact.x;
    const gapY = center.y - trajectory.impact.y;
    const distance = rowPenalty + gapX * gapX + gapY * gapY;
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

// 找出与指定位置相连的同色气泡群。
function bubbleColorCluster(
  board: BubbleBoard,
  start: BubbleHit,
): BubbleHit[] {
  const color = board[start.row]![start.col];
  if (!color) return [];
  const cluster: BubbleHit[] = [];
  const pending: BubbleHit[] = [start];
  const visited = new Set<number>();
  while (pending.length) {
    const current = pending.pop()!;
    const key = current.row * BUBBLE_COLUMNS + current.col;
    if (visited.has(key) || board[current.row]![current.col] !== color) continue;
    visited.add(key);
    cluster.push(current);
    for (const neighbor of bubbleNeighbors(current.row, current.col))
      if (!visited.has(neighbor.row * BUBBLE_COLUMNS + neighbor.col))
        pending.push(neighbor);
  }
  return cluster;
}

// 从顶行扩展可达气泡并移除全部悬空泡泡。
function removeFloatingBubbles(board: BubbleBoard): number {
  const connected = new Set<number>();
  const pending: BubbleHit[] = [];
  for (let col = 0; col < BUBBLE_COLUMNS; col++)
    if (board[0]![col]) pending.push({ row: 0, col });
  while (pending.length) {
    const current = pending.pop()!;
    const key = current.row * BUBBLE_COLUMNS + current.col;
    if (connected.has(key) || !board[current.row]![current.col]) continue;
    connected.add(key);
    for (const neighbor of bubbleNeighbors(current.row, current.col))
      if (!connected.has(neighbor.row * BUBBLE_COLUMNS + neighbor.col))
        pending.push(neighbor);
  }
  let removed = 0;
  for (let row = 0; row < BUBBLE_ROWS; row++)
    for (let col = 0; col < BUBBLE_COLUMNS; col++)
      if (board[row]![col] && !connected.has(row * BUBBLE_COLUMNS + col)) {
        board[row]![col] = null;
        removed++;
      }
  return removed;
}

// 发射一颗泡泡，命中同色三连时消除泡泡群和脱落区域。
export function shootBubble(
  board: BubbleBoard,
  color: BubbleColor,
  angle: number,
): BubbleShot {
  const trajectory = traceBubbleAim(board, angle);
  const landing = chooseBubbleLanding(board, trajectory);
  if (!landing) return { board, placed: false, popped: 0, landing: null };
  const next: BubbleBoard = [];
  for (const row of board) next.push([...row]);
  next[landing.row]![landing.col] = color;
  const cluster = bubbleColorCluster(next, landing);
  if (cluster.length < 3)
    return { board: next, placed: true, popped: 0, landing };
  for (const bubble of cluster) next[bubble.row]![bubble.col] = null;
  const popped = cluster.length + removeFloatingBubbles(next);
  return { board: next, placed: true, popped, landing };
}

// 无尽模式每隔数轮整体下移棋盘，并判断下压后是否进入危险底区。
export function addBubbleEndlessRow(
  board: BubbleBoard,
  random: () => number = Math.random,
): { board: BubbleBoard; lost: boolean } {
  let lost = false;
  for (let col = 0; col < BUBBLE_COLUMNS; col++)
    if (board[BUBBLE_ROWS - 2]![col] || board[BUBBLE_ROWS - 1]![col])
      lost = true;
  const next: BubbleBoard = [];
  const top: (BubbleColor | null)[] = [];
  for (let col = 0; col < BUBBLE_COLUMNS; col++) {
    const colorIndex = Math.floor(random() * BUBBLE_COLORS.length);
    top.push(BUBBLE_COLORS[Math.min(BUBBLE_COLORS.length - 1, colorIndex)]!);
  }
  next.push(top);
  for (let row = 1; row < BUBBLE_ROWS; row++) next.push([...board[row - 1]!]);
  return { board: next, lost };
}

// 判断棋盘上是否还留有气泡。
export function hasBubbles(board: BubbleBoard): boolean {
  for (const row of board) for (const color of row) if (color) return true;
  return false;
}
