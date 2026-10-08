import {
  clampPaddle,
  HEIGHT,
  PADDLE_WIDTH,
  PADDLE_Y,
  RADIUS,
  WIDTH,
} from "../breakout/constants";
import { createBricks, getLevelConfig } from "./levels";
import type {
  Ball,
  Brick,
  ExpeditionState,
  HitDirection,
  UpgradeLevels,
  UpgradeType,
} from "./types";

export const CAMPAIGN_LEVELS = 10;
export const STARTING_LIVES = 3;
// 限制同时在场的小球数量，避免分裂强化过快清空砖阵。
export const MAX_BALLS = 3;
// 三类强化的等级上限，供界面禁用已满级选项时复用。
export const UPGRADE_LIMITS = { big: 4, fast: 5, split: 5 } as const;
// 每级分裂强化增加的概率及其满级上限。
const SPLIT_CHANCE_PER_LEVEL = 0.04;
const MAX_SPLIT_CHANCE = 0.2;
const RESPAWN_DELAY = 0.75;
const BRICK_FLOOR = HEIGHT - 2;

// 按当前球强化计算半径，限制最大尺寸以保留场地操作空间。
export function ballRadius(upgrades: UpgradeLevels): number {
  return Math.min(12, RADIUS + upgrades.big * 1.2);
}

// 按当前球速强化返回速度倍率。
export function ballSpeedScale(upgrades: UpgradeLevels): number {
  return 1 + upgrades.fast * 0.1;
}

// 按当前分裂强化返回每次反弹的分裂概率，满级最高为百分之二十。
export function splitChance(upgrades: UpgradeLevels): number {
  return Math.min(MAX_SPLIT_CHANCE, upgrades.split * SPLIT_CHANCE_PER_LEVEL);
}

// 创建位于挡板上方的待发射球。
function createBall(id: number, paddle: number): Ball {
  return { id, x: paddle, y: PADDLE_Y - RADIUS, vx: 0, vy: 0 };
}

// 用指定关卡、生命和强化状态创建一局。
function createState(
  level: number,
  upgrades: UpgradeLevels,
  lives: number,
  score: number,
): ExpeditionState {
  const paddle = WIDTH / 2;
  return {
    level,
    lives,
    score,
    paddle,
    bricks: createBricks(level),
    balls: [createBall(0, paddle)],
    upgrades: { ...upgrades },
    status: "ready",
    respawnTimer: 0,
    nextBallId: 1,
    breachedRows: [],
  };
}

// 创建从第一关开始的新远征。
export function createGame(): ExpeditionState {
  return createState(1, { big: 0, fast: 0, split: 0 }, STARTING_LIVES, 0);
}

// 复制状态及其砖块、小球，避免推进时修改 Vue 当前帧的数据。
function cloneState(state: ExpeditionState): ExpeditionState {
  const bricks: Brick[] = [];
  const balls: Ball[] = [];
  for (const brick of state.bricks) bricks.push({ ...brick });
  for (const ball of state.balls) balls.push({ ...ball });
  return {
    ...state,
    bricks,
    balls,
    upgrades: { ...state.upgrades },
    breachedRows: [...state.breachedRows],
  };
}

// 统一发射静止小球，并按球速强化调整初始速度。
function launchBall(ball: Ball, state: ExpeditionState): void {
  if (ball.vx !== 0 || ball.vy !== 0) return;
  const scale = ballSpeedScale(state.upgrades);
  ball.x = state.paddle;
  ball.y = PADDLE_Y - ballRadius(state.upgrades);
  ball.vx = 145 * scale;
  ball.vy = -270 * scale;
}

// 开始当前关卡或从关卡准备状态发射所有小球。
export function launch(state: ExpeditionState): ExpeditionState {
  if (state.status !== "ready") return state;
  const next = cloneState(state);
  next.status = "playing";
  for (const ball of next.balls) launchBall(ball, next);
  return next;
}

// 移动挡板并在准备阶段让待发射球保持跟随。
export function movePaddle(state: ExpeditionState, x: number): ExpeditionState {
  if (state.status === "lost" || state.status === "upgrade") return state;
  const next = cloneState(state);
  next.paddle = clampPaddle(x);
  for (const ball of next.balls) {
    if (ball.vx === 0 && ball.vy === 0) {
      ball.x = next.paddle;
      ball.y = PADDLE_Y - ballRadius(next.upgrades);
    }
  }
  return next;
}

// 应用关卡奖励，并在第十关后开启不再提供强化的无尽关卡。
export function chooseUpgrade(
  state: ExpeditionState,
  upgrade: UpgradeType,
): ExpeditionState {
  if (state.status !== "upgrade") return state;
  const upgrades = { ...state.upgrades };
  if (upgrade === "big")
    upgrades.big = Math.min(UPGRADE_LIMITS.big, upgrades.big + 1);
  else if (upgrade === "fast")
    upgrades.fast = Math.min(UPGRADE_LIMITS.fast, upgrades.fast + 1);
  else upgrades.split = Math.min(UPGRADE_LIMITS.split, upgrades.split + 1);
  return createState(state.level + 1, upgrades, STARTING_LIVES, state.score);
}

// 检查圆形小球是否碰到矩形砖块。
function touchesBrick(
  x: number,
  y: number,
  radius: number,
  brick: Brick,
): boolean {
  const nearestX = Math.max(brick.x, Math.min(brick.x + brick.width, x));
  const nearestY = Math.max(brick.y, Math.min(brick.y + brick.height, y));
  const dx = x - nearestX;
  const dy = y - nearestY;
  return dx * dx + dy * dy <= radius * radius;
}

// 根据碰撞前的位置判断小球是从砖块哪一侧进入。
function contactSide(
  x: number,
  y: number,
  vx: number,
  vy: number,
  radius: number,
  brick: Brick,
): HitDirection {
  if (y + radius <= brick.y) return "up";
  if (y - radius >= brick.y + brick.height) return "down";
  if (x + radius <= brick.x) return "left";
  if (x - radius >= brick.x + brick.width) return "right";
  const horizontalDepth = Math.min(
    Math.abs(x - brick.x),
    Math.abs(x - (brick.x + brick.width)),
  );
  const verticalDepth = Math.min(
    Math.abs(y - brick.y),
    Math.abs(y - (brick.y + brick.height)),
  );
  if (horizontalDepth < verticalDepth) return vx >= 0 ? "left" : "right";
  return vy >= 0 ? "up" : "down";
}

// 按碰撞面反弹小球，并将球心移回砖块外侧防止连续触发。
function bounceFromBrick(
  ball: Ball,
  brick: Brick,
  side: HitDirection,
  radius: number,
): void {
  if (side === "up") {
    ball.y = brick.y - radius;
    ball.vy = -Math.abs(ball.vy);
  } else if (side === "down") {
    ball.y = brick.y + brick.height + radius;
    ball.vy = Math.abs(ball.vy);
  } else if (side === "left") {
    ball.x = brick.x - radius;
    ball.vx = -Math.abs(ball.vx);
  } else {
    ball.x = brick.x + brick.width + radius;
    ball.vx = Math.abs(ball.vx);
  }
}

// 查找同一砖阵内指定行列的存活砖块。
function findBrickIndex(bricks: Brick[], row: number, column: number): number {
  for (let index = 0; index < bricks.length; index++) {
    const brick = bricks[index];
    if (brick.hp > 0 && brick.row === row && brick.column === column)
      return index;
  }
  return -1;
}

// 对目标砖块造成一点伤害，并递归处理爆裂砖的四向连锁伤害。
function damageBrick(
  bricks: Brick[],
  index: number,
  exploded: Set<string>,
): number {
  const brick = bricks[index];
  if (!brick || brick.hp <= 0) return 0;
  brick.hp--;
  let score = 10;
  if (brick.hp > 0) return score;
  score += 30;
  if (!brick.explosive || exploded.has(brick.id)) return score;
  exploded.add(brick.id);
  const offsets: Array<[number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [rowOffset, columnOffset] of offsets) {
    const neighbor = findBrickIndex(
      bricks,
      brick.row + rowOffset,
      brick.column + columnOffset,
    );
    if (neighbor >= 0) score += damageBrick(bricks, neighbor, exploded);
  }
  return score;
}

// 在反弹时按分裂强化概率生成一颗方向略有偏差的新球。
function maybeSplitBall(
  ball: Ball,
  state: ExpeditionState,
  activeCount: number,
): Ball | null {
  if (activeCount >= MAX_BALLS || Math.random() >= splitChance(state.upgrades))
    return null;
  const angle = Math.atan2(ball.vy, ball.vx) + 0.28;
  const speed = Math.hypot(ball.vx, ball.vy);
  const split: Ball = {
    id: state.nextBallId++,
    x: ball.x + Math.sign(ball.vx || 1) * 2,
    y: ball.y - 2,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
  };
  return split;
}

// 处理砖行触底，每行只扣一次生命并移除整行砖块。
function handleBottomRows(state: ExpeditionState): void {
  const crossedRows = new Set<number>();
  for (const brick of state.bricks) {
    if (brick.y + brick.height >= BRICK_FLOOR) crossedRows.add(brick.row);
  }
  if (crossedRows.size === 0) return;

  for (const row of crossedRows) {
    if (state.breachedRows.includes(row)) continue;
    state.breachedRows.push(row);
    state.lives--;
  }
  const remaining: Brick[] = [];
  for (const brick of state.bricks) {
    if (!crossedRows.has(brick.row)) remaining.push(brick);
  }
  state.bricks = remaining;
  if (state.lives <= 0) state.status = "lost";
}

// 删除已经打碎的砖块，保留仍有耐久的砖块。
function removeDestroyedBricks(state: ExpeditionState): void {
  const remaining: Brick[] = [];
  for (const brick of state.bricks) {
    if (brick.hp > 0) remaining.push(brick);
  }
  state.bricks = remaining;
}

// 推进一小步的砖块下移、球体碰撞、分裂和自动续球。
function tick(state: ExpeditionState, seconds: number): void {
  const radius = ballRadius(state.upgrades);
  const topmostBrickY = state.bricks.reduce(
    (topmostY, brick) =>
      brick.hp > 0 ? Math.min(topmostY, brick.y) : topmostY,
    Number.POSITIVE_INFINITY,
  );
  // 所有存活球都在砖阵上方时暂停砖潮，避免回落期间继续压缩生存空间。
  const allBallsAboveBricks =
    state.balls.length > 0 &&
    topmostBrickY < Number.POSITIVE_INFINITY &&
    state.balls.every((ball) => ball.y + radius < topmostBrickY);
  const scrollSpeed = allBallsAboveBricks
    ? 0
    : getLevelConfig(state.level).scrollSpeed;
  for (const brick of state.bricks) brick.y += scrollSpeed * seconds;
  handleBottomRows(state);
  if (state.status !== "playing") return;

  const nextBalls: Ball[] = [];
  const splitBalls: Ball[] = [];
  const hadBalls = state.balls.length > 0;
  for (const source of state.balls) {
    const ball = { ...source };
    const oldX = ball.x;
    const oldY = ball.y;
    const oldVx = ball.vx;
    const oldVy = ball.vy;
    ball.x += ball.vx * seconds;
    ball.y += ball.vy * seconds;
    let bounced = false;

    if (ball.x < radius) {
      ball.x = radius;
      ball.vx = Math.abs(ball.vx);
      bounced = true;
    } else if (ball.x > WIDTH - radius) {
      ball.x = WIDTH - radius;
      ball.vx = -Math.abs(ball.vx);
      bounced = true;
    }
    if (ball.y < radius) {
      ball.y = radius;
      ball.vy = Math.abs(ball.vy);
      bounced = true;
    }

    if (
      ball.vy > 0 &&
      oldY + radius <= PADDLE_Y &&
      ball.y + radius >= PADDLE_Y
    ) {
      const fraction = (PADDLE_Y - radius - oldY) / (ball.y - oldY);
      const hitX = oldX + (ball.x - oldX) * fraction;
      if (Math.abs(hitX - state.paddle) <= PADDLE_WIDTH / 2 + radius) {
        const offset = Math.max(
          -1,
          Math.min(1, (hitX - state.paddle) / (PADDLE_WIDTH / 2)),
        );
        const speed = Math.hypot(ball.vx, ball.vy);
        let angle = (offset * Math.PI) / 3;
        if (Math.abs(angle) < 0.12)
          angle = 0.12 * (Math.sign(angle) || Math.sign(ball.vx) || 1);
        ball.x = hitX;
        ball.y = PADDLE_Y - radius;
        ball.vx = speed * Math.sin(angle);
        ball.vy = -speed * Math.cos(angle);
        bounced = true;
      }
    }

    let consumed = false;
    for (let index = 0; index < state.bricks.length; index++) {
      const brick = state.bricks[index];
      if (brick.hp <= 0 || !touchesBrick(ball.x, ball.y, radius, brick))
        continue;
      const side = contactSide(oldX, oldY, oldVx, oldVy, radius, brick);
      const validHit = !brick.requiredSide || brick.requiredSide === side;
      if (validHit) {
        state.score += damageBrick(state.bricks, index, new Set<string>());
        consumed = brick.consumesBall;
      }
      if (!consumed) {
        bounceFromBrick(ball, brick, side, radius);
        bounced = true;
      }
      break;
    }
    if (consumed || ball.y - radius > HEIGHT) continue;

    if (bounced) {
      const split = maybeSplitBall(
        ball,
        state,
        state.balls.length + splitBalls.length,
      );
      if (split) splitBalls.push(split);
    }
    nextBalls.push(ball);
  }
  state.balls = nextBalls.concat(splitBalls);
  removeDestroyedBricks(state);

  if (state.balls.length === 0) {
    if (hadBalls) state.respawnTimer = RESPAWN_DELAY;
    else {
      state.respawnTimer = Math.max(0, state.respawnTimer - seconds);
      if (state.respawnTimer === 0) {
        const ball = createBall(state.nextBallId++, state.paddle);
        launchBall(ball, state);
        state.balls.push(ball);
      }
    }
  }

  if (state.bricks.length === 0) {
    if (state.level <= CAMPAIGN_LEVELS) state.status = "upgrade";
    else {
      const next = createState(
        state.level + 1,
        state.upgrades,
        state.lives,
        state.score,
      );
      next.status = "playing";
      for (const ball of next.balls) launchBall(ball, next);
      Object.assign(state, next);
    }
  }
}

// 按经过时间细分物理更新，避免快速小球穿过砖块。
export function advance(
  state: ExpeditionState,
  seconds: number,
): ExpeditionState {
  if (
    state.status !== "playing" ||
    !Number.isFinite(seconds) ||
    seconds <= 0
  )
    return state;
  const duration = Math.min(seconds, 0.05);
  const steps = Math.ceil(duration * 240);
  const stepDuration = duration / steps;
  const next = cloneState(state);
  for (let step = 0; step < steps && next.status === "playing"; step++)
    tick(next, stepDuration);
  return next;
}
