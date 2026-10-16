export const MATCH3_SIZE = 8;
export const MATCH3_GEMS = ["🍒", "🍋", "🍇", "🥝", "🫐", "🍊"] as const;
export type Match3Gem = (typeof MATCH3_GEMS)[number];
export type Match3Board = (Match3Gem | null)[][];

export interface Match3Turn {
  board: Match3Board;
  changed: boolean;
  score: number;
  cleared: number;
  clearedByGem: Partial<Record<Match3Gem, number>>;
  stuck: boolean;
}

// 克隆棋盘各行，避免一次移动修改 Vue 响应式状态的旧值。
function cloneBoard(board: Match3Board): Match3Board {
  const copy: Match3Board = [];
  for (const row of board) copy.push([...row]);
  return copy;
}

// 按可注入随机源选择补位宝石，便于测试连锁补充过程。
function randomGem(random: () => number): Match3Gem {
  const index = Math.min(
    MATCH3_GEMS.length - 1,
    Math.floor(random() * MATCH3_GEMS.length),
  );
  return MATCH3_GEMS[index]!;
}

// 扫描横向和纵向连续宝石，并合并所有长度至少为三的连线。
export function findMatch3Matches(board: Match3Board): number[] {
  const marked: boolean[][] = [];
  for (let row = 0; row < MATCH3_SIZE; row++) {
    const line: boolean[] = [];
    for (let col = 0; col < MATCH3_SIZE; col++) line.push(false);
    marked.push(line);
  }

  for (let row = 0; row < MATCH3_SIZE; row++) {
    let start = 0;
    while (start < MATCH3_SIZE) {
      const gem = board[row]![start];
      if (!gem) {
        start++;
        continue;
      }
      let end = start + 1;
      while (end < MATCH3_SIZE && board[row]![end] === gem) end++;
      if (end - start >= 3)
        for (let col = start; col < end; col++) marked[row]![col] = true;
      start = end;
    }
  }

  for (let col = 0; col < MATCH3_SIZE; col++) {
    let start = 0;
    while (start < MATCH3_SIZE) {
      const gem = board[start]![col];
      if (!gem) {
        start++;
        continue;
      }
      let end = start + 1;
      while (end < MATCH3_SIZE && board[end]![col] === gem) end++;
      if (end - start >= 3)
        for (let row = start; row < end; row++) marked[row]![col] = true;
      start = end;
    }
  }

  const matches: number[] = [];
  for (let row = 0; row < MATCH3_SIZE; row++)
    for (let col = 0; col < MATCH3_SIZE; col++)
      if (marked[row]![col]) matches.push(row * MATCH3_SIZE + col);
  return matches;
}

// 创建没有初始连线且至少存在一步有效移动的随机棋盘。
export function createMatch3Board(random: () => number = Math.random): Match3Board {
  for (let attempt = 0; attempt < 80; attempt++) {
    const board: Match3Board = [];
    for (let row = 0; row < MATCH3_SIZE; row++) {
      const line: (Match3Gem | null)[] = [];
      for (let col = 0; col < MATCH3_SIZE; col++) {
        const excluded: Match3Gem[] = [];
        if (col >= 2 && line[col - 1] === line[col - 2])
          excluded.push(line[col - 1]!);
        if (row >= 2 && board[row - 1]![col] === board[row - 2]![col])
          excluded.push(board[row - 1]![col]!);
        const available: Match3Gem[] = [];
        for (const gem of MATCH3_GEMS)
          if (!excluded.includes(gem)) available.push(gem);
        const index = Math.min(
          available.length - 1,
          Math.floor(random() * available.length),
        );
        line.push(available[index]!);
      }
      board.push(line);
    }
    if (hasMatch3Move(board)) return board;
  }
  return [
    ["🍒", "🍋", "🍇", "🥝", "🫐", "🍊", "🍒", "🍋"],
    ["🍋", "🍇", "🥝", "🫐", "🍊", "🍒", "🍋", "🍇"],
    ["🍇", "🥝", "🫐", "🍊", "🍒", "🍋", "🍇", "🥝"],
    ["🥝", "🫐", "🍊", "🍒", "🍋", "🍇", "🥝", "🫐"],
    ["🫐", "🍊", "🍒", "🍋", "🍇", "🥝", "🫐", "🍊"],
    ["🍊", "🍒", "🍋", "🍇", "🥝", "🫐", "🍊", "🍒"],
    ["🍒", "🍋", "🍇", "🥝", "🫐", "🍊", "🍒", "🍋"],
    ["🍋", "🍇", "🥝", "🫐", "🍊", "🍒", "🍋", "🍇"],
  ];
}

// 检查棋盘是否可通过一次相邻交换形成有效连线。
export function hasMatch3Move(board: Match3Board): boolean {
  for (let row = 0; row < MATCH3_SIZE; row++) {
    for (let col = 0; col < MATCH3_SIZE; col++) {
      if (col + 1 < MATCH3_SIZE) {
        const rightBoard = cloneBoard(board);
        [rightBoard[row]![col], rightBoard[row]![col + 1]] = [
          rightBoard[row]![col + 1]!,
          rightBoard[row]![col]!,
        ];
        if (findMatch3Matches(rightBoard).length) return true;
      }
      if (row + 1 < MATCH3_SIZE) {
        const downBoard = cloneBoard(board);
        [downBoard[row]![col], downBoard[row + 1]![col]] = [
          downBoard[row + 1]![col]!,
          downBoard[row]![col]!,
        ];
        if (findMatch3Matches(downBoard).length) return true;
      }
    }
  }
  return false;
}

// 清除连线、压下方宝石并补充新宝石，直到连锁反应结束。
function resolveMatch3Board(
  board: Match3Board,
  random: () => number,
): Omit<Match3Turn, "changed" | "stuck"> {
  const next = cloneBoard(board);
  const clearedByGem: Partial<Record<Match3Gem, number>> = {};
  let score = 0;
  let cleared = 0;
  let cascade = 0;

  while (cascade < 30) {
    const matches = findMatch3Matches(next);
    if (!matches.length) break;
    cascade++;
    for (const index of matches) {
      const row = Math.floor(index / MATCH3_SIZE);
      const col = index % MATCH3_SIZE;
      const gem = next[row]![col]!;
      clearedByGem[gem] = (clearedByGem[gem] || 0) + 1;
      next[row]![col] = null;
      cleared++;
      score += cascade * 60;
    }

    for (let col = 0; col < MATCH3_SIZE; col++) {
      const remaining: Match3Gem[] = [];
      for (let row = MATCH3_SIZE - 1; row >= 0; row--)
        if (next[row]![col]) remaining.push(next[row]![col]!);
      let row = MATCH3_SIZE - 1;
      for (const gem of remaining) next[row--]![col] = gem;
      while (row >= 0) next[row--]![col] = randomGem(random);
    }
  }

  return { board: next, score, cleared, clearedByGem };
}

// 仅接受相邻且能形成三连的交换，并完整结算连锁得分。
export function tryMatch3Swap(
  board: Match3Board,
  first: number,
  second: number,
  random: () => number = Math.random,
): Match3Turn {
  const firstRow = Math.floor(first / MATCH3_SIZE);
  const firstCol = first % MATCH3_SIZE;
  const secondRow = Math.floor(second / MATCH3_SIZE);
  const secondCol = second % MATCH3_SIZE;
  const adjacent =
    Math.abs(firstRow - secondRow) + Math.abs(firstCol - secondCol) === 1;
  if (
    !adjacent ||
    first < 0 ||
    second < 0 ||
    first >= MATCH3_SIZE * MATCH3_SIZE ||
    second >= MATCH3_SIZE * MATCH3_SIZE
  )
    return {
      board,
      changed: false,
      score: 0,
      cleared: 0,
      clearedByGem: {},
      stuck: false,
    };

  const swapped = cloneBoard(board);
  [swapped[firstRow]![firstCol], swapped[secondRow]![secondCol]] = [
    swapped[secondRow]![secondCol]!,
    swapped[firstRow]![firstCol]!,
  ];
  if (!findMatch3Matches(swapped).length)
    return {
      board,
      changed: false,
      score: 0,
      cleared: 0,
      clearedByGem: {},
      stuck: false,
    };

  const resolved = resolveMatch3Board(swapped, random);
  return { ...resolved, changed: true, stuck: !hasMatch3Move(resolved.board) };
}
