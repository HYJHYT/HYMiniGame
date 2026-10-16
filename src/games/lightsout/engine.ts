export type Board = boolean[];

// 翻转选中格及其上下左右的相邻灯格。
export function toggleLights(board: Board, index: number, size: number): Board {
  if (
    !Number.isInteger(index) ||
    !Number.isInteger(size) ||
    size <= 0 ||
    index < 0 ||
    index >= size * size ||
    board.length !== size * size
  )
    return board;
  const next = [...board];
  const row = Math.floor(index / size);
  const column = index % size;
  const neighbors = [
    [row, column],
    [row - 1, column],
    [row + 1, column],
    [row, column - 1],
    [row, column + 1],
  ];
  for (const [targetRow, targetColumn] of neighbors) {
    if (targetRow! < 0 || targetRow! >= size || targetColumn! < 0 || targetColumn! >= size)
      continue;
    const target = targetRow! * size + targetColumn!;
    next[target] = !next[target];
  }
  return next;
}

// 从全灭棋盘执行随机合法翻转，保证生成局面一定有解。
export function createPuzzle(
  size: number,
  random: () => number = Math.random,
): Board {
  const safeSize = Number.isFinite(size)
    ? Math.max(2, Math.min(8, Math.floor(size)))
    : 5;
  let board = new Array<boolean>(safeSize * safeSize).fill(false);
  const moves = safeSize * 3 + 7;
  for (let move = 0; move < moves; move++) {
    const index = Math.max(0, Math.min(board.length - 1, Math.floor(random() * board.length)));
    board = toggleLights(board, index, safeSize);
  }
  if (isSolved(board)) board = toggleLights(board, Math.floor(board.length / 2), safeSize);
  return board;
}

// 判断棋盘是否所有灯格均已熄灭。
export function isSolved(board: Board): boolean {
  for (const isOn of board) {
    if (isOn) return false;
  }
  return true;
}
