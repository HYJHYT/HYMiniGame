// 从最后落子位置检查四个方向是否达到获胜长度。
export function hasWon(
  board: number[],
  size: number,
  index: number,
  target: number,
): boolean {
  const player = board[index];
  if (!player) return false;
  return [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ].some(([dx, dy]) => {
    // 累加当前方向正反两侧连续的同色棋子。
    let count = 1;
    for (const sign of [-1, 1]) {
      let x = (index % size) + dx! * sign,
        y = Math.floor(index / size) + dy! * sign;
      while (
        x >= 0 &&
        y >= 0 &&
        x < size &&
        y < size &&
        board[y * size + x] === player
      ) {
        count++;
        x += dx! * sign;
        y += dy! * sign;
      }
    }
    return count >= target;
  });
}
