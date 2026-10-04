import { name, type Board, type Kind, type Side } from "../engine";
import type { XiangqiChoice } from "../ai";
const kinds: Record<string, Kind> = {
  k: "king",
  a: "advisor",
  b: "elephant",
  n: "horse",
  r: "rook",
  c: "cannon",
  p: "pawn",
};
// 读取红下黑上的标准 FEN 局面，严格检查行宽和棋子符号。
export function parseFen(fen: string): Board {
  const rows = fen.split(" ")[0].split("/");
  if (rows.length !== 10) throw new Error("残局必须包含十行");
  const board: Board = [];
  for (const row of rows) {
    const cells: Board = [];
    for (const c of row) {
      if (/^[1-9]$/.test(c)) cells.push(...Array(Number(c)).fill(null));
      else {
        const kind = kinds[c.toLowerCase()];
        if (!kind) throw new Error("未知棋子");
        cells.push({ kind, side: c === c.toUpperCase() ? "red" : "black" });
      }
    }
    if (cells.length !== 9) throw new Error("残局每行必须包含九个交叉点");
    board.push(...cells);
  }
  if (
    ["red", "black"].some(
      (side) =>
        board.filter((p) => p?.kind === "king" && p.side === side).length !== 1,
    )
  )
    throw new Error("残局须包含双方将帅");
  return board;
}
// 使用固定长度编码区分完整局面与轮到哪一方，避免仅按步数套用棋谱。
export function positionKey(board: Board, side: Side): string {
  return (
    side +
    ":" +
    board
      .map((p) => {
        if (!p) return ".";
        const c = Object.keys(kinds).find((k) => kinds[k] === p.kind)!;
        return p.side === "red" ? c.toUpperCase() : c;
      })
      .join("")
  );
}
// UCCI 的 a0 位于红方左下角，与页面从左上角开始的索引相互转换。
export function decode(move: string): XiangqiChoice {
  if (!/^[a-i][0-9][a-i][0-9]$/.test(move)) throw new Error("无效残局着法");
  return {
    from: (9 - Number(move[1])) * 9 + move.charCodeAt(0) - 97,
    to: (9 - Number(move[3])) * 9 + move.charCodeAt(2) - 97,
  };
}
// 生成中文坐标描述，不依赖外部棋谱中可能不一致的记谱文本。
export function describe(board: Board, move: XiangqiChoice): string {
  const piece = board[move.from];
  return `${piece ? name(piece) : "棋子"}：${Math.floor(move.from / 9) + 1} 行 ${(move.from % 9) + 1} 列 → ${Math.floor(move.to / 9) + 1} 行 ${(move.to % 9) + 1} 列`;
}
