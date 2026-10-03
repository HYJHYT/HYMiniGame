<script setup lang="ts">
import { ref, computed } from "vue";
import Board from "../../shared/Board.vue";
import BattleMode from "../../shared/BattleMode.vue";
import { useComputerTurn } from "../../shared/useComputerTurn";
import { chooseGoMove } from "./ai";
import { SIZE, place, group, score } from "./engine";
const cells = ref<number[]>(Array(SIZE ** 2).fill(0)),
  player = ref(1),
  last = ref(-1),
  passes = ref(0),
  previous = ref(""),
  error = ref(""),
  phase = ref("play"),
  result = ref(""),
  marked = ref<number[]>([]),
  captures = ref([0, 0]);
const mode = ref("computer");
// 只有对弈阶段的白棋回合由电脑控制，终局确认保留给玩家。
const computerTurn = computed(
  () =>
    mode.value === "computer" && player.value === 2 && phase.value === "play",
);
// 读取回合状态，供调度器执行前再次核对。
function isComputerTurn(): boolean {
  return computerTurn.value;
}
const { schedule, cancel } = useComputerTurn(isComputerTurn, computerMove);
// 电脑复用合法落子或停手流程，保留简单劫及连续停手规则。
function computerMove(): void {
  const index = chooseGoMove(
    cells.value,
    player.value,
    previous.value,
    passes.value,
  );
  if (index === null) applyPass();
  else applyMove(index);
}
// 落子或在双方停一手后切换整块死子的标记。
function play(i: number) {
  if (computerTurn.value) return;
  if (phase.value === "done") return;
  if (phase.value === "review") {
    if (!cells.value[i]) return;
    const block = group(cells.value, i).stones;
    marked.value = marked.value.includes(i)
      ? marked.value.filter((n) => !block.includes(n))
      : [...marked.value, ...block];
    return;
  }
  applyMove(i);
}
// 双方共用落子逻辑，更新棋局后安排下一回合。
function applyMove(i: number): void {
  if (phase.value !== "play") return;
  const move = place(cells.value, i, player.value, previous.value);
  if (!move.board) {
    error.value = move.error!;
    return;
  }
  previous.value = cells.value.join(",");
  cells.value = move.board;
  captures.value[player.value - 1]! += move.captured;
  player.value = 3 - player.value;
  last.value = i;
  passes.value = 0;
  error.value = "";
  schedule();
}
// 连续停两手进入死子确认阶段，同时解除简单劫限制。
function applyPass() {
  if (phase.value !== "play") return;
  previous.value = cells.value.join(",");
  player.value = 3 - player.value;
  passes.value++;
  error.value = "";
  if (passes.value === 2) phase.value = "review";
  schedule();
}
// 玩家不能代替电脑停手。
function pass(): void {
  if (!computerTurn.value) applyPass();
}
// 移除双方共同确认的死子后按面积计分。
function finish() {
  cancel();
  const final = cells.value.map((v, i) => (marked.value.includes(i) ? 0 : v));
  const count = score(final);
  result.value = `黑 ${count.black} · 白 ${count.white}，${count.black > count.white ? "黑棋" : "白棋"}胜`;
  cells.value = final;
  marked.value = [];
  phase.value = "done";
}
// 恢复对局以解决终局争议。
function resume() {
  phase.value = "play";
  passes.value = 0;
  marked.value = [];
  error.value = "";
  schedule();
}
// 清空对局所有状态。
function reset() {
  cancel();
  cells.value = Array(SIZE ** 2).fill(0);
  player.value = 1;
  last.value = -1;
  passes.value = 0;
  previous.value = "";
  error.value = "";
  phase.value = "play";
  result.value = "";
  marked.value = [];
  captures.value = [0, 0];
}
</script>
<template>
  <BattleMode v-model="mode" @change="reset" />
  <div class="game-status">
    <strong aria-live="polite">{{
      result ||
      (phase === "review"
        ? mode === "computer"
          ? "请确认死子，点击棋块标记"
          : "双方确认死子，点击棋块标记"
        : computerTurn
          ? "电脑思考中…"
          : `轮到${player === 1 ? "黑棋" : "白棋"}落子`)
    }}</strong
    ><el-button @click="reset">重新开始</el-button>
  </div>
  <Board
    :cells="cells"
    :size="SIZE"
    :last="last"
    :marked="marked"
    :disabled="phase === 'done' || computerTurn"
    @play="play"
  />
  <div class="game-actions">
    <el-button v-if="phase === 'play'" :disabled="computerTurn" @click="pass"
      >停一手 {{ passes ? "（已连续 1 次）" : "" }}</el-button
    ><template v-if="phase === 'review'"
      ><el-button type="primary" @click="finish">{{
        mode === "computer" ? "确认死子，计分" : "双方同意，计分"
      }}</el-button
      ><el-button @click="resume">继续对局</el-button></template
    >
  </div>
  <p class="game-note">
    黑提 {{ captures[0] }} 子 · 白提 {{ captures[1] }} 子 · 白贴 7.5 目
  </p>
  <p class="error" role="status">{{ error }}</p>
  <p class="game-note" v-if="mode === 'computer'">
    你执黑，电脑执白 · 休闲棋力 · 终局死子由你确认<br />你停手后，电脑仅在有提子或救棋机会时继续。
  </p>
</template>
