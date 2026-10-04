import data from "./levels.json";
import {
  legalMoves,
  movePiece,
  opponent,
  type Board,
  type Side,
} from "../engine";
import type { XiangqiChoice } from "../ai";
import { parseFen, positionKey, describe } from "./notation";
export interface Level {
  id: number;
  title: string;
  tip: string;
  adaptation: string;
  source: string;
  fen: string;
  redMoves: number;
  book: Record<string, (XiangqiChoice & { plies: number }) | undefined>;
}
export const levels: Level[] = data;
// 按完整局面查找已验证策略，并再次检查合法性；绝不按步数盲目套谱。
export function bookMove(
  level: Level,
  board: Board,
  side: Side,
): XiangqiChoice | null {
  const move = level.book[positionKey(board, side)];
  return move && legalMoves(board, move.from, side).includes(move.to)
    ? { from: move.from, to: move.to }
    : null;
}
// 生成一条双方参考着法的复盘快照，复盘不写入通关进度。
export function solution(
  level: Level,
): { board: Board; last: number[]; text: string }[] {
  let board = parseFen(level.fen),
    side: Side = "red";
  const frames = [{ board, last: [] as number[], text: "初始局面 · 红先" }];
  for (let step = 0; step < 40; step++) {
    const move = bookMove(level, board, side);
    if (!move) break;
    const text = `${side === "red" ? "红方" : "黑方"} ${describe(board, move)}`;
    const next = movePiece(board, move.from, move.to, side);
    if (!next) break;
    board = next;
    frames.push({ board, last: [move.from, move.to], text });
    side = opponent(side);
  }
  return frames;
}
