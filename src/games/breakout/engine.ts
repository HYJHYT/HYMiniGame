import {
  clampPaddle,
  HEIGHT,
  PADDLE_WIDTH,
  PADDLE_Y,
  RADIUS,
  WIDTH,
} from "./constants";
export { HEIGHT, PADDLE_WIDTH, PADDLE_Y, RADIUS, WIDTH } from "./constants";
export interface Brick {
  x: number;
  y: number;
  width: number;
  height: number;
  row: number;
  alive: boolean;
}
export interface GameState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  paddle: number;
  bricks: Brick[];
  lives: number;
  score: number;
  status: "ready" | "playing" | "won" | "lost";
}
// 创建六行砖块与三条生命，每次重开恢复相同的首版关卡。
export function createGame(): GameState {
  return {
    x: WIDTH / 2,
    y: PADDLE_Y - RADIUS,
    vx: 0,
    vy: 0,
    paddle: WIDTH / 2,
    lives: 3,
    score: 0,
    status: "ready",
    bricks: Array.from({ length: 48 }, (_, i) => ({
      x: 16 + (i % 8) * 56,
      y: 58 + Math.floor(i / 8) * 27,
      width: 52,
      height: 21,
      row: Math.floor(i / 8),
      alive: true,
    })),
  };
}
// 挡板中心始终限制在场内，待发射小球跟随挡板。
export function movePaddle(state: GameState, x: number): GameState {
  if (state.status === "won" || state.status === "lost") return state;
  const paddle = clampPaddle(x);
  return {
    ...state,
    paddle,
    ...(state.status === "ready" ? { x: paddle } : {}),
  };
}
// 每条生命由玩家主动发球，避免失球后没有准备时间。
export function launch(state: GameState): GameState {
  return state.status === "ready"
    ? { ...state, vx: 150, vy: -280, status: "playing" }
    : state;
}
// 圆与矩形检测包含角部，供砖块碰撞复用。
function touches(x: number, y: number, brick: Brick): boolean {
  const dx = x - Math.max(brick.x, Math.min(brick.x + brick.width, x));
  const dy = y - Math.max(brick.y, Math.min(brick.y + brick.height, y));
  return dx * dx + dy * dy <= RADIUS * RADIUS;
}
// 小步推进碰撞，挡板反弹角随击中位置变化；落底扣生命并等待重新发球。
function tick(state: GameState, dt: number): GameState {
  const next = {
    ...state,
    x: state.x + state.vx * dt,
    y: state.y + state.vy * dt,
  };
  if (next.x < RADIUS) {
    next.x = RADIUS;
    next.vx = Math.abs(next.vx);
  }
  if (next.x > WIDTH - RADIUS) {
    next.x = WIDTH - RADIUS;
    next.vx = -Math.abs(next.vx);
  }
  if (next.y < RADIUS) {
    next.y = RADIUS;
    next.vy = Math.abs(next.vy);
  }
  if (
    next.vy > 0 &&
    state.y + RADIUS <= PADDLE_Y &&
    next.y + RADIUS >= PADDLE_Y
  ) {
    const fraction = (PADDLE_Y - RADIUS - state.y) / (next.y - state.y);
    const hitX = state.x + (next.x - state.x) * fraction;
    if (Math.abs(hitX - next.paddle) <= PADDLE_WIDTH / 2 + RADIUS) {
      const offset = Math.max(
        -1,
        Math.min(1, (hitX - next.paddle) / (PADDLE_WIDTH / 2)),
      );
      const speed = Math.min(460, Math.hypot(next.vx, next.vy) + 4);
      let angle = (offset * Math.PI) / 3;
      // 中心接球仍保留横向分量，避免在已清空的列内无限垂直往返。
      if (Math.abs(angle) < 0.12)
        angle = 0.12 * (Math.sign(angle) || Math.sign(next.vx) || 1);
      next.y = PADDLE_Y - RADIUS;
      next.vx = speed * Math.sin(angle);
      next.vy = -speed * Math.cos(angle);
    }
  }
  for (let i = 0; i < next.bricks.length; i++) {
    const brick = next.bricks[i];
    if (!brick.alive || !touches(next.x, next.y, brick)) continue;
    next.bricks = next.bricks.map((b, j) =>
      j === i ? { ...b, alive: false } : b,
    );
    next.score += (6 - brick.row) * 10;
    if (
      state.y <= brick.y - RADIUS ||
      state.y >= brick.y + brick.height + RADIUS
    )
      next.vy = -next.vy;
    else next.vx = -next.vx;
    // 回退到碰撞前位置，防止同一帧穿入相邻砖块。
    next.x = state.x;
    next.y = state.y;
    if (next.bricks.every((b) => !b.alive)) next.status = "won";
    break;
  }
  if (next.y - RADIUS > HEIGHT) {
    next.lives--;
    next.status = next.lives ? "ready" : "lost";
    next.x = next.paddle;
    next.y = PADDLE_Y - RADIUS;
    next.vx = 0;
    next.vy = 0;
  }
  return next;
}
// 每个物理步最多 1/240 秒，避免高速漏碰；限制异常帧耗时。
export function advance(state: GameState, seconds: number): GameState {
  if (state.status !== "playing" || !Number.isFinite(seconds) || seconds <= 0)
    return state;
  const duration = Math.min(seconds, 0.05),
    steps = Math.ceil(duration * 240);
  let next = state;
  for (let i = 0; i < steps && next.status === "playing"; i++)
    next = tick(next, duration / steps);
  return next;
}
