import {
  countStones,
  legalMoves,
  opponent,
  playMove,
  type Player,
} from "./engine";

const CORNERS = [0, 7, 56, 63];
const CORNER_NEIGHBORS = [
  [1, 8, 9],
  [6, 14, 15],
  [48, 49, 57],
  [54, 55, 62],
];

// 从电脑视角评价模拟局面：角位、危险邻角、行动力及残局棋数。
function evaluate(board: number[], player: Player, finished: boolean): number {
  const other = opponent(player);
  const counts = countStones(board);
  const difference =
    player === 1 ? counts.black - counts.white : counts.white - counts.black;
  if (finished) return Math.sign(difference) * 100000 + difference;
  let value = 0;
  for (let i = 0; i < CORNERS.length; i++) {
    const corner = board[CORNERS[i]];
    if (corner) value += corner === player ? 1200 : -1200;
    else
      for (const point of CORNER_NEIGHBORS[i]) {
        if (board[point]) value += board[point] === player ? -180 : 180;
      }
  }
  const ownMoves = legalMoves(board, player),
    otherMoves = legalMoves(board, other);
  value += (ownMoves.length - otherMoves.length) * 12;
  for (const corner of CORNERS) if (otherMoves.includes(corner)) value -= 600;
  const empty = 64 - counts.black - counts.white;
  return value + difference * (empty <= 12 ? 25 : 1);
}

// 模拟每个合法落点，选择评分最高者；相同分数按棋盘顺序选择，无合法着返回空值。
export function chooseMove(board: number[], player: Player): number | null {
  let bestMove: number | null = null,
    bestScore = -Infinity;
  for (const index of legalMoves(board, player)) {
    const move = playMove(board, index, player)!;
    const score = evaluate(move.board, player, move.finished);
    if (score > bestScore) {
      bestScore = score;
      bestMove = index;
    }
  }
  return bestMove;
}
