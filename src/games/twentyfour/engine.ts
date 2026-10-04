export type Operator = "+" | "-" | "*" | "/";
export interface Fraction {
  numerator: number;
  denominator: number;
}
export interface Tile {
  value: Fraction;
  expression: string;
}
export interface Step {
  first: number;
  second: number;
  operator: Operator;
}
// 约分并统一分母符号，使相等的分数拥有同一表示。
export function fraction(numerator: number, denominator = 1): Fraction {
  if (!denominator) throw new Error("不能除以零");
  let a = Math.abs(numerator),
    b = Math.abs(denominator);
  while (b) {
    const next = a % b;
    a = b;
    b = next;
  }
  const divisor = (a || 1) * Math.sign(denominator);
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}
// 四则运算全部使用整数分子分母，不引入浮点近似。
export function calculate(
  a: Fraction,
  b: Fraction,
  operator: Operator,
): Fraction | null {
  if (operator === "+")
    return fraction(
      a.numerator * b.denominator + b.numerator * a.denominator,
      a.denominator * b.denominator,
    );
  if (operator === "-")
    return fraction(
      a.numerator * b.denominator - b.numerator * a.denominator,
      a.denominator * b.denominator,
    );
  if (operator === "*")
    return fraction(a.numerator * b.numerator, a.denominator * b.denominator);
  return b.numerator === 0
    ? null
    : fraction(a.numerator * b.denominator, a.denominator * b.numerator);
}
// 整数直接显示，非整数保留精确分数。
export function display(value: Fraction): string {
  return value.denominator === 1
    ? String(value.numerator)
    : `${value.numerator}/${value.denominator}`;
}
// 使用玩家熟悉的运算符显示过程。
export function symbol(operator: Operator): string {
  return operator === "*" ? "×" : operator === "/" ? "÷" : operator;
}
// 初始数字每张独立成牌，即使数值相同也不能重复使用同一张。
export function createTiles(numbers: number[]): Tile[] {
  return numbers.map((n) => ({ value: fraction(n), expression: String(n) }));
}
// 消耗两张牌并生成一张结果牌，保留括号完整记录运算顺序。
export function combine(tiles: Tile[], step: Step): Tile[] | null {
  const { first, second, operator } = step;
  if (first === second || !tiles[first] || !tiles[second]) return null;
  const a = tiles[first],
    b = tiles[second],
    value = calculate(a.value, b.value, operator);
  if (!value) return null;
  return [
    ...tiles.filter((_, i) => i !== first && i !== second),
    {
      value,
      expression: `(${a.expression} ${symbol(operator)} ${b.expression})`,
    },
  ];
}
// 只有四张牌全部消耗合成一张且等于 24 才算完成。
export function isWon(tiles: Tile[]): boolean {
  return (
    tiles.length === 1 &&
    tiles[0].value.numerator === 24 * tiles[0].value.denominator
  );
}
// 穷举两两合并，覆盖所有括号结构、运算次序和分数中间结果。
export function solve(tiles: Tile[]): Step[] | null {
  if (tiles.length === 1) return isWon(tiles) ? [] : null;
  const visited = new Set<string>();
  for (let first = 0; first < tiles.length; first++)
    for (let second = 0; second < tiles.length; second++) {
      if (first === second) continue;
      for (const operator of ["+", "-", "*", "/"] as Operator[]) {
        if ((operator === "+" || operator === "*") && first > second) continue;
        const step = { first, second, operator },
          next = combine(tiles, step);
        if (!next) continue;
        const key = next
          .map((t) => display(t.value))
          .sort()
          .join(",");
        if (visited.has(key)) continue;
        visited.add(key);
        const rest = solve(next);
        if (rest) return [step, ...rest];
      }
    }
  return null;
}
// 随机出题并验证可解，排除与上一题相同的数字组合；有限尝试后使用可解备用题。
export function generate(previous: number[] = []): number[] {
  const old = [...previous].sort((a, b) => a - b).join(",");
  for (let attempt = 0; attempt < 100; attempt++) {
    const numbers = Array.from(
      { length: 4 },
      () => 1 + Math.floor(Math.random() * 13),
    );
    if (
      [...numbers].sort((a, b) => a - b).join(",") !== old &&
      solve(createTiles(numbers))
    )
      return numbers;
  }
  return old === "1,2,3,4" ? [3, 3, 8, 8] : [1, 2, 3, 4];
}
// 从指定局面构造可阅读的完整后续解法，调用者负责标记辅助。
export function explanation(tiles: Tile[]): string[] | null {
  const steps = solve(tiles);
  if (!steps) return null;
  const lines: string[] = [];
  let current = tiles;
  for (const step of steps) {
    const next = combine(current, step)!;
    lines.push(
      `${display(current[step.first].value)} ${symbol(step.operator)} ${display(current[step.second].value)} = ${display(next[next.length - 1].value)}`,
    );
    current = next;
  }
  if (current.length === 1) lines.push(`${current[0].expression} = 24`);
  return lines;
}
