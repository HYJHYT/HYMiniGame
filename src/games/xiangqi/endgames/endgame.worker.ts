import { chooseXiangqiMove } from "../ai";
import { levels, bookMove } from "./levels";
import type { Board, Side } from "../engine";
// 验证库内优先选择防守或提示；其他合法变化交给既有人机搜索继续处理。
self.onmessage = (
  event: MessageEvent<{ board: Board; side: Side; level: number }>,
) => {
  const { board, side, level } = event.data;
  self.postMessage(
    bookMove(levels[level], board, side) || chooseXiangqiMove(board, side),
  );
};
