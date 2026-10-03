<script setup lang="ts">
import { ref, computed } from "vue";
import BattleMode from "../../shared/BattleMode.vue";
import { useWorkerTurn } from "../../shared/useWorkerTurn";
import type { XiangqiChoice } from "./ai";
import {
  createBoard,
  name,
  legalMoves,
  movePiece,
  opponent,
  outcome,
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
  if (done.value || computerTurn.value) return;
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
}
// 用行列和棋名描述交叉点，支持读屏与测试定位。
function label(index: number): string {
  const p = board.value[index];
  return `${Math.floor(index / 9) + 1} 行 ${(index % 9) + 1} 列，${p ? (p.side === "red" ? "红" : "黑") + name(p) : "空位"}${moves.value.includes(index) ? "，可落子" : ""}`;
}
</script>
<template>
  <BattleMode v-model="mode" @change="reset" />
  <div class="game-status">
    <strong aria-live="polite">{{
      computerTurn
        ? "电脑思考中…"
        : message || `轮到${side === "red" ? "红方" : "黑方"}行棋`
    }}</strong
    ><el-button @click="reset">重新开始</el-button>
  </div>
  <div class="xiangqi-board" role="group" aria-label="中国象棋棋盘">
    <svg viewBox="0 0 9 10" aria-hidden="true">
      <path v-for="y in 10" :key="`h${y}`" :d="`M .5 ${y - 0.5} H 8.5`" />
      <path
        v-for="x in 9"
        :key="`v${x}`"
        :d="
          x === 1 || x === 9
            ? `M ${x - 0.5} .5 V 9.5`
            : `M ${x - 0.5} .5 V 4.5 M ${x - 0.5} 5.5 V 9.5`
        "
      />
      <path
        d="M 3.5 .5 L 5.5 2.5 M 5.5 .5 L 3.5 2.5 M 3.5 7.5 L 5.5 9.5 M 5.5 7.5 L 3.5 9.5"
      />
      <text x="2.5" y="5.15">楚 河</text>
      <text x="6.5" y="5.15">汉 界</text>
    </svg>
    <button
      v-for="(piece, i) in board"
      :key="i"
      :disabled="done || computerTurn"
      :aria-label="label(i)"
      :aria-pressed="selected === i"
      :class="{
        selected: selected === i,
        legal: moves.includes(i),
        last: last.includes(i),
      }"
      @click="select(i)"
    >
      <span v-if="piece" class="xq-piece" :class="piece.side">{{
        name(piece)
      }}</span
      ><i v-else-if="moves.includes(i)"></i>
    </button>
  </div>
  <p class="game-note">
    红方先行 ·
    {{ mode === "computer" ? "你执红，电脑执黑 · 休闲难度" : "本地双人" }} ·
    点击棋子查看合法落点<br />不裁定长将、长捉等竞赛规则
  </p>
  <p v-if="notice" class="game-note" role="status">{{ notice }}</p>
</template>
<style scoped>
.xiangqi-board {
  position: relative;
  display: grid;
  grid-template-columns: repeat(9, minmax(0, 1fr));
  aspect-ratio: 9/10;
  max-width: 460px;
  margin: auto;
  background: #ecd5ad;
  border-radius: 10px;
  overflow: hidden;
}
.xiangqi-board svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.xiangqi-board path {
  fill: none;
  stroke: #98764c;
  stroke-width: 0.025;
}
.xiangqi-board text {
  fill: #9b7547;
  font-size: 0.42px;
  text-anchor: middle;
  font-family: serif;
}
.xiangqi-board button {
  position: relative;
  z-index: 1;
  min-width: 0;
  padding: 0;
  display: grid;
  place-items: center;
  border: 0;
  background: transparent;
  aspect-ratio: 1;
}
.xq-piece {
  display: grid;
  place-items: center;
  width: 82%;
  height: 82%;
  background: radial-gradient(circle at 30% 20%, #fff2d0, #e7bb77);
  border: 2px solid currentColor;
  border-radius: 50%;
  font: 700 clamp(20px, 3vw, 31px)/1 serif;
  box-shadow: 1px 2px 3px #674b4340;
}
.xq-piece.red {
  color: #ac3d2e;
}
.xq-piece.black {
  color: #303d36;
}
.xiangqi-board .selected {
  background: #edb25680;
}
.xiangqi-board .legal .xq-piece {
  outline: 3px solid #759855;
  outline-offset: 1px;
}
.xiangqi-board .last {
  box-shadow: inset 0 0 0 2px #ae935a60;
}
.xiangqi-board i {
  width: 22%;
  height: 22%;
  border-radius: 50%;
  background: #55774499;
}
</style>
