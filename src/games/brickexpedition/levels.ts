import type { Brick, HitDirection, LevelConfig } from "./types";

export const COLUMN_COUNT = 8;
export const BRICK_WIDTH = 52;
export const BRICK_HEIGHT = 21;
export const BRICK_GAP_X = 4;
export const BRICK_GAP_Y = 7;
export const BRICK_LEFT = 16;
export const BRICK_TOP = 58;

// 统一降低所有模式的砖块下落速度，同时保留原有的难度递增比例。
const SCROLL_SPEED_SCALE = 0.7;

const DIRECTIONS: HitDirection[] = ["up", "down", "left", "right"];

export const LEVELS: LevelConfig[] = [
  {
    rows: 4,
    scrollSpeed: 12,
    density: 0.82,
    hardnessRate: 0.08,
    maxHardness: 2,
    directionRate: 0,
    consumesBallRate: 0,
    explosiveRate: 0,
  },
  {
    rows: 4,
    scrollSpeed: 13.5,
    density: 0.84,
    hardnessRate: 0.15,
    maxHardness: 3,
    directionRate: 0,
    consumesBallRate: 0,
    explosiveRate: 0,
  },
  {
    rows: 5,
    scrollSpeed: 15,
    density: 0.84,
    hardnessRate: 0.19,
    maxHardness: 3,
    directionRate: 0.1,
    consumesBallRate: 0,
    explosiveRate: 0,
  },
  {
    rows: 5,
    scrollSpeed: 16.5,
    density: 0.86,
    hardnessRate: 0.22,
    maxHardness: 4,
    directionRate: 0.12,
    consumesBallRate: 0.07,
    explosiveRate: 0,
  },
  {
    rows: 5,
    scrollSpeed: 18,
    density: 0.86,
    hardnessRate: 0.25,
    maxHardness: 4,
    directionRate: 0.15,
    consumesBallRate: 0.09,
    explosiveRate: 0.08,
  },
  {
    rows: 6,
    scrollSpeed: 19.5,
    density: 0.88,
    hardnessRate: 0.28,
    maxHardness: 4,
    directionRate: 0.17,
    consumesBallRate: 0.1,
    explosiveRate: 0.1,
  },
  {
    rows: 6,
    scrollSpeed: 21,
    density: 0.88,
    hardnessRate: 0.31,
    maxHardness: 5,
    directionRate: 0.19,
    consumesBallRate: 0.12,
    explosiveRate: 0.11,
  },
  {
    rows: 7,
    scrollSpeed: 22.5,
    density: 0.9,
    hardnessRate: 0.34,
    maxHardness: 5,
    directionRate: 0.21,
    consumesBallRate: 0.14,
    explosiveRate: 0.13,
  },
  {
    rows: 7,
    scrollSpeed: 24,
    density: 0.9,
    hardnessRate: 0.37,
    maxHardness: 5,
    directionRate: 0.23,
    consumesBallRate: 0.16,
    explosiveRate: 0.15,
  },
  {
    rows: 8,
    scrollSpeed: 25.5,
    density: 0.92,
    hardnessRate: 0.4,
    maxHardness: 5,
    directionRate: 0.25,
    consumesBallRate: 0.18,
    explosiveRate: 0.17,
  },
];

// 返回对应关卡配置；第十关后持续提高速度、密度和特殊砖比例，并应用统一的速度倍率。
export function getLevelConfig(level: number): LevelConfig {
  if (level <= LEVELS.length) {
    const config = LEVELS[Math.max(0, level - 1)];
    return { ...config, scrollSpeed: config.scrollSpeed * SCROLL_SPEED_SCALE };
  }
  const endlessLevel = level - LEVELS.length;
  return {
    rows: Math.min(10, 7 + Math.floor(endlessLevel / 3)),
    scrollSpeed: (25.5 + endlessLevel * 1.15) * SCROLL_SPEED_SCALE,
    density: Math.min(0.98, 0.92 + endlessLevel * 0.008),
    hardnessRate: Math.min(0.68, 0.4 + endlessLevel * 0.018),
    maxHardness: 5,
    directionRate: Math.min(0.38, 0.25 + endlessLevel * 0.012),
    consumesBallRate: Math.min(0.3, 0.18 + endlessLevel * 0.01),
    explosiveRate: Math.min(0.32, 0.17 + endlessLevel * 0.012),
  };
}

// 用固定种子生成可复现的关卡砖阵，并让特殊属性能自然叠加。
export function createBricks(level: number): Brick[] {
  const config = getLevelConfig(level);
  const bricks: Brick[] = [];
  for (let row = 0; row < config.rows; row++) {
    for (let column = 0; column < COLUMN_COUNT; column++) {
      const seed = (level * 31 + row * 47 + column * 19) % 101;
      const densitySeed = (seed * 7 + row * 13 + column * 5) % 101;
      const compositeBrick = level >= 7 && row === 1 && column === 3;
      if (densitySeed / 100 > config.density && !compositeBrick) continue;

      const hardnessSeed = (seed * 11 + 23) % 101;
      const hp =
        compositeBrick
          ? Math.min(3, config.maxHardness)
          : hardnessSeed / 100 < config.hardnessRate
          ? 2 + ((seed + row + column) % (config.maxHardness - 1))
          : 1;
      const directionSeed = (seed * 17 + 41) % 101;
      const consumesBallSeed = (seed * 23 + 59) % 101;
      const explosiveSeed = (seed * 29 + 71) % 101;
      const requiredSide: HitDirection | null = compositeBrick
        ? "up"
        : directionSeed / 100 < config.directionRate
          ? DIRECTIONS[(seed + row + column) % DIRECTIONS.length]
          : null;

      bricks.push({
        id: `${level}-${row}-${column}`,
        row,
        column,
        x: BRICK_LEFT + column * (BRICK_WIDTH + BRICK_GAP_X),
        y: BRICK_TOP + row * (BRICK_HEIGHT + BRICK_GAP_Y),
        width: BRICK_WIDTH,
        height: BRICK_HEIGHT,
        hp,
        maxHp: hp,
        requiredSide,
        consumesBall:
          compositeBrick || consumesBallSeed / 100 < config.consumesBallRate,
        explosive: compositeBrick || explosiveSeed / 100 < config.explosiveRate,
      });
    }
  }
  return bricks;
}
