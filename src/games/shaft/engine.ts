export const WIDTH = 360;
export const HEIGHT = 520;
export const PLAYER_WIDTH = 24;
export const PLAYER_HEIGHT = 30;
// 井道内墙之间给角色中心保留的横向活动范围。
export const PLAYFIELD_LEFT = 40;
export const PLAYFIELD_RIGHT = 320;
// 平台离两侧墙留出一个角色宽度，避免角色被平台卡在墙边。
export const PLATFORM_LEFT = PLAYFIELD_LEFT + PLAYER_WIDTH;
export const PLATFORM_RIGHT = PLAYFIELD_RIGHT - PLAYER_WIDTH;
// 顶部锯齿固定在画面顶部，尖端延伸到第 33 个画布单位。
export const CEILING_Y = 0;
export const CEILING_HEIGHT = 33;
// 平台从每秒 24 个画布单位开始上升，逐渐加速并限制最高速度。
export const INITIAL_SCROLL_SPEED = 24;
export const SCROLL_ACCELERATION = 0.6;
export const MAX_SCROLL_SPEED = 90;
// 前四层用更宽的平台帮助玩家熟悉移动和下落。
export const BEGINNER_PLATFORM_COUNT = 4;
// 每层平台中心最多横向错开 60 个画布单位。
export const MAX_PLATFORM_SHIFT = 120;
// 降低横移速度，让玩家更容易停在平台上方。
export const PLAYER_MOVE_SPEED = 165;
export const MAX_HEALTH = 3;
export const PLATFORM_GAP = 116;

export type PlatformType = "normal" | "fragile" | "spike" | "spring" | "moving";
export type GameStatus = "ready" | "playing" | "paused" | "over";

export interface Platform {
  id: number;
  x: number;
  y: number;
  width: number;
  type: PlatformType;
  direction: -1 | 1;
  speed: number;
}

export interface GameState {
  playerX: number;
  playerY: number;
  velocityY: number;
  platforms: Platform[];
  score: number;
  health: number;
  status: GameStatus;
  cameraY: number;
  elapsedSeconds: number;
  lastLandingY: number;
  ignoredPlatformId: number | null;
  nextPlatformId: number;
}

// 根据随机数生成平台类型、宽度和横向移动参数。
function createPlatform(
  id: number,
  y: number,
  previousX: number,
  previousWidth: number,
  random: () => number,
  first = false,
): Platform {
  const beginner = id < BEGINNER_PLATFORM_COUNT;
  const width = first
    ? 142
    : beginner
      ? 120 + Math.floor(random() * 27)
      : 82 + Math.floor(random() * 45);
  const center =
    previousX + previousWidth / 2 + (random() - 0.5) * MAX_PLATFORM_SHIFT;
  const x = first
    ? (WIDTH - width) / 2
    : Math.max(
        PLATFORM_LEFT,
        Math.min(PLATFORM_RIGHT - width, center - width / 2),
      );
  const roll = random();
  const type: PlatformType = beginner
    ? "normal"
    : roll < 0.48
      ? "normal"
      : roll < 0.65
        ? "fragile"
        : roll < 0.8
          ? "spike"
          : roll < 0.92
            ? "spring"
            : "moving";
  return {
    id,
    x,
    y,
    width,
    type,
    direction: random() < 0.5 ? -1 : 1,
    speed: type === "moving" ? 35 + random() * 35 : 0,
  };
}

// 创建首局状态并铺设一串初始平台。
export function createGame(random: () => number = Math.random): GameState {
  const platforms: Platform[] = [];
  let id = 0;
  let previousX = (WIDTH - 142) / 2;
  let previousWidth = 142;
  for (let row = 0; row < 5; row++) {
    const platform = createPlatform(
      id++,
      250 + row * PLATFORM_GAP,
      previousX,
      previousWidth,
      random,
      row === 0,
    );
    platforms.push(platform);
    previousX = platform.x;
    previousWidth = platform.width;
  }
  return {
    playerX: WIDTH / 2,
    playerY: 94,
    velocityY: 0,
    platforms,
    score: 0,
    health: MAX_HEALTH,
    status: "ready",
    cameraY: 0,
    elapsedSeconds: 0,
    lastLandingY: 94,
    ignoredPlatformId: null,
    nextPlatformId: id,
  };
}

// 开始或继续游戏；结束状态会重新开始一局。
export function beginGame(state: GameState): GameState {
  if (state.status === "over") return createGame();
  if (state.status === "ready" || state.status === "paused")
    return { ...state, status: "playing" };
  return state;
}

// 在进行中暂停，其余可继续状态恢复游戏。
export function togglePause(state: GameState): GameState {
  if (state.status === "playing") return { ...state, status: "paused" };
  return beginGame(state);
}

// 从当前平台落下，暂时忽略脚下平台的碰撞。
export function dropThrough(state: GameState): GameState {
  if (state.status !== "playing") return state;
  const footY = state.playerY + PLAYER_HEIGHT;
  const platform = state.platforms.find(
    (candidate) =>
      Math.abs(footY - candidate.y) <= 1 &&
      state.playerX + PLAYER_WIDTH / 2 > candidate.x &&
      state.playerX - PLAYER_WIDTH / 2 < candidate.x + candidate.width,
  );
  if (!platform) return state;
  return {
    ...state,
    playerY: state.playerY + 1,
    velocityY: 100,
    ignoredPlatformId: platform.id,
  };
}

// 更新移动平台位置，并在井壁处反向。
function movePlatforms(platforms: Platform[], seconds: number): Platform[] {
  return platforms.map((platform) => {
    if (platform.type !== "moving") return platform;
    let x = platform.x + platform.direction * platform.speed * seconds;
    let direction = platform.direction;
    if (x < PLATFORM_LEFT) {
      x = PLATFORM_LEFT;
      direction = 1;
    } else if (x + platform.width > PLATFORM_RIGHT) {
      x = PLATFORM_RIGHT - platform.width;
      direction = -1;
    }
    return { ...platform, x, direction };
  });
}

// 根据有效游戏时间计算上升速度，暂停期间不计时。
export function scrollSpeed(elapsedSeconds: number): number {
  return Math.min(
    MAX_SCROLL_SPEED,
    INITIAL_SCROLL_SPEED + Math.max(0, elapsedSeconds) * SCROLL_ACCELERATION,
  );
}

// 推进重力和碰撞，并通过统一场景滚动让平台持续上升。
export function advance(
  state: GameState,
  seconds: number,
  horizontal: -1 | 0 | 1 = 0,
  random: () => number = Math.random,
): GameState {
  if (state.status !== "playing" || !Number.isFinite(seconds) || seconds <= 0)
    return state;

  const dt = Math.min(seconds, 0.05);
  const platforms = movePlatforms(state.platforms, dt);
  const previousY = state.playerY;
  const velocityY = state.velocityY + 920 * dt;
  let playerX = Math.max(
    PLAYFIELD_LEFT,
    Math.min(
      PLAYFIELD_RIGHT,
      state.playerX + horizontal * PLAYER_MOVE_SPEED * dt,
    ),
  );
  let playerY = previousY + velocityY * dt;
  let nextVelocityY = velocityY;
  let score = state.score;
  let health = state.health;
  let lastLandingY = state.lastLandingY;
  let ignoredPlatformId = state.ignoredPlatformId;
  let landedOnSpike = false;
  let landedOnFragile: number | null = null;
  const previousBottom = previousY + PLAYER_HEIGHT;
  const nextBottom = playerY + PLAYER_HEIGHT;

  if (velocityY > 0) {
    const landing = platforms.find(
      (platform) =>
        platform.id !== state.ignoredPlatformId &&
        previousBottom <= platform.y &&
        nextBottom >= platform.y &&
        playerX + PLAYER_WIDTH / 2 > platform.x &&
        playerX - PLAYER_WIDTH / 2 < platform.x + platform.width,
    );
    if (landing) {
      playerY = landing.y - PLAYER_HEIGHT;
      nextVelocityY = 0;
      ignoredPlatformId = null;
      const reachedNewDepth = landing.y > lastLandingY;
      if (reachedNewDepth) {
        score++;
        lastLandingY = landing.y;
      }
      if (landing.type === "normal" && reachedNewDepth)
        health = Math.min(MAX_HEALTH, health + 1);
      if (landing.type === "spike" && reachedNewDepth) {
        health--;
        landedOnSpike = true;
      }
      if (landing.type === "spring") {
        nextVelocityY = -440;
      }
      if (landing.type === "fragile") landedOnFragile = landing.id;
    }
  }

  if (ignoredPlatformId !== null) {
    const ignoredPlatform = platforms.find(
      (platform) => platform.id === ignoredPlatformId,
    );
    if (!ignoredPlatform || playerY + PLAYER_HEIGHT > ignoredPlatform.y + 12)
      ignoredPlatformId = null;
  }

  const elapsedSeconds = state.elapsedSeconds + dt;
  const cameraY = state.cameraY + scrollSpeed(state.elapsedSeconds + dt / 2) * dt;
  let nextPlatformId = state.nextPlatformId;
  let nextPlatforms = platforms.filter((platform) => platform.id !== landedOnFragile);
  while (
    nextPlatforms.length &&
    Math.max(...nextPlatforms.map((platform) => platform.y)) <
      cameraY + HEIGHT + 150
  ) {
    const lastPlatform = nextPlatforms.reduce((last, current) =>
      current.y > last.y ? current : last,
    );
    nextPlatforms.push(
      createPlatform(
        nextPlatformId++,
        lastPlatform.y + PLATFORM_GAP + Math.floor(random() * 17),
        lastPlatform.x,
        lastPlatform.width,
        random,
      ),
    );
  }
  nextPlatforms = nextPlatforms.filter((platform) => platform.y >= cameraY - 72);
  const playerScreenY = playerY - cameraY;
  const caughtByCeiling = playerScreenY <= CEILING_Y + CEILING_HEIGHT;
  const fellOffScreen = playerScreenY >= HEIGHT;
  const status: GameStatus =
    health <= 0 || caughtByCeiling || fellOffScreen ? "over" : "playing";

  return {
    ...state,
    playerX,
    playerY,
    velocityY: nextVelocityY,
    platforms: nextPlatforms,
    score,
    health,
    status,
    cameraY,
    elapsedSeconds,
    lastLandingY,
    ignoredPlatformId,
    nextPlatformId,
  };
}
