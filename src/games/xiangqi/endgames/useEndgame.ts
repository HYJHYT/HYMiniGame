import { computed, ref } from "vue";
import { readRecord, saveRecord } from "../../../shared/storage";
import { useWorkerTurn } from "../../../shared/useWorkerTurn";
import { legalMoves, movePiece, opponent, outcome, type Side } from "../engine";
import type { XiangqiChoice } from "../ai";
import { levels, bookMove } from "./levels";
import { parseFen, positionKey, describe } from "./notation";
// 关卡控制独立管理对局、进度和后台搜索，普通对战不受影响。
export function useEndgame() {
  const saved = readRecord("xiangqi-endgames-v1");
  const completed = ref(
    Number.isFinite(saved) ? Math.max(0, Math.min(10, Math.floor(saved))) : 0,
  );
  const index = ref(Math.min(completed.value, 9)),
    board = ref(parseFen(levels[index.value].fen));
  const side = ref<Side>("red"),
    selected = ref(-1),
    last = ref<number[]>([]),
    hint = ref<number[]>([]),
    hintText = ref("");
  const result = ref<"playing" | "won" | "lost" | "draw">("playing"),
    message = ref(""),
    hintBusy = ref(false),
    redMoves = ref(0),
    replay = ref(false);
  let seen = new Map<string, number>([[positionKey(board.value, "red"), 1]]);
  // 当前关卡信息只由关卡索引决定。
  const level = computed(() => levels[index.value]);
  // 黑方思考及提示搜索期间锁定棋盘，重试和切关仍能取消搜索。
  const thinking = computed(
    () =>
      result.value === "playing" && (side.value === "black" || hintBusy.value),
  );
  // 当前红子可走的目标，复用原有规则引擎。
  const moves = computed(() =>
    selected.value < 0
      ? []
      : legalMoves(board.value, selected.value, side.value),
  );
  // 只允许当前有效对局发起后台操作。
  function enabled(): boolean {
    return thinking.value && !replay.value;
  }
  // 拷贝响应式数据，避免线程消息序列化失败。
  function payload() {
    return {
      board: board.value.map((p) => (p ? { ...p } : null)),
      side: side.value,
      level: index.value,
    };
  }
  // 每次请求生成可终止的独立搜索线程。
  function worker(): Worker {
    return new Worker(new URL("./endgame.worker.ts", import.meta.url), {
      type: "module",
    });
  }
  // 黑方搜索结果用于落子，红方搜索结果仅作提示，不替玩家行棋。
  function received(move: XiangqiChoice): void {
    if (side.value === "red") {
      hintBusy.value = false;
      if (!legalMoves(board.value, move.from, "red").includes(move.to)) {
        hintText.value = "暂未找到提示，可以重试本关。";
        return;
      }
      hint.value = [move.from, move.to];
      hintText.value = `搜索建议（不保证必胜）：${describe(board.value, move)}`;
    } else if (!apply(move)) fallback();
  }
  // 线程失败时优先采用验证着；红方不伪造必胜提示。
  function fallback(): void {
    if (side.value === "red") {
      hintBusy.value = false;
      hintText.value = "提示搜索暂不可用，可继续行棋或重试。";
      return;
    }
    const book = bookMove(level.value, board.value, "black");
    if (book) {
      apply(book);
      return;
    }
    for (let from = 0; from < 90; from++) {
      const to = legalMoves(board.value, from, "black")[0];
      if (to !== undefined) {
        apply({ from, to });
        return;
      }
    }
  }
  const { request, cancel, notice } = useWorkerTurn(
    enabled,
    payload,
    worker,
    received,
    fallback,
  );
  // 检查实际胜负才通关；其他合法路线也可获胜，重复三次结束本次练习。
  function apply(move: XiangqiChoice): boolean {
    if (result.value !== "playing") return false;
    const next = movePiece(board.value, move.from, move.to, side.value);
    if (!next) return false;
    if (side.value === "red") redMoves.value++;
    board.value = next;
    last.value = [move.from, move.to];
    selected.value = -1;
    hint.value = [];
    hintText.value = "";
    side.value = opponent(side.value);
    message.value = outcome(next, side.value);
    if (message.value.includes("获胜")) {
      result.value = message.value.startsWith("红方") ? "won" : "lost";
      if (result.value === "won") {
        completed.value = Math.max(completed.value, index.value + 1);
        saveRecord("xiangqi-endgames-v1", completed.value);
      }
    } else {
      const key = positionKey(next, side.value),
        count = (seen.get(key) || 0) + 1;
      seen.set(key, count);
      if (count >= 3) {
        result.value = "draw";
        message.value = "局面重复三次，本次练习结束，可重试。";
      }
    }
    request();
    return true;
  }
  // 玩家只操作红方，不因偏离参考谱而拒绝合法着法。
  function select(square: number): void {
    if (thinking.value || result.value !== "playing" || replay.value) return;
    if (board.value[square]?.side === "red") {
      selected.value = selected.value === square ? -1 : square;
      return;
    }
    if (selected.value >= 0) apply({ from: selected.value, to: square });
  }
  // 切关和重试完整清空旧请求、棋盘和提示，未解锁关不能进入。
  function load(next = index.value): void {
    if (
      !Number.isInteger(next) ||
      next < 0 ||
      next >= levels.length ||
      next > completed.value
    )
      return;
    cancel();
    index.value = next;
    board.value = parseFen(level.value.fen);
    side.value = "red";
    selected.value = -1;
    last.value = [];
    hint.value = [];
    hintText.value = "";
    result.value = "playing";
    message.value = "";
    notice.value = "";
    hintBusy.value = false;
    redMoves.value = 0;
    replay.value = false;
    seen = new Map([[positionKey(board.value, "red"), 1]]);
  }
  // 已验证局面给出确定的取胜提示；离谱局面明确标注为搜索建议。
  function showHint(): void {
    if (thinking.value || result.value !== "playing" || replay.value) return;
    const move = bookMove(level.value, board.value, "red");
    if (move) {
      hint.value = [move.from, move.to];
      hintText.value = `取胜提示：${describe(board.value, move)}`;
      return;
    }
    hintBusy.value = true;
    request();
  }
  // 仅通关关卡开放参考复盘，开关复盘会取消或恢复当前后台操作。
  function toggleReplay(): void {
    if (index.value >= completed.value) return;
    cancel();
    hintBusy.value = false;
    replay.value = !replay.value;
    if (!replay.value) request();
  }
  return {
    levels,
    completed,
    index,
    level,
    board,
    side,
    selected,
    last,
    hint,
    hintText,
    result,
    message,
    thinking,
    moves,
    notice,
    redMoves,
    replay,
    select,
    load,
    showHint,
    toggleReplay,
  };
}
