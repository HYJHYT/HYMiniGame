export interface Point {
  x: number;
  y: number;
}
// 比较两个格点是否相同。
export function equal(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}
// 从所有剩余空位中随机生成食物，满盘时返回空值。
export function foodFor(snake: Point[], size: number): Point | null {
  const free: Point[] = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (!snake.some((p) => equal(p, { x, y }))) free.push({ x, y });
  return free.length ? free[Math.floor(Math.random() * free.length)]! : null;
}
// 推进一步；非进食时尾巴会同时移开，因此允许进入原尾部格点。
export function advance(
  snake: Point[],
  direction: Point,
  food: Point | null,
  size: number,
) {
  const head = { x: snake[0]!.x + direction.x, y: snake[0]!.y + direction.y };
  const ate = !!food && equal(head, food);
  const body = ate ? snake : snake.slice(0, -1);
  const dead =
    head.x < 0 ||
    head.y < 0 ||
    head.x >= size ||
    head.y >= size ||
    body.some((p) => equal(p, head));
  return { dead, ate, snake: dead ? snake : [head, ...body] };
}
