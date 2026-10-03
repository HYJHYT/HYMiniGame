import { SIZE, neighbors, group, place } from "./engine";

// 查找棋块并去重，避免同一棋块与落点多处接触时重复评分。
function adjacentGroups(board: number[], index: number, color: number) {
  const seen = new Set<number>(),
    blocks: ReturnType<typeof group>[] = [];
  for (const n of neighbors(index)) {
    if (board[n] !== color || seen.has(n)) continue;
    const block = group(board, n);
    for (const stone of block.stones) seen.add(stone);
    blocks.push(block);
  }
  return blocks;
}

// 通过直邻与斜邻保守识别己方眼位，减少无意义填眼；不承担完整死活判断。
function ownEye(board: number[], index: number, player: number): boolean {
  if (!neighbors(index).every((n) => board[n] === player)) return false;
  const x = index % SIZE,
    y = Math.floor(index / SIZE);
  let hostile = 0,
    outside = 0;
  for (const dx of [-1, 1])
    for (const dy of [-1, 1]) {
      const nx = x + dx,
        ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) outside++;
      else if (board[ny * SIZE + nx] !== player) hostile++;
    }
  return hostile <= (outside ? 0 : 1);
}

// 按提子、救棋、气、攻击、连接与位置评价合法落点；无有益落点时停一手。
export function chooseGoMove(
  board: number[],
  player: number,
  previous: string,
  passes = 0,
): number | null {
  let best = -Infinity,
    index: number | null = null;
  for (let i = 0; i < board.length; i++) {
    if (board[i]) continue;
    const move = place(board, i, player, previous);
    if (!move.board) continue;
    const block = group(move.board, i);
    const friends = adjacentGroups(board, i, player);
    let tactical = move.captured * 160;
    for (const friend of friends)
      if (friend.liberties.size === 1 && block.liberties.size > 1)
        tactical += friend.stones.length * 110;
    let value = tactical + Math.min(block.liberties.size, 5) * 4;
    if (block.liberties.size === 1) value -= 200 + block.stones.length * 30;
    for (const enemy of adjacentGroups(move.board, i, 3 - player))
      if (enemy.liberties.size === 1) value += 30;
    if (friends.length > 1) value += 12 * (friends.length - 1);
    if (ownEye(board, i, player) && !move.captured) value -= 300;
    // 优先二、三线附近的位置；该权重低于提子、救棋和自紧气风险。
    const x = i % SIZE,
      y = Math.floor(i / SIZE),
      edge = Math.min(x, y, SIZE - 1 - x, SIZE - 1 - y);
    value += edge === 2 ? 8 : edge === 1 ? 5 : edge === 0 ? -5 : 3;
    // 对方停手后，仅在存在明确提子或救棋机会时继续，避免无意义填满棋盘。
    if (passes > 0 && tactical === 0) continue;
    if (value > best) {
      best = value;
      index = i;
    }
  }
  return best > 0 ? index : null;
}
