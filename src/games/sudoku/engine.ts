export type Difficulty = "easy" | "normal";
export interface Puzzle {
  givens: number[];
  solution: number[];
}
// 返回同行、同列或同宫的其他格子，供候选数字和冲突检查复用。
export function peers(index: number): number[] {
  const row = Math.floor(index / 9),
    col = index % 9;
  return Array.from({ length: 81 }, (_, i) => i).filter(
    (i) =>
      i !== index &&
      (Math.floor(i / 9) === row ||
        i % 9 === col ||
        (Math.floor(i / 27) === Math.floor(row / 3) &&
          Math.floor((i % 9) / 3) === Math.floor(col / 3))),
  );
}
const PEERS = Array.from({ length: 81 }, (_, i) => peers(i));
// 随机打乱副本，避免修改调用者的数据。
function shuffled(values: number[]): number[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
// 获取当前格可填数字，求解过程只对空格调用。
function candidates(board: number[], index: number): number[] {
  const used = new Set(PEERS[index].map((i) => board[i]));
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => !used.has(n));
}
// 优先搜索候选最少的格子；找到指定数量的解后提前终止。
function search(
  board: number[],
  limit: number,
  random = false,
): { count: number; solution: number[] } {
  let index = -1,
    choices: number[] = [];
  for (let i = 0; i < 81; i++) {
    if (board[i]) continue;
    const values = candidates(board, i);
    if (!values.length) return { count: 0, solution: [] };
    if (index < 0 || values.length < choices.length) {
      index = i;
      choices = values;
    }
    if (choices.length === 1) break;
  }
  if (index < 0) return { count: 1, solution: [...board] };
  let count = 0,
    solution: number[] = [];
  for (const value of random ? shuffled(choices) : choices) {
    board[index] = value;
    const result = search(board, limit - count, random);
    count += result.count;
    if (result.count) solution = result.solution;
    if (count >= limit) break;
  }
  board[index] = 0;
  return { count, solution };
}
// 标记所有同行、同列、同宫重复的非零数字。
export function conflicts(board: number[]): Set<number> {
  return new Set(
    board.flatMap((n, i) =>
      n && PEERS[i].some((p) => board[p] === n) ? [i] : [],
    ),
  );
}
// 验证输入后最多计数两个解，供生成题目和本地冒烟验证使用。
export function countSolutions(board: number[]): number {
  if (
    board.length !== 81 ||
    board.some((n) => !Number.isInteger(n) || n < 0 || n > 9) ||
    conflicts(board).size
  )
    return 0;
  return search([...board], 2).count;
}
// 随机生成完整终盘，逐格挖空且每次验证唯一解；两档按提示数区分。
export function generate(difficulty: Difficulty): Puzzle {
  const solution = search(Array(81).fill(0), 1, true).solution;
  const givens = [...solution],
    target = difficulty === "easy" ? 42 : 34;
  let remaining = 81;
  for (const index of shuffled(Array.from({ length: 81 }, (_, i) => i))) {
    const value = givens[index];
    givens[index] = 0;
    if (countSolutions(givens) !== 1) givens[index] = value;
    else remaining--;
    if (remaining <= target) break;
  }
  return { givens, solution };
}
// 全部填满且没有规则冲突时完成，不把未完成的局面判为胜利。
export function completed(board: number[]): boolean {
  return (
    board.length === 81 &&
    board.every((n) => Number.isInteger(n) && n >= 1 && n <= 9) &&
    !conflicts(board).size
  );
}
