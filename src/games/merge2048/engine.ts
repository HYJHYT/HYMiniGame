export type Direction = "left" | "right" | "up" | "down";
// 压紧一行并从移动方向合并，同一步生成的数字不再次合并。
export function mergeLine(line: number[]): { line: number[]; score: number } {
  const values = line.filter(Boolean),
    result: number[] = [];
  let score = 0;
  for (let i = 0; i < values.length; i++) {
    if (values[i] === values[i + 1]) {
      const value = values[i] * 2;
      result.push(value);
      score += value;
      i++;
    } else result.push(values[i]);
  }
  while (result.length < 4) result.push(0);
  return { line: result, score };
}
// 将四个方向归一化为逐行移动，纯函数不生成随机数字。
export function slide(
  board: number[],
  direction: Direction,
): { board: number[]; score: number; changed: boolean } {
  const next = [...board];
  let score = 0;
  for (let axis = 0; axis < 4; axis++) {
    const indices = Array.from({ length: 4 }, (_, i) =>
      direction === "left"
        ? axis * 4 + i
        : direction === "right"
          ? axis * 4 + 3 - i
          : direction === "up"
            ? i * 4 + axis
            : (3 - i) * 4 + axis,
    );
    const result = mergeLine(indices.map((i) => board[i]));
    indices.forEach((index, i) => {
      next[index] = result.line[i];
    });
    score += result.score;
  }
  return {
    board: next,
    score,
    changed: next.some((value, i) => value !== board[i]),
  };
}
// 在随机空位生成数字，90% 为 2、10% 为 4；满盘不改变棋盘。
export function spawn(board: number[]): number[] {
  const empty = board.flatMap((value, i) => (value ? [] : [i]));
  if (!empty.length) return [...board];
  const next = [...board];
  next[empty[Math.floor(Math.random() * empty.length)]] =
    Math.random() < 0.9 ? 2 : 4;
  return next;
}
// 开局只生成两块数字。
export function createBoard(): number[] {
  return spawn(spawn(Array(16).fill(0)));
}
// 棋盘存在空位或相邻同值时仍能继续。
export function canMove(board: number[]): boolean {
  return board.some(
    (value, i) =>
      !value ||
      (i % 4 < 3 && value === board[i + 1]) ||
      (i < 12 && value === board[i + 4]),
  );
}
