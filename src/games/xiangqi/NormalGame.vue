<script setup lang="ts">
import { ref, computed } from "vue";
import XiangqiBoard from "./Board.vue";
import BattleMode from "../../shared/BattleMode.vue";
import { useBoardCompanion } from "../../ai/useBoardCompanion";
import AiBattleNote from "../../ai/components/AiBattleNote.vue";

import { useWorkerTurn } from "../../shared/useWorkerTurn";
import type { XiangqiChoice } from "./ai";
import {
  createBoard,
  legalMoves,
  movePiece,
  opponent,
  outcome,
  name,
  type Side,
} from "./engine";
const board = ref(createBoard()),
  side = ref<Side>("red"),
  selected = ref(-1),
  last = ref<number[]>([]),
  message = ref("");
const mode = ref("computer");
// 只在未结束的黑方回合启动电脑。
const computerTurn = computed(
  () => mode.value === "computer" && side.value === "black" && !done.value,
);
// 查询当前电脑回合状态。
function enabled(): boolean {
  return computerTurn.value;
}
// 将棋盘转换为纯数据以安全传入后台线程。
function payload() {
  return {
    board: board.value.map((piece) => (piece ? { ...piece } : null)),
    side: side.value,
  };
}
// 每次搜索创建可独立终止的工作线程。
function worker(): Worker {
  return new Worker(new URL("./ai.worker.ts", import.meta.url), {
    type: "module",
  });
}
// 合法性复核由统一落子入口完成。
function applyComputer(move: XiangqiChoice): void {
  if (!applyMove(move.from, move.to)) fallback();
}
// 搜索异常时使用合法着兜底，避免电脑回合卡住。
function fallback(): void {
  if (!enabled()) return;
  for (let i = 0; i < 90; i++) {
    const moves = legalMoves(board.value, i, side.value);
    if (moves.length) {
      applyMove(i, moves[0]);
      return;
    }
  }
}
const { request, cancel, notice } = useWorkerTurn(
  enabled,
  payload,
  worker,
  applyComputer,
  fallback,
);
// 当前选择的合法落点，同时用于提示和点击校验。
const moves = computed(() =>
  selected.value < 0 ? [] : legalMoves(board.value, selected.value, side.value),
);
// 无着可走的胜负提示即终局。
const done = computed(() => message.value.includes("获胜"));
// 点击己方棋子选择，点击合法目标执行走子并更新将军和胜负状态。
function select(index: number): void {
  if (done.value || computerTurn.value || aiTurn.value) return;
  if (board.value[index]?.side === side.value) {
    selected.value = selected.value === index ? -1 : index;
    return;
  }
  if (selected.value < 0) return;
  applyMove(selected.value, index);
}
// 玩家与电脑共用合法走子与胜负更新，再调度下一方。
function applyMove(from: number, to: number): boolean {
  const next = movePiece(board.value, from, to, side.value);
  if (!next) return false;
  last.value = [from, to];
  board.value = next;
  selected.value = -1;
  side.value = opponent(side.value);
  message.value = outcome(board.value, side.value);
  changed();
  request();
  return true;
}
// 清空棋局及选择状态，恢复红方先手。
function reset(): void {
  cancel();
  notice.value = "";
  board.value = createBoard();
  side.value = "red";
  selected.value = -1;
  last.value = [];
  message.value = "";
  changed();
}
// 普通对局单独注册，残局挑战组件保持独立的固定规则和提示。
const { aiTurn, hintTargets, hintText, changed } = useBoardCompanion({
  game: "xiangqi",
  rules:
    "中国象棋，1红先手、2黑。遵循蹩马腿、塞象眼、炮架、九宫、将帅不可照面与应将规则，无合法着判负；不裁定长将长捉。行列从上到下、从左到右以1开始。",
  sides: ["红方", "黑方"],
  mode,
  turn: () => (side.value === "red" ? 1 : 2),
  result: () => (done.value ? message.value : null),
  state: () => ({
    rows: 10,
    columns: 9,
    board: board.value,
    lastMove: last.value,
    status: message.value,
  }),
  actions: () =>
    board.value.flatMap((piece, from) =>
      !piece || piece.side !== side.value
        ? []
        : legalMoves(board.value, from, side.value).map((to) => ({
            id: `move:${from}:${to}`,
            label: `${name(piece)} ${Math.floor(from / 9) + 1}行${(from % 9) + 1}列 → ${Math.floor(to / 9) + 1}行${(to % 9) + 1}列`,
            value: { from, to },
            targets: [from, to],
          })),
    ),
  apply: (m) => applyMove(m.from, m.to),
});
</script>
<template>
  <BattleMode v-model="mode" ai-enabled @change="reset" />
  <AiBattleNote :mode="mode" :ai-turn="aiTurn" side="黑方" :hint="hintText" />
  <div class="game-status">
    <strong aria-live="polite">{{
      aiTurn
        ? "轮到 AI 黑方…"
        : computerTurn
          ? "电脑思考中…"
          : message || `轮到${side === "red" ? "红方" : "黑方"}行棋`
    }}</strong><el-button @click="reset">重新开始</el-button>
  </div>
  <XiangqiBoard
    :board="board"
    :selected="selected"
    :last="last"
    :moves="moves"
    :hint="hintTargets.map(Number)"
    :disabled="done || computerTurn || aiTurn"
    @select="select"
  />
  <p class="game-note">
    红方先行 ·
    {{
      mode === "ai"
        ? "你执红，AI执黑"
        : mode === "computer"
          ? "你执红，电脑执黑 · 休闲难度"
          : "本地双人"
    }}
    · 点击棋子查看合法落点<br />不裁定长将、长捉等竞赛规则
  </p>
  <p v-if="notice" class="game-note" role="status">{{ notice }}</p>
</template>
