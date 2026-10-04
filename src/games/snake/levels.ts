import { DEFAULT_RACE, type RaceConfig, type RaceSnake } from "./raceEngine";
import type { Point } from "./engine";
import { generateObstacles } from "./levelMaps";
import { readRecord, saveRecord } from "../../shared/storage";
export const LEVEL_COUNT = 10;
const SPAWNS = [
  [4, 4, 1, 0],
  [15, 15, -1, 0],
  [15, 4, 0, 1],
  [4, 15, 0, -1],
  [10, 10, 1, 0],
];

// 按关卡梯度生成独立对局配置，不修改基础配置或上局数据。
export function createLevel(level: number, previous: Point[] = []): RaceConfig {
  if (!Number.isInteger(level) || level < 1 || level > LEVEL_COUNT)
    throw new Error("关卡编号无效");
  const computerCount = Math.min(4, Math.max(1, level - 4));
  const snakes: RaceSnake[] = SPAWNS.slice(0, computerCount + 1).map(
    ([x, y, dx, dy], i) => {
      // 使用分散出生点，各蛇前方均有起步空间。
      return {
        id: i ? `computer-${i}` : "player",
        name: i ? `电脑 ${i}` : "你",
        computer: i > 0,
        body: [0, 1, 2].map((step) => ({ x: x - dx * step, y: y - dy * step })),
        direction: { x: dx, y: dy },
        alive: true,
        score: 0,
      };
    },
  );
  return {
    ...DEFAULT_RACE,
    snakes,
    computerTickMs: level >= 9 ? 150 : 187.5,
    computerStrategy: level === 10 ? "intercept" : "food",
    obstacles: generateObstacles(
      DEFAULT_RACE.size,
      Math.min(level, 5) * 6,
      snakes,
      previous,
    ),
  };
}
// 读取已通关数量，过滤异常或旧存档数据。
export function readCompleted(power = false): number {
  const value = readRecord(power ? "snake-power-levels" : "snake-levels");
  return Number.isFinite(value)
    ? Math.max(0, Math.min(LEVEL_COUNT, Math.floor(value)))
    : 0;
}
// 仅真实获胜才保存进度，失败、平局和未解锁关卡均不解锁。
export function completeLevel(
  completed: number,
  level: number,
  won: boolean,
  power = false,
): number {
  if (!won || level > completed + 1 || level < 1 || level > LEVEL_COUNT)
    return completed;
  const next = Math.max(completed, level);
  saveRecord(power ? "snake-power-levels" : "snake-levels", next);
  return next;
}
