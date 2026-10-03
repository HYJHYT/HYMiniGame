import {
  legalMoves,
  opponent,
  type Board,
  type Side,
  type Kind,
} from "./engine";
import { searchBest } from "../../shared/boardSearch";
export interface XiangqiChoice {
  from: number;
  to: number;
}
const VALUES: Record<Kind, number> = {
  king: 20000,
  rook: 900,
  cannon: 450,
  horse: 400,
  elephant: 200,
  advisor: 200,
  pawn: 100,
};
// 遍历当前一方合法着，并按吃子收益排列搜索顺序。
function allMoves(board: Board, side: Side): XiangqiChoice[] {
  const moves: XiangqiChoice[] = [];
  for (let from = 0; from < 90; from++)
    if (board[from]?.side === side)
      for (const to of legalMoves(board, from, side)) moves.push({ from, to });
  return moves.sort((a, b) => priority(board, b) - priority(board, a));
}
// 计算吃子排序分数，避免优先拿高价值棋子换小子。
function priority(board: Board, move: XiangqiChoice): number {
  return board[move.to]
    ? VALUES[board[move.to]!.kind] * 10 - VALUES[board[move.from]!.kind]
    : 0;
}
// 按子力、兵卒过河和马炮中央位置评价局面。
function evaluate(board: Board, side: Side): number {
  let score = 0;
  board.forEach((piece, index) => {
    // 位置信息仅作子力之外的小权重修正。
    if (!piece) return;
    const y = Math.floor(index / 9),
      advance = piece.side === "red" ? 9 - y : y,
      center = 4 - Math.abs((index % 9) - 4);
    const position =
      piece.kind === "pawn"
        ? advance * 10 + (advance >= 5 ? 70 : 0)
        : piece.kind === "horse" || piece.kind === "cannon"
          ? center * 8
          : 0;
    score += (piece.side === side ? 1 : -1) * (VALUES[piece.kind] + position);
  });
  return score;
}
// 搜索使用棋盘副本和撤销栈，中国象棋无棋可走一律判负（包括困毙）。
export function chooseXiangqiMove(
  initial: Board,
  initialSide: Side,
  budgetMs = 650,
): XiangqiChoice | null {
  let board = [...initial],
    side = initialSide;
  const stack: Board[] = [];
  return searchBest<XiangqiChoice>(
    {
      // 合法走子生成同时过滤自陷将军。
      moves: () => allMoves(board, side),
      // 只执行已经由规则引擎产生的候选走法。
      play: (move) => {
        stack.push(board);
        board = [...board];
        board[move.to] = board[move.from];
        board[move.from] = null;
        side = opponent(side);
      },
      // 撤销整步模拟，恢复当前方。
      undo: () => {
        board = stack.pop()!;
        side = opponent(side);
      },
      // 从当前方视角评价，供负极大值搜索使用。
      evaluate: () => evaluate(board, side),
      // 沿用首版规则，不添加长将、长捉裁定。
      terminal: () => null,
      // 无合法着时将死或困毙均判负。
      noMoves: (ply) => -100000 + ply,
    },
    budgetMs,
  );
}
