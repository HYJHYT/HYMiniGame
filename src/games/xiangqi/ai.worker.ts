import { chooseXiangqiMove } from "./ai";
import type { Board, Side } from "./engine";
// 后台线程接收纯棋盘数据，避免 Vue 响应式对象进入消息通道。
self.onmessage = (event: MessageEvent<{ board: Board; side: Side }>) => {
  self.postMessage(chooseXiangqiMove(event.data.board, event.data.side));
};
