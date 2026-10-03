import { equal, foodFor, type Point } from "./engine";

export interface RaceSnake {
  id: string;
  name: string;
  computer: boolean;
  body: Point[];
  direction: Point;
  alive: boolean;
  score: number;
}
export interface RaceConfig {
  size: number;
  tickMs: number;
  // 电脑每格间隔独立配置；187.5ms 对应玩家 150ms 的 80% 速度。
  computerTickMs: number;
  durationMs: number;
  snakes: RaceSnake[];
  obstacles: Point[];
  // 第十关改用基于可见位置的围堵策略，其他关卡优先抢食。
  computerStrategy?: "food" | "intercept";
}
export interface RaceState {
  snakes: RaceSnake[];
  food: Point | null;
  result: string;
}
export const DEFAULT_RACE: RaceConfig = {
  size: 20,
  tickMs: 150,
  computerTickMs: 187.5,
  durationMs: 60000,
  obstacles: [],
  snakes: [
    {
      id: "player",
      name: "你",
      computer: false,
      body: [
        { x: 4, y: 6 },
        { x: 3, y: 6 },
        { x: 2, y: 6 },
      ],
      direction: { x: 1, y: 0 },
      alive: true,
      score: 0,
    },
    {
      id: "computer-1",
      name: "电脑 1",
      computer: true,
      body: [
        { x: 15, y: 13 },
        { x: 16, y: 13 },
        { x: 17, y: 13 },
      ],
      direction: { x: -1, y: 0 },
      alive: true,
      score: 0,
    },
  ],
};

// 判定格点是否在棋盘范围内。
export function inside(point: Point, size: number): boolean {
  return point.x >= 0 && point.y >= 0 && point.x < size && point.y < size;
}
// 限制为正交单位方向，并禁止立即掉头。
export function validDirection(direction: Point, current: Point): boolean {
  return (
    Number.isInteger(direction.x) &&
    Number.isInteger(direction.y) &&
    Math.abs(direction.x) + Math.abs(direction.y) === 1 &&
    !(direction.x === -current.x && direction.y === -current.y)
  );
}
// 生成所有存活蛇与障碍物之外的共享食物。
function spawnFood(snakes: RaceSnake[], config: RaceConfig): Point | null {
  const occupied = [...config.obstacles];
  for (const snake of snakes) if (snake.alive) occupied.push(...snake.body);
  return foodFor(occupied, config.size);
}
// 从关卡配置复制初始状态，配置本身不会被对局修改。
export function createRace(config: RaceConfig): RaceState {
  const snakes = structuredClone(config.snakes);
  return { snakes, food: spawnFood(snakes, config), result: "" };
}
// 用结构化局面判定胜利，关卡解锁不依赖结果提示文字。
export function raceWon(snakes: RaceSnake[], timedOut: boolean): boolean {
  const player = snakes.find((snake) => !snake.computer);
  if (!player?.alive) return false;
  const others = snakes.filter((snake) => snake.computer && snake.alive);
  return (
    !others.length ||
    (timedOut && player.score > Math.max(...others.map((snake) => snake.score)))
  );
}
// 优先结算玩家死亡和电脑全灭；超时仅比较存活电脑中的最高分。
export function raceResult(snakes: RaceSnake[], timedOut = false): string {
  const player = snakes.find((snake) => !snake.computer)!;
  const computers = snakes.filter((snake) => snake.computer && snake.alive);
  if (!player.alive) return "你已死亡，本局失败";
  if (!computers.length) return "电脑蛇全部死亡，你获胜！";
  if (!timedOut) return "";
  const best = Math.max(...computers.map((snake) => snake.score));
  return player.score === best
    ? "时间到，本局平局"
    : player.score > best
      ? "时间到，你得分领先，获胜！"
      : "时间到，电脑得分领先，本局失败";
}
// 同一时刻到期的蛇同时移动；未到期的蛇保留完整身体参与碰撞。
export function stepRace(
  state: RaceState,
  config: RaceConfig,
  directions: Record<string, Point>,
  movingIds?: ReadonlySet<string>,
): RaceState {
  if (state.result) return state;
  const intents = state.snakes
    .filter((snake) => snake.alive)
    .map((snake) => {
      // 仅接受合法转向，并先保留本步参与碰撞的旧身体。
      const requested = directions[snake.id];
      const moving = !movingIds || movingIds.has(snake.id);
      const direction =
        moving && requested && validDirection(requested, snake.direction)
          ? requested
          : snake.direction;
      const head = {
        x: snake.body[0].x + (moving ? direction.x : 0),
        y: snake.body[0].y + (moving ? direction.y : 0),
      };
      const eats = moving && !!state.food && equal(head, state.food);
      return {
        snake,
        moving,
        direction,
        head,
        eats,
        body: !moving || eats ? snake.body : snake.body.slice(0, -1),
      };
    });
  const dead = new Set<string>();
  for (const intent of intents) {
    if (!intent.moving) continue;
    if (
      !inside(intent.head, config.size) ||
      config.obstacles.some((p) => equal(p, intent.head))
    )
      dead.add(intent.snake.id);
    for (const other of intents) {
      if (other.body.some((p) => equal(p, intent.head)))
        dead.add(intent.snake.id);
      if (other === intent) continue;
      if (
        equal(intent.head, other.head) ||
        (equal(intent.head, other.snake.body[0]) &&
          equal(other.head, intent.snake.body[0]))
      ) {
        dead.add(intent.snake.id);
        dead.add(other.snake.id);
      }
    }
  }
  let eaten = false;
  const snakes = state.snakes.map((snake) => {
    // 死亡身体立即清空，分数仍保留以便展示最终结果。
    const intent = intents.find((item) => item.snake.id === snake.id);
    if (!intent) return snake;
    if (dead.has(snake.id)) return { ...snake, alive: false, body: [] };
    if (!intent.moving) return snake;
    if (intent.eats) eaten = true;
    return {
      ...snake,
      direction: intent.direction,
      body: [intent.head, ...intent.body],
      score: snake.score + (intent.eats ? 10 : 0),
    };
  });
  return {
    snakes,
    food: eaten ? spawnFood(snakes, config) : state.food,
    result: raceResult(snakes),
  };
}
