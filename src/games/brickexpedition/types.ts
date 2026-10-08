export type HitDirection = "up" | "down" | "left" | "right";
export type UpgradeType = "big" | "fast" | "split";
export type GameStatus = "ready" | "playing" | "upgrade" | "lost";

export interface Brick {
  id: string;
  row: number;
  column: number;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  requiredSide: HitDirection | null;
  consumesBall: boolean;
  explosive: boolean;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface UpgradeLevels {
  big: number;
  fast: number;
  split: number;
}

export interface LevelConfig {
  rows: number;
  scrollSpeed: number;
  density: number;
  hardnessRate: number;
  maxHardness: number;
  directionRate: number;
  consumesBallRate: number;
  explosiveRate: number;
}

export interface ExpeditionState {
  level: number;
  lives: number;
  score: number;
  paddle: number;
  bricks: Brick[];
  balls: Ball[];
  upgrades: UpgradeLevels;
  status: GameStatus;
  respawnTimer: number;
  nextBallId: number;
  breachedRows: number[];
}
