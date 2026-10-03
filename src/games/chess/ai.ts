import { Chess, type Move, type PieceSymbol } from "chess.js";
import { searchBest } from "../../shared/boardSearch";
export interface ChessChoice {
  from: Move["from"];
  to: Move["to"];
  promotion?: PieceSymbol;
}
const VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};
// 从当前行棋方视角衡量子力、中央控制及兵的推进。
function evaluate(game: Chess): number {
  let score = 0;
  game.board().forEach((row, y) =>
    row.forEach((piece, x) => {
      // 为每个棋子叠加位置价值，王在开局更偏向底线安全位置。
      if (!piece) return;
      const advance = piece.color === "w" ? 6 - y : y - 1,
        center = 7 - Math.abs(x - 3.5) - Math.abs(y - 3.5);
      const position =
        piece.type === "p"
          ? advance * 9
          : piece.type === "k"
            ? -center * 5
            : center * (piece.type === "n" ? 7 : 3);
      score +=
        (piece.color === game.turn() ? 1 : -1) *
        (VALUES[piece.type] + position);
    }),
  );
  return score;
}
// 使用完整 PGN 重建历史，保留三次重复判定以及易位、过路兵和升变状态。
export function chooseChessMove(
  pgn: string,
  budgetMs = 650,
): ChessChoice | null {
  const game = new Chess();
  game.loadPgn(pgn);
  return searchBest<Move>(
    {
      // 优先搜索吃子、升变和将军，提升有限时间内的有效搜索深度。
      moves: () =>
        game.moves({ verbose: true }).sort((a, b) => priority(b) - priority(a)),
      // 搜索中落子由规则库验证。
      play: (move) => {
        game.move(move);
      },
      // 即使超时也撤销模拟落子。
      undo: () => {
        game.undo();
      },
      // 局面价值采用当前行棋方视角。
      evaluate: () => evaluate(game),
      // 所有自动和棋条件均保留完整对局历史。
      terminal: () => (game.isDraw() ? 0 : null),
      // 无合法着且被将军即将死，否则为逼和。
      noMoves: (ply) => (game.isCheck() ? -100000 + ply : 0),
    },
    budgetMs,
  );
}
// 吃子按被吃子价值优先，同等情况下考虑升变和将军。
function priority(move: Move): number {
  return (
    (move.captured ? VALUES[move.captured] * 10 - VALUES[move.piece] : 0) +
    (move.promotion ? VALUES[move.promotion] : 0) +
    (move.san.includes("+") || move.san.includes("#") ? 50 : 0)
  );
}
