import { chooseChessMove } from "./ai";
// 独立线程接收完整对局历史并返回合法着法。
self.onmessage = (event: MessageEvent<string>) => {
  self.postMessage(chooseChessMove(event.data));
};
