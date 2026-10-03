export type Side = "red" | "black";
export type Kind =
  "king" | "advisor" | "elephant" | "horse" | "rook" | "cannon" | "pawn";
export interface Piece {
  side: Side;
  kind: Kind;
}
export type Board = (Piece | null)[];
const NAMES = {
  red: {
    king: "帅",
    advisor: "仕",
    elephant: "相",
    horse: "马",
    rook: "车",
    cannon: "炮",
    pawn: "兵",
  },
  black: {
    king: "将",
    advisor: "士",
    elephant: "象",
    horse: "马",
    rook: "车",
    cannon: "炮",
    pawn: "卒",
  },
};
// 获取用于棋盘和无障碍标签的棋子名称。
export function name(piece: Piece): string {
  return NAMES[piece.side][piece.kind];
}
// 切换当前行棋方。
export function opponent(side: Side): Side {
  return side === "red" ? "black" : "red";
}
// 创建红下黑上的标准初始棋盘。
export function createBoard(): Board {
  const board: Board = Array(90).fill(null),
    back: Kind[] = [
      "rook",
      "horse",
      "elephant",
      "advisor",
      "king",
      "advisor",
      "elephant",
      "horse",
      "rook",
    ];
  for (const side of ["red", "black"] as Side[]) {
    const row = side === "red" ? 9 : 0;
    back.forEach((kind, x) => {
      /* 摆放底线棋子。 */ board[row * 9 + x] = { side, kind };
    });
    for (const x of [1, 7])
      board[(side === "red" ? 7 : 2) * 9 + x] = { side, kind: "cannon" };
    for (const x of [0, 2, 4, 6, 8])
      board[(side === "red" ? 6 : 3) * 9 + x] = { side, kind: "pawn" };
  }
  return board;
}
// 判定将士目标点是否在己方九宫。
function palace(x: number, y: number, side: Side): boolean {
  return (
    x >= 3 && x <= 5 && (side === "red" ? y >= 7 && y <= 9 : y >= 0 && y <= 2)
  );
}
// 统计同一直线两个端点之间的棋子数量。
function screens(board: Board, from: number, to: number): number {
  const dx = (to % 9) - (from % 9),
    dy = Math.floor(to / 9) - Math.floor(from / 9);
  if (dx && dy) return -1;
  const step = dx ? Math.sign(dx) : Math.sign(dy) * 9;
  let count = 0;
  for (let i = from + step; i !== to; i += step) if (board[i]) count++;
  return count;
}
// 计算棋子自身走法，攻击检测允许将帅沿同列照面。
function pseudo(board: Board, from: number, to: number): boolean {
  if (from === to || from < 0 || to < 0 || from >= 90 || to >= 90) return false;
  const p = board[from],
    target = board[to];
  if (!p || target?.side === p.side) return false;
  const x = from % 9,
    y = Math.floor(from / 9),
    nx = to % 9,
    ny = Math.floor(to / 9),
    dx = nx - x,
    dy = ny - y,
    ax = Math.abs(dx),
    ay = Math.abs(dy);
  switch (p.kind) {
    case "rook":
      return screens(board, from, to) === 0;
    case "cannon":
      return screens(board, from, to) === (target ? 1 : 0);
    case "horse":
      return ax === 2 && ay === 1
        ? !board[y * 9 + x + Math.sign(dx)]
        : ax === 1 && ay === 2
          ? !board[(y + Math.sign(dy)) * 9 + x]
          : false;
    case "elephant":
      return (
        ax === 2 &&
        ay === 2 &&
        (p.side === "red" ? ny >= 5 : ny <= 4) &&
        !board[(y + dy / 2) * 9 + x + dx / 2]
      );
    case "advisor":
      return ax === 1 && ay === 1 && palace(nx, ny, p.side);
    case "king":
      return (
        (target?.kind === "king" &&
          dx === 0 &&
          screens(board, from, to) === 0) ||
        (ax + ay === 1 && palace(nx, ny, p.side))
      );
    case "pawn":
      return (
        (dx === 0 && dy === (p.side === "red" ? -1 : 1)) ||
        (dy === 0 && ax === 1 && (p.side === "red" ? y <= 4 : y >= 5))
      );
  }
}
// 判断当前将帅是否受攻击，同时覆盖将帅照面与缺失将帅状态。
export function inCheck(board: Board, side: Side): boolean {
  const king = board.findIndex((p) => p?.side === side && p.kind === "king");
  if (king < 0) return true;
  return board.some(
    (p, i) => p?.side === opponent(side) && pseudo(board, i, king),
  );
}
// 在副本中试走，排除暴露己方将帅的着法；对局通过将死结束而非吃将。
export function legalMoves(board: Board, from: number, side: Side): number[] {
  if (board[from]?.side !== side) return [];
  const moves: number[] = [];
  for (let to = 0; to < 90; to++) {
    if (board[to]?.kind === "king" || !pseudo(board, from, to)) continue;
    const next = [...board];
    next[to] = next[from];
    next[from] = null;
    if (!inCheck(next, side)) moves.push(to);
  }
  return moves;
}
// 返回终局或当前将军状态；中国象棋无棋可走时判负，包括困毙。
export function outcome(board: Board, side: Side): string {
  const checked = inCheck(board, side),
    label = side === "red" ? "红方" : "黑方",
    winner = side === "red" ? "黑方" : "红方";
  for (let i = 0; i < 90; i++)
    if (board[i]?.side === side && legalMoves(board, i, side).length)
      return checked ? `${label}被将军，请应将` : "";
  return `${winner}获胜（${checked ? "将死" : "困毙"}）`;
}
// 只执行通过合法性校验的走子，保持传入棋盘不变。
export function movePiece(
  board: Board,
  from: number,
  to: number,
  side: Side,
): Board | null {
  if (!legalMoves(board, from, side).includes(to)) return null;
  const next = [...board];
  next[to] = next[from];
  next[from] = null;
  return next;
}
