import type { Point } from "./engine";
import type { RaceSnake } from "./raceEngine";

// 检查所有非障碍格是否四向连通，避免随机地图产生封闭空区。
export function connected(size: number, blocked: Set<number>): boolean {
  let start = 0;
  while (blocked.has(start)) start++;
  const queue = [start],
    seen = new Set([start]);
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i],
      x = cell % size,
      y = Math.floor(cell / size);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx,
        ny = y + dy,
        n = ny * size + nx;
      if (
        nx < 0 ||
        ny < 0 ||
        nx >= size ||
        ny >= size ||
        blocked.has(n) ||
        seen.has(n)
      )
        continue;
      seen.add(n);
      queue.push(n);
    }
  }
  return seen.size === size * size - blocked.size;
}

// 保护身体周边及出生方向前五格，保证每条蛇有转向和起步空间。
export function spawnSafety(size: number, snakes: RaceSnake[]): Set<number> {
  const safe = new Set<number>();
  for (const snake of snakes) {
    const points = [...snake.body];
    for (let step = 1; step <= 5; step++)
      points.push({
        x: snake.body[0].x + snake.direction.x * step,
        y: snake.body[0].y + snake.direction.y * step,
      });
    for (const p of points)
      for (const [dx, dy] of [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const x = p.x + dx,
          y = p.y + dy;
        if (x >= 0 && y >= 0 && x < size && y < size) safe.add(y * size + x);
      }
  }
  return safe;
}

// 随机打乱候选格并逐个验证连通性；排除上局的一格障碍，确保重试布局变化。
export function generateObstacles(
  size: number,
  count: number,
  snakes: RaceSnake[],
  previous: Point[] = [],
): Point[] {
  const safe = spawnSafety(size, snakes),
    candidates: number[] = [],
    blocked = new Set<number>();
  if (previous.length) safe.add(previous[0].y * size + previous[0].x);
  for (let i = 0; i < size * size; i++) if (!safe.has(i)) candidates.push(i);
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  for (const cell of candidates) {
    blocked.add(cell);
    if (!connected(size, blocked)) blocked.delete(cell);
    if (blocked.size === count) break;
  }
  if (blocked.size !== count)
    throw new Error("无法生成满足出生空间和连通性要求的地图");
  return [...blocked].map((cell) => ({
    x: cell % size,
    y: Math.floor(cell / size),
  }));
}
