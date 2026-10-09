export const WIDTH = 720;
export const HEIGHT = 240;
export const GROUND_Y = 192;
export const DINO_X = 82;
export const DINO_WIDTH = 34;
export const DINO_HEIGHT = 40;
export const DINO_DUCK_WIDTH = 43;
export const DINO_DUCK_HEIGHT = 22;

export interface Obstacle {
  kind: "cactus" | "bird";
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GameState {
  status: "ready" | "playing" | "over";
  score: number;
  elapsed: number;
  speed: number;
  spawnIn: number;
  dinoY: number;
  velocityY: number;
  ducking: boolean;
  obstacles: Obstacle[];
}

// 创建等待开始的小恐龙跑酷状态。
export function createGame(): GameState {
  return {
    status: "ready",
    score: 0,
    elapsed: 0,
    speed: 310,
    spawnIn: 1.1,
    dinoY: GROUND_Y - DINO_HEIGHT,
    velocityY: 0,
    ducking: false,
    obstacles: [],
  };
}

// 开始当前一局，不改动已经结束的游戏。
export function startGame(state: GameState): GameState {
  return state.status === "ready" ? { ...state, status: "playing" } : state;
}

// 起跳；空格可以同时开始新局并跳过第一个障碍。
export function jump(state: GameState): GameState {
  const active = state.status === "ready" ? startGame(state) : state;
  if (
    active.status !== "playing" ||
    active.dinoY < GROUND_Y - DINO_HEIGHT - 1
  )
    return active;
  return {
    ...active,
    velocityY: -500,
    ducking: false,
  };
}

// 只允许落地时蹲下，松开按键后恢复奔跑姿势。
export function setDucking(state: GameState, ducking: boolean): GameState {
  if (state.status !== "playing") return state;
  const grounded = state.dinoY >= GROUND_Y - DINO_HEIGHT - 1;
  return { ...state, ducking: ducking && grounded };
}

// 生成仙人掌或飞鸟，并在分数提高后逐步加入飞鸟。
function createObstacle(score: number): Obstacle {
  if (score >= 80 && Math.random() < 0.24) {
    return {
      kind: "bird",
      x: WIDTH + 18,
      y: GROUND_Y - DINO_DUCK_HEIGHT - 72,
      width: 46,
      height: 72,
    };
  }
  const width = Math.random() < 0.38 ? 34 : 21;
  const height = 27 + Math.floor(Math.random() * 18);
  return {
    kind: "cactus",
    x: WIDTH + 18,
    y: GROUND_Y - height,
    width,
    height,
  };
}

// 判断两个矩形是否发生重叠。
function overlaps(
  first: { x: number; y: number; width: number; height: number },
  second: { x: number; y: number; width: number; height: number },
): boolean {
  return (
    first.x < second.x + second.width &&
    first.x + first.width > second.x &&
    first.y < second.y + second.height &&
    first.y + first.height > second.y
  );
}

// 根据小恐龙姿势与障碍种类计算碰撞范围。
function collides(state: GameState, obstacle: Obstacle): boolean {
  if (obstacle.kind === "bird") {
    const overlapsHorizontally =
      DINO_X + DINO_WIDTH - 4 > obstacle.x + 3 &&
      DINO_X + 4 < obstacle.x + obstacle.width - 3;
    return overlapsHorizontally && !state.ducking;
  }
  const dino = state.ducking
    ? {
        x: DINO_X + 1,
        y: GROUND_Y - DINO_DUCK_HEIGHT + 4,
        width: DINO_DUCK_WIDTH - 3,
        height: DINO_DUCK_HEIGHT - 5,
      }
    : {
        x: DINO_X + 5,
        y: state.dinoY + 8,
        width: DINO_WIDTH - 10,
        height: DINO_HEIGHT - 9,
      };
  const hitbox = {
    x: obstacle.x + 3,
    y: obstacle.y + 2,
    width: obstacle.width - 6,
    height: obstacle.height - 3,
  };
  return overlaps(dino, hitbox);
}

// 推进一小段时间并处理跳跃、障碍移动、得分与碰撞。
function advanceStep(state: GameState, seconds: number): GameState {
  const elapsed = state.elapsed + seconds;
  const score = Math.floor(elapsed * 10);
  const speed = 310 + Math.min(250, score * 0.72);
  const dinoY = Math.min(
    GROUND_Y - DINO_HEIGHT,
    state.dinoY + state.velocityY * seconds + 0.5 * 1500 * seconds * seconds,
  );
  const velocityY =
    dinoY >= GROUND_Y - DINO_HEIGHT ? 0 : state.velocityY + 1500 * seconds;
  const obstacles: Obstacle[] = [];
  for (const obstacle of state.obstacles) {
    const moved = { ...obstacle, x: obstacle.x - speed * seconds };
    if (moved.x + moved.width > -8) obstacles.push(moved);
  }
  let spawnIn = state.spawnIn - seconds;
  if (spawnIn <= 0) {
    obstacles.push(createObstacle(score));
    spawnIn = (410 + Math.random() * 250) / speed;
  }
  const next: GameState = {
    ...state,
    elapsed,
    score,
    speed,
    spawnIn,
    dinoY,
    velocityY,
    ducking: state.ducking && velocityY === 0,
    obstacles,
  };
  for (const obstacle of obstacles) {
    if (collides(next, obstacle)) return { ...next, status: "over" };
  }
  return next;
}

// 按帧耗时推进游戏，并拆分小步以减少障碍碰撞漏检。
export function advance(state: GameState, seconds: number): GameState {
  if (state.status !== "playing" || !Number.isFinite(seconds) || seconds <= 0)
    return state;
  const duration = Math.min(seconds, 0.05);
  const steps = Math.ceil(duration * 120);
  let next = state;
  for (let index = 0; index < steps && next.status === "playing"; index++)
    next = advanceStep(next, duration / steps);
  return next;
}
