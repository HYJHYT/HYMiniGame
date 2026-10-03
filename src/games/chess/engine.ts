import { Chess, type Square, type PieceSymbol } from "chess.js";
export { Chess };
export type { Square, PieceSymbol };
export const GLYPHS = {
  w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
  b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" },
};
export const NAMES = { k: "王", q: "后", r: "车", b: "象", n: "马", p: "兵" };
// 转换格子索引为国际象棋坐标，白方位于棋盘下方。
export function square(index: number): Square {
  return `${"abcdefgh"[index % 8]}${8 - Math.floor(index / 8)}` as Square;
}
// 明确区分胜负与和棋原因，采用规则库的自动和棋判定。
export function status(game: Chess): string {
  const side = game.turn() === "w" ? "白方" : "黑方",
    other = game.turn() === "w" ? "黑方" : "白方";
  if (game.isCheckmate()) return `${other}获胜（将死）`;
  if (game.isStalemate()) return "逼和，本局和棋";
  if (game.isThreefoldRepetition()) return "三次重复局面，本局和棋";
  if (game.isInsufficientMaterial()) return "子力不足，本局和棋";
  if (game.isDrawByFiftyMoves()) return "五十回合规则，本局和棋";
  return `${side}${game.isCheck() ? "被将军，请应将" : "行棋"}`;
}
