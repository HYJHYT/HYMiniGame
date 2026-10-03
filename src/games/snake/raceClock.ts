import type { RaceConfig, RaceSnake } from "./raceEngine";
export interface RaceClock {
  next: Record<string, number>;
  interval: Record<string, number>;
}

// 为每条蛇建立独立移动期限，重开时从零开始计时。
export function createRaceClock(config: RaceConfig): RaceClock {
  const clock: RaceClock = { next: {}, interval: {} };
  for (const snake of config.snakes) {
    const interval = snake.computer ? config.computerTickMs : config.tickMs;
    if (!Number.isFinite(interval) || interval <= 0)
      throw new Error("移动间隔必须是正数");
    clock.interval[snake.id] = interval;
    clock.next[snake.id] = interval;
  }
  return clock;
}

// 按时间顺序取出下一批到期蛇；相同期限同时返回，避免渲染帧率改变碰撞顺序。
export function nextRaceEvent(
  clock: RaceClock,
  snakes: RaceSnake[],
  until: number,
): Set<string> | null {
  const alive = snakes.filter((snake) => snake.alive);
  const time = Math.min(...alive.map((snake) => clock.next[snake.id]));
  if (!Number.isFinite(time) || time > until + 1e-7) return null;
  const ids = new Set<string>();
  for (const snake of alive)
    if (Math.abs(clock.next[snake.id] - time) < 1e-7) {
      ids.add(snake.id);
      clock.next[snake.id] += clock.interval[snake.id];
    }
  return ids;
}
