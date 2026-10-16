import { readJsonRecord, saveJsonRecord } from "../../shared/storage";
import {
  completed,
  countSolutions,
  generate,
  type Difficulty,
  type Puzzle,
} from "./engine";

// 数独关卡定义难度、展示名称和获得三星的目标时间。
export interface SudokuLevel {
  title: string;
  difficulty: Difficulty;
  threeStarSeconds: number;
}

// 从基础题逐步过渡到普通难度，形成十二关的练习路线。
export const SUDOKU_LEVELS: SudokuLevel[] = [
  { title: "初识九宫", difficulty: "easy", threeStarSeconds: 360 },
  { title: "行列同行", difficulty: "easy", threeStarSeconds: 330 },
  { title: "宫格观察", difficulty: "easy", threeStarSeconds: 300 },
  { title: "基础熟练", difficulty: "easy", threeStarSeconds: 270 },
  { title: "普通起步", difficulty: "normal", threeStarSeconds: 600 },
  { title: "交叉推理", difficulty: "normal", threeStarSeconds: 570 },
  { title: "数字排除", difficulty: "normal", threeStarSeconds: 540 },
  { title: "宫线联动", difficulty: "normal", threeStarSeconds: 510 },
  { title: "耐心观察", difficulty: "normal", threeStarSeconds: 480 },
  { title: "稳步填数", difficulty: "normal", threeStarSeconds: 450 },
  { title: "熟能生巧", difficulty: "normal", threeStarSeconds: 420 },
  { title: "数独达人", difficulty: "normal", threeStarSeconds: 390 },
];

// 验证缓存题的长度、完整解、提示数字和唯一解，避免恢复损坏的本地数据。
function isValidPuzzle(puzzle: Puzzle | null): puzzle is Puzzle {
  return Boolean(
    puzzle &&
      Array.isArray(puzzle.givens) &&
      Array.isArray(puzzle.solution) &&
      puzzle.givens.length === 81 &&
      puzzle.solution.length === 81 &&
      completed(puzzle.solution) &&
      puzzle.givens.every(
        (value, index) =>
          Number.isInteger(value) &&
          (value === 0 || value === puzzle.solution[index]),
      ) &&
      countSolutions(puzzle.givens) === 1,
  );
}

// 首次进入关卡时生成并保存唯一解题目，之后重开或刷新仍使用同一题。
export function getSudokuLevelPuzzle(levelNumber: number): Puzzle {
  const level = SUDOKU_LEVELS[levelNumber - 1];
  if (!level) throw new RangeError("数独关卡编号无效");
  const key = `sudoku-level-puzzle-${levelNumber}`;
  const cached = readJsonRecord<Puzzle | null>(key, null);
  if (isValidPuzzle(cached)) return cached;
  const puzzle = generate(level.difficulty);
  saveJsonRecord(key, puzzle);
  return puzzle;
}

// 完成关卡至少得一星；零错误且在目标时间内完成可得三星，少量错误得两星。
export function calculateSudokuStars(
  seconds: number,
  mistakes: number,
  threeStarSeconds: number,
): number {
  if (mistakes === 0 && seconds <= threeStarSeconds) return 3;
  if (mistakes <= 3) return 2;
  return 1;
}
