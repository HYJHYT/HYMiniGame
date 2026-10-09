import { createTetrominoBag, SHAPES } from "../../shared/tetrominoes";

export const WIDTH = 10,
  PLATFORM_START = 2,
  PLATFORM_END = 7,
  COLLAPSE_LIMIT = 0.88;

const GRAVITY = 22;
const PLATFORM_THICKNESS = 0.35;
const COLLISION_SLOP = 0.002;
const SOLVER_ITERATIONS = 4;

export type TowerEndReason = "collapse" | "lives";

export interface FallingPiece {
  shape: number[][];
  x: number;
  y: number;
  kind: number;
  vx: number;
  vy: number;
  angle: number;
  angularVelocity: number;
  dropSpeed: number;
}

export interface SettledPiece extends FallingPiece {
  id: number;
}

export interface TowerState {
  settled: SettledPiece[];
  height: number;
  active: FallingPiece | null;
  queue: number[];
  lives: number;
  placed: number;
  shock: number;
  nextPieceId: number;
  over: boolean;
  reason?: TowerEndReason;
}

export interface TowerMetrics {
  height: number;
  center: number;
  outsideRatio: number;
}

interface Cell {
  x: number;
  y: number;
  value: number;
}

interface Point {
  x: number;
  y: number;
}

interface Contact {
  normal: Point;
  depth: number;
  point: Point;
}

type Polygon = Point[];

interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface BodyPair {
  first: number;
  second: number;
}

// 按平台中央生成新局，并发出第一块下落方块。
export function createTowerGame(): TowerState {
  return dealNext({
    settled: [],
    height: 0,
    active: null,
    queue: createTetrominoBag(),
    lives: 3,
    placed: 0,
    shock: 0,
    nextPieceId: 1,
    over: false,
  });
}

// 复制共享形状数据，并从当前塔顶上方生成一个可移动方块。
function createPiece(kind: number, towerHeight: number): FallingPiece {
  const shape: number[][] = [];
  for (const row of SHAPES[kind]) shape.push([...row]);
  return {
    kind,
    shape,
    x: Math.floor((WIDTH - shape.length) / 2),
    y: Math.max(towerHeight + 2, 8),
    vx: 0,
    vy: 0,
    angle: 0,
    angularVelocity: 0,
    dropSpeed: 0,
  };
}

// 返回刚体中心点，方块坐标原点位于其形状矩阵左下角。
function bodyCenter(piece: FallingPiece): Point {
  const size = piece.shape.length;
  return { x: piece.x + size / 2, y: piece.y + size / 2 };
}

// 将形状矩阵转换为刚体当前姿态下的方块格子坐标。
export function blocks(piece: FallingPiece): Cell[] {
  const result: Cell[] = [];
  const size = piece.shape.length;
  const center = bodyCenter(piece);
  const cosine = Math.cos(piece.angle);
  const sine = Math.sin(piece.angle);

  for (let row = 0; row < piece.shape.length; row++) {
    for (let column = 0; column < piece.shape[row].length; column++) {
      const value = piece.shape[row][column];
      if (!value) continue;
      const localX = column + 0.5 - size / 2;
      const localY = size - row - 0.5 - size / 2;
      const centerX = center.x + localX * cosine - localY * sine;
      const centerY = center.y + localX * sine + localY * cosine;
      result.push({ x: centerX - 0.5, y: centerY - 0.5, value });
    }
  }
  return result;
}

// 按刚体姿态生成每个小方块对应的旋转正方形多边形。
function cellPolygons(piece: FallingPiece): Polygon[] {
  const result: Polygon[] = [];
  for (const cell of blocks(piece)) {
    result.push(rectanglePolygon(cell.x + 0.5, cell.y + 0.5, 1, 1, piece.angle));
  }
  return result;
}

// 计算一个刚体全部格子的轴对齐包围盒。
function bodyBounds(piece: FallingPiece): Bounds {
  const bounds: Bounds = {
    minX: Number.POSITIVE_INFINITY,
    maxX: Number.NEGATIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
    maxY: Number.NEGATIVE_INFINITY,
  };
  for (const polygon of cellPolygons(piece)) {
    for (const point of polygon) {
      bounds.minX = Math.min(bounds.minX, point.x);
      bounds.maxX = Math.max(bounds.maxX, point.x);
      bounds.minY = Math.min(bounds.minY, point.y);
      bounds.maxY = Math.max(bounds.maxY, point.y);
    }
  }
  return bounds;
}

// 使用一格空间桶找出包围范围接近的刚体，避免无上限塔身全量两两检测。
function nearbyBodyPairs(pieces: SettledPiece[]): BodyPair[] {
  const buckets = new Map<string, number[]>();
  const candidates: BodyPair[] = [];
  const seen = new Set<string>();

  for (let index = 0; index < pieces.length; index++) {
    const bounds = bodyBounds(pieces[index]);
    const minX = Math.floor(bounds.minX - 0.05);
    const maxX = Math.floor(bounds.maxX + 0.05);
    const minY = Math.floor(bounds.minY - 0.05);
    const maxY = Math.floor(bounds.maxY + 0.05);
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        const key = `${x}:${y}`;
        const occupants = buckets.get(key) ?? [];
        for (const otherIndex of occupants) {
          const pairKey = `${otherIndex}:${index}`;
          if (seen.has(pairKey)) continue;
          seen.add(pairKey);
          candidates.push({ first: otherIndex, second: index });
        }
        occupants.push(index);
        buckets.set(key, occupants);
      }
    }
  }
  return candidates;
}

// 用包围盒快速跳过距离较远的两个刚体。
function bodiesMayTouch(first: FallingPiece, second: FallingPiece): boolean {
  const firstBounds = bodyBounds(first);
  const secondBounds = bodyBounds(second);
  return !(
    firstBounds.maxX < secondBounds.minX - 0.05 ||
    secondBounds.maxX < firstBounds.minX - 0.05 ||
    firstBounds.maxY < secondBounds.minY - 0.05 ||
    secondBounds.maxY < firstBounds.minY - 0.05
  );
}

// 根据中心、尺寸和旋转角创建矩形的四个顶点。
function rectanglePolygon(
  centerX: number,
  centerY: number,
  width: number,
  height: number,
  angle: number,
): Polygon {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const points: Polygon = [];
  for (const corner of [
    { x: -halfWidth, y: -halfHeight },
    { x: halfWidth, y: -halfHeight },
    { x: halfWidth, y: halfHeight },
    { x: -halfWidth, y: halfHeight },
  ]) {
    points.push({
      x: centerX + corner.x * cosine - corner.y * sine,
      y: centerY + corner.x * sine + corner.y * cosine,
    });
  }
  return points;
}

// 计算多边形顶点的几何中心。
function polygonCenter(polygon: Polygon): Point {
  let x = 0;
  let y = 0;
  for (const point of polygon) {
    x += point.x;
    y += point.y;
  }
  return { x: x / polygon.length, y: y / polygon.length };
}

// 返回多边形每条边对应的单位法线。
function polygonAxes(polygon: Polygon): Point[] {
  const result: Point[] = [];
  for (let index = 0; index < polygon.length; index++) {
    const first = polygon[index];
    const second = polygon[(index + 1) % polygon.length];
    const edgeX = second.x - first.x;
    const edgeY = second.y - first.y;
    const length = Math.hypot(edgeX, edgeY) || 1;
    result.push({ x: -edgeY / length, y: edgeX / length });
  }
  return result;
}

// 将多边形投影到指定轴上，返回最小值和最大值。
function projectPolygon(polygon: Polygon, axis: Point): { min: number; max: number } {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const point of polygon) {
    const projection = point.x * axis.x + point.y * axis.y;
    min = Math.min(min, projection);
    max = Math.max(max, projection);
  }
  return { min, max };
}

// 取得多边形在指定方向上的最远点平均值。
function supportPoint(polygon: Polygon, direction: Point): Point {
  let furthest = Number.NEGATIVE_INFINITY;
  let count = 0;
  let x = 0;
  let y = 0;
  for (const point of polygon) {
    const projection = point.x * direction.x + point.y * direction.y;
    if (projection > furthest + 0.0001) {
      furthest = projection;
      count = 1;
      x = point.x;
      y = point.y;
    } else if (Math.abs(projection - furthest) <= 0.0001) {
      count++;
      x += point.x;
      y += point.y;
    }
  }
  return { x: x / count, y: y / count };
}

// 用分离轴检测两个凸多边形的碰撞，并返回最小穿透方向。
function polygonContact(first: Polygon, second: Polygon): Contact | null {
  const firstCenter = polygonCenter(first);
  const secondCenter = polygonCenter(second);
  const axes = [...polygonAxes(first), ...polygonAxes(second)];
  let minimumDepth = Number.POSITIVE_INFINITY;
  let normal: Point | null = null;

  for (const axis of axes) {
    const firstRange = projectPolygon(first, axis);
    const secondRange = projectPolygon(second, axis);
    const overlap = Math.min(firstRange.max, secondRange.max) -
      Math.max(firstRange.min, secondRange.min);
    if (overlap <= 0) return null;
    if (overlap < minimumDepth) {
      minimumDepth = overlap;
      const direction = (secondCenter.x - firstCenter.x) * axis.x +
        (secondCenter.y - firstCenter.y) * axis.y;
      normal = direction < 0 ? { x: -axis.x, y: -axis.y } : axis;
    }
  }

  if (!normal) return null;
  const firstSupport = supportPoint(first, normal);
  const secondSupport = supportPoint(second, { x: -normal.x, y: -normal.y });
  return {
    normal,
    depth: minimumDepth,
    point: {
      x: (firstSupport.x + secondSupport.x) / 2,
      y: (firstSupport.y + secondSupport.y) / 2,
    },
  };
}

// 查找两个方块刚体之间相互独立的接触点。
function pieceContacts(first: FallingPiece, second: FallingPiece): Contact[] {
  const contacts: Contact[] = [];
  const firstCells = cellPolygons(first);
  const secondCells = cellPolygons(second);
  for (const firstCell of firstCells) {
    for (const secondCell of secondCells) {
      const contact = polygonContact(firstCell, secondCell);
      if (!contact) continue;
      let duplicate = false;
      for (const existing of contacts) {
        const pointDistance = Math.hypot(
          contact.point.x - existing.point.x,
          contact.point.y - existing.point.y,
        );
        const normalSimilarity = contact.normal.x * existing.normal.x +
          contact.normal.y * existing.normal.y;
        if (pointDistance < 0.2 && normalSimilarity > 0.92) {
          duplicate = true;
          break;
        }
      }
      if (!duplicate) contacts.push(contact);
    }
  }
  return contacts;
}

// 建立世界中的固定平台碰撞面。
function platformPolygon(): Polygon {
  const left = PLATFORM_START;
  const right = PLATFORM_END + 1;
  return rectanglePolygon(
    (left + right) / 2,
    -PLATFORM_THICKNESS / 2,
    right - left,
    PLATFORM_THICKNESS,
    0,
  );
}

// 计算刚体绕接触点的转动惯量近似值。
function inverseInertia(piece: FallingPiece): number {
  let count = 0;
  for (const row of piece.shape) {
    for (const value of row) if (value) count++;
  }
  const inertia = Math.max(1, count * piece.shape.length * piece.shape.length / 6);
  return 1 / inertia;
}

// 返回接触点处的线速度，包含刚体旋转产生的分量。
function velocityAt(piece: FallingPiece, point: Point): Point {
  const center = bodyCenter(piece);
  const offsetX = point.x - center.x;
  const offsetY = point.y - center.y;
  return {
    x: piece.vx - piece.angularVelocity * offsetY,
    y: piece.vy + piece.angularVelocity * offsetX,
  };
}

// 将接触冲量作用到刚体，更新线速度和角速度。
function applyImpulse(piece: FallingPiece, point: Point, impulse: Point): void {
  const inverseMass = 0.25;
  const center = bodyCenter(piece);
  const offsetX = point.x - center.x;
  const offsetY = point.y - center.y;
  piece.vx += impulse.x * inverseMass;
  piece.vy += impulse.y * inverseMass;
  piece.angularVelocity +=
    (offsetX * impulse.y - offsetY * impulse.x) * inverseInertia(piece);
}

// 修正穿透并按弹性和摩擦把碰撞冲量传给两个独立刚体。
function resolveContact(
  first: FallingPiece | null,
  second: FallingPiece,
  contact: Contact,
): number {
  const inverseMassFirst = first ? 0.25 : 0;
  const inverseMassSecond = 0.25;
  const inverseMassTotal = inverseMassFirst + inverseMassSecond;
  const correction = Math.max(contact.depth - COLLISION_SLOP, 0) * 0.28;

  if (first) {
    first.x -= contact.normal.x * correction * inverseMassFirst / inverseMassTotal;
    first.y -= contact.normal.y * correction * inverseMassFirst / inverseMassTotal;
  }
  second.x += contact.normal.x * correction * inverseMassSecond / inverseMassTotal;
  second.y += contact.normal.y * correction * inverseMassSecond / inverseMassTotal;

  const firstVelocity = first
    ? velocityAt(first, contact.point)
    : { x: 0, y: 0 };
  const secondVelocity = velocityAt(second, contact.point);
  const relativeVelocity = {
    x: secondVelocity.x - firstVelocity.x,
    y: secondVelocity.y - firstVelocity.y,
  };
  const normalSpeed = relativeVelocity.x * contact.normal.x +
    relativeVelocity.y * contact.normal.y;
  if (normalSpeed >= 0) return 0;

  const firstCenter = first ? bodyCenter(first) : { x: 0, y: 0 };
  const secondCenter = bodyCenter(second);
  const firstOffset = first
    ? { x: contact.point.x - firstCenter.x, y: contact.point.y - firstCenter.y }
    : { x: 0, y: 0 };
  const secondOffset = {
    x: contact.point.x - secondCenter.x,
    y: contact.point.y - secondCenter.y,
  };
  const firstCross = firstOffset.x * contact.normal.y - firstOffset.y * contact.normal.x;
  const secondCross = secondOffset.x * contact.normal.y - secondOffset.y * contact.normal.x;
  const denominator = inverseMassTotal +
    (first ? firstCross * firstCross * inverseInertia(first) : 0) +
    secondCross * secondCross * inverseInertia(second);
  const restitution = 0.08;
  const normalImpulse = -(1 + restitution) * normalSpeed / denominator;
  const impulse = {
    x: contact.normal.x * normalImpulse,
    y: contact.normal.y * normalImpulse,
  };
  if (first) applyImpulse(first, contact.point, { x: -impulse.x, y: -impulse.y });
  applyImpulse(second, contact.point, impulse);

  const tangent = { x: -contact.normal.y, y: contact.normal.x };
  const firstAfter = first ? velocityAt(first, contact.point) : { x: 0, y: 0 };
  const secondAfter = velocityAt(second, contact.point);
  const tangentSpeed =
    (secondAfter.x - firstAfter.x) * tangent.x +
    (secondAfter.y - firstAfter.y) * tangent.y;
  const tangentImpulse = Math.max(
    -normalImpulse * 0.58,
    Math.min(normalImpulse * 0.58, -tangentSpeed / denominator),
  );
  const frictionImpulse = {
    x: tangent.x * tangentImpulse,
    y: tangent.y * tangentImpulse,
  };
  if (first) {
    applyImpulse(first, contact.point, {
      x: -frictionImpulse.x,
      y: -frictionImpulse.y,
    });
  }
  applyImpulse(second, contact.point, frictionImpulse);
  return normalImpulse;
}

// 返回塔内所有格子的真实位置，用于高度、重心和悬空比例计算。
function settledCells(state: TowerState): Cell[] {
  const result: Cell[] = [];
  for (const piece of state.settled) result.push(...blocks(piece));
  return result;
}

// 判断整块方块是否已完全穿过平台所在的高度。
function isBelowWorld(piece: FallingPiece): boolean {
  for (const cell of blocks(piece)) {
    if (cell.y + 1 >= -0.6) return false;
  }
  return true;
}

// 根据刚体当前位置刷新塔高并衰减刚才落地的冲击。
function refreshState(state: TowerState, deltaSeconds: number): TowerState {
  let height = 0;
  for (const cell of settledCells(state)) {
    height = Math.max(height, cell.y + 1);
  }
  return {
    ...state,
    height: Math.max(0, Math.ceil(height)),
    shock: Math.max(0, state.shock - deltaSeconds * 0.42),
  };
}

// 从塔高、重心、悬空格、方块倾角和碰撞余震计算摇晃程度。
export function towerMetrics(state: TowerState): TowerMetrics {
  const platformCenter = (PLATFORM_START + PLATFORM_END + 1) / 2;
  const cells = settledCells(state);
  let weightedCenterSum = 0;
  let totalWeight = 0;
  let outsideCount = 0;
  let height = 0;
  for (const cell of cells) {
    const centerX = cell.x + 0.5;
    const weight = 1 + Math.max(0, cell.y + 0.5) / 48;
    weightedCenterSum += centerX * weight;
    totalWeight += weight;
    if (centerX < PLATFORM_START || centerX > PLATFORM_END + 1) outsideCount++;
    height = Math.max(height, cell.y + 1);
  }
  return {
    height: Math.max(0, height),
    center: totalWeight ? weightedCenterSum / totalWeight : platformCenter,
    outsideRatio: cells.length ? outsideCount / cells.length : 0,
  };
}

// 依据整体重心、悬空比例和独立方块的摆动幅度计算失稳风险。
export function instability(state: TowerState): number {
  const metrics = towerMetrics(state);
  const platformCenter = (PLATFORM_START + PLATFORM_END + 1) / 2;
  const halfPlatform = (PLATFORM_END - PLATFORM_START + 1) / 2;
  const balance = Math.min(
    1,
    Math.abs(metrics.center - platformCenter) / halfPlatform,
  );
  let tiltTotal = 0;
  let movementTotal = 0;
  for (const piece of state.settled) {
    tiltTotal += Math.min(1, Math.abs(piece.angle) / 0.65);
    movementTotal += Math.min(
      1,
      Math.abs(piece.angularVelocity) / 1.4 + Math.hypot(piece.vx, piece.vy) * 0.045,
    );
  }
  const pieceCount = Math.max(1, state.settled.length);
  const tilt = tiltTotal / pieceCount;
  const movement = movementTotal / pieceCount;
  return Math.min(
    1,
    (metrics.height / (metrics.height + 18)) * 0.44 +
      balance * 0.62 +
      metrics.outsideRatio * 0.3 +
      tilt * 0.24 +
      movement * 0.08 +
      state.shock * 0.18,
  );
}

// 返回最新物理高度，供镜头、计分和本地纪录共用。
export function towerHeight(state: TowerState): number {
  return Math.ceil(towerMetrics(state).height);
}

// 从随机袋取下一块，并在方块袋不足时补入新的一袋。
function dealNext(state: TowerState): TowerState {
  const queue = state.queue.length ? [...state.queue] : createTetrominoBag();
  const kind = queue.shift()!;
  if (queue.length < 7) queue.push(...createTetrominoBag());
  const active = createPiece(kind, state.height);
  return { ...state, active, queue };
}

// 检查当前方块是否仍在画布范围内且没有穿过任何独立刚体。
function fits(state: TowerState, piece: FallingPiece): boolean {
  const activePolygons = cellPolygons(piece);
  for (const cell of blocks(piece)) {
    if (cell.x < -0.001 || cell.x + 1 > WIDTH + 0.001) return false;
  }
  for (const settled of state.settled) {
    const otherPolygons = cellPolygons(settled);
    for (const activeCell of activePolygons) {
      for (const otherCell of otherPolygons) {
        if (polygonContact(activeCell, otherCell)) return false;
      }
    }
  }
  return true;
}

// 固定完成接触的方块刚体、增加冲击量并生成下一块。
function lockPiece(state: TowerState, deltaSeconds: number): TowerState {
  if (!state.active) return state;
  const seed = Math.sin((state.placed + 1) * 2.399963229728653);
  const piece: SettledPiece = {
    ...state.active,
    id: state.nextPieceId,
    angle: 0,
    angularVelocity: state.active.angularVelocity + seed * 0.2,
    dropSpeed: 0,
  };
  const settled = refreshState(
    {
      ...state,
      settled: [...state.settled, piece],
      active: null,
      placed: state.placed + 1,
      nextPieceId: state.nextPieceId + 1,
      shock: Math.min(1, state.shock + Math.min(0.32, Math.abs(state.active.vy) * 0.012)),
    },
    deltaSeconds,
  );
  if (instability(settled) >= COLLAPSE_LIMIT) {
    return { ...settled, over: true, reason: "collapse" };
  }
  return dealNext(settled);
}

// 方块完整落到平台以下时扣除生命，并处理终局或下一块。
function missPiece(state: TowerState): TowerState {
  const lives = state.lives - 1;
  const missed = { ...state, active: null, lives };
  if (lives <= 0) return { ...missed, over: true, reason: "lives" };
  return dealNext(missed);
}

// 推进所有塔身刚体和当前方块，并逐步解算接触、滑动及冲击传递。
export function advancePhysics(state: TowerState, deltaMs: number): TowerState {
  if (state.over) return state;
  const frameSeconds = Math.min(0.05, Math.max(0, deltaMs / 1000));
  const substeps = Math.max(1, Math.ceil(frameSeconds / (1 / 60)));
  const stepSeconds = frameSeconds / substeps;
  let current = state;

  for (let step = 0; step < substeps && !current.over; step++) {
    const settled: SettledPiece[] = [];
    for (const piece of current.settled) settled.push({ ...piece });
    const active = current.active ? { ...current.active } : null;
    for (const piece of settled) {
      piece.vy -= GRAVITY * stepSeconds;
      piece.x += piece.vx * stepSeconds;
      piece.y += piece.vy * stepSeconds;
      piece.angle += piece.angularVelocity * stepSeconds;
      piece.vx *= 0.999;
      piece.angularVelocity *= 0.999;
    }
    if (active) {
      const maxSpeed = active.dropSpeed || 1 / (gravityMs(current) / 1000);
      active.vy = Math.max(active.vy - GRAVITY * stepSeconds, -maxSpeed);
      active.x += active.vx * stepSeconds;
      active.y += active.vy * stepSeconds;
      active.vx *= 0.998;
      let minimumX = Number.POSITIVE_INFINITY;
      let maximumX = Number.NEGATIVE_INFINITY;
      for (const cell of blocks(active)) {
        minimumX = Math.min(minimumX, cell.x);
        maximumX = Math.max(maximumX, cell.x + 1);
      }
      if (minimumX < 0) {
        active.x -= minimumX;
        active.vx = Math.max(0, active.vx);
      } else if (maximumX > WIDTH) {
        active.x -= maximumX - WIDTH;
        active.vx = Math.min(0, active.vx);
      }
    }

    const bodies = { ...current, settled, active };
    let activeSupported = false;
    for (let iteration = 0; iteration < SOLVER_ITERATIONS; iteration++) {
      for (const piece of settled) {
        for (const polygon of cellPolygons(piece)) {
          const contact = polygonContact(platformPolygon(), polygon);
          if (contact) resolveContact(null, piece, contact);
        }
      }
      for (const pair of nearbyBodyPairs(settled)) {
        const contacts = pieceContacts(settled[pair.first], settled[pair.second]);
        for (const contact of contacts) {
          resolveContact(settled[pair.first], settled[pair.second], contact);
        }
      }
      if (!active) continue;
      for (const polygon of cellPolygons(active)) {
        const contact = polygonContact(platformPolygon(), polygon);
        if (contact) {
          resolveContact(null, active, contact);
          if (contact.normal.y > 0.42) activeSupported = true;
        }
      }
      for (const piece of settled) {
        if (!bodiesMayTouch(piece, active)) continue;
        const contacts = pieceContacts(piece, active);
        for (const contact of contacts) {
          resolveContact(piece, active, contact);
          if (contact.normal.y > 0.42) activeSupported = true;
        }
      }
    }

    current = refreshState(bodies, stepSeconds);
    if (active && activeSupported) {
      current = lockPiece(current, stepSeconds);
    } else if (active && isBelowWorld(active)) {
      current = missPiece({ ...current, active });
    }

    let lostCount = 0;
    const remaining: SettledPiece[] = [];
    for (const piece of current.settled) {
      if (isBelowWorld(piece)) lostCount++;
      else remaining.push(piece);
    }
    if (lostCount) {
      const lives = current.lives - lostCount;
      current = {
        ...current,
        settled: remaining,
        lives: Math.max(0, lives),
        over: lives <= 0,
        reason: lives <= 0 ? "lives" : current.reason,
      };
      current = refreshState(current, 0);
    }
    if (!current.over && instability(current) >= COLLAPSE_LIMIT) {
      current = { ...current, over: true, reason: "collapse" };
    }
  }
  return current;
}

// 按指定列数移动当前方块，非法位置保持原状态。
export function movePiece(state: TowerState, dx: number): TowerState {
  if (state.over || !state.active) return state;
  const active = { ...state.active, x: state.active.x + dx };
  return fits(state, active) ? { ...state, active } : state;
}

// 顺时针旋转当前方块，并尝试小幅侧移以避开平台边缘或塔身。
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
    if (fits(state, active)) return { ...state, active };
  }
  return state;
}

// 让当前方块保持较快的下落速度，等待真实碰撞后落定。
export function descend(state: TowerState): TowerState {
  if (state.over || !state.active) return state;
  return { ...state, active: { ...state.active, dropSpeed: 8 } };
}

// 让当前方块高速下落并获得轻微侧向冲量，制造可见的落地冲击。
export function hardDrop(state: TowerState): TowerState {
  if (state.over || !state.active) return state;
  const direction = Math.sin((state.placed + 1) * 2.399963229728653) >= 0 ? 1 : -1;
  const wobble = instability(state);
  const active = {
    ...state.active,
    vx: state.active.vx + direction * (0.45 + wobble * 1.1),
    vy: Math.min(state.active.vy, -24),
    dropSpeed: 24,
  };
  return { ...state, active };
}

// 塔越高、当前摇晃越强，普通下落速度越快。
export function gravityMs(state: TowerState): number {
  return Math.max(
    170,
    880 - towerHeight(state) * 18 - instability(state) * 250,
  );
}
