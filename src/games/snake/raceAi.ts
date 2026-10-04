import { equal, type Point } from "./engine";
import {
  inside,
  validDirection,
  type RaceConfig,
  type RaceSnake,
  type RaceState,
} from "./raceEngine";
const DIRECTIONS: Point[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];
// 将二维坐标编码为搜索用索引。
function key(point: Point, size: number): number {
  return point.y * size + point.x;
}
// 广度优先搜索可达空间与到食物的距离，避免选择只进不出的狭窄区域。
function search(
  start: Point,
  blocked: Set<number>,
  food: Point | null,
  size: number,
) {
  const queue = [{ ...start, distance: 0 }],
    visited = new Set<number>([key(start, size)]);
  let distance = Infinity;
  for (let i = 0; i < queue.length; i++) {
    const point = queue[i];
    if (food && equal(point, food))
      distance = Math.min(distance, point.distance);
    for (const direction of DIRECTIONS) {
      const next = { x: point.x + direction.x, y: point.y + direction.y };
      const id = key(next, size);
      if (!inside(next, size) || blocked.has(id) || visited.has(id)) continue;
      visited.add(id);
      queue.push({ ...next, distance: point.distance + 1 });
    }
  }
  return { space: visited.size, distance };
}
// 各电脑读取同一帧旧局面，寻路抢食并尽量避开其他蛇下一步可能出现的蛇头。
export function chooseRaceDirection(
  state: RaceState,
  snake: RaceSnake,
  config: RaceConfig,
  item: Point | null = null,
): Point {
  const blocked = new Set(config.obstacles.map((p) => key(p, config.size))),
    danger = new Set<number>();
  for (const other of state.snakes) {
    if (!other.alive) continue;
    for (const p of other.body) blocked.add(key(p, config.size));
    if (other.id === snake.id) continue;
    for (const direction of DIRECTIONS)
      if (validDirection(direction, other.direction))
        danger.add(
          key(
            {
              x: other.body[0].x + direction.x,
              y: other.body[0].y + direction.y,
            },
            config.size,
          ),
        );
  }
  let best = -Infinity,
    chosen = snake.direction;
  const player = state.snakes.find((other) => !other.computer && other.alive);
  let target: Point | null = null;
  if (config.computerStrategy === "intercept" && player) {
    // 根据公开蛇头朝向预测前方，不读取尚未执行的玩家输入；不同电脑错开目标。
    const lead = 2 + (state.snakes.indexOf(snake) % 3);
    const predicted = {
      x: player.body[0].x + player.direction.x * lead,
      y: player.body[0].y + player.direction.y * lead,
    };
    if (
      inside(predicted, config.size) &&
      !blocked.has(key(predicted, config.size))
    )
      target = predicted;
  }
  for (const direction of DIRECTIONS) {
    if (!validDirection(direction, snake.direction)) continue;
    const head = {
      x: snake.body[0].x + direction.x,
      y: snake.body[0].y + direction.y,
    };
    if (!inside(head, config.size) || blocked.has(key(head, config.size)))
      continue;
    const route = search(head, blocked, state.food, config.size);
    const itemRoute = item ? search(head, blocked, item, config.size) : null;
    // 食物和道具比较路径成本，道具略有吸引力，但不覆盖碰撞与困死惩罚。
    const distance = Math.min(
      route.distance,
      itemRoute ? Math.max(0, itemRoute.distance - 3) : Infinity,
    );
    let score =
      (danger.has(key(head, config.size)) ? -10000 : 0) +
      (route.space < snake.body.length + 2 ? -2000 : 0) +
      Math.min(route.space, 40) -
      (Number.isFinite(distance) ? distance * 5 : 500);
    if (target) {
      const pursuit = search(head, blocked, target, config.size);
      if (Number.isFinite(pursuit.distance))
        score += 300 - pursuit.distance * 15;
    }
    if (score > best) {
      best = score;
      chosen = direction;
    }
  }
  return chosen;
}
