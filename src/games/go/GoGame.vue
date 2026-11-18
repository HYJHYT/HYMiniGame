<script setup lang="ts">
import { ref, computed } from "vue";
import Board from "../../shared/Board.vue";
import BattleMode from "../../shared/BattleMode.vue";
import { useBoardCompanion, cellAction } from "../../ai/useBoardCompanion";
import AiBattleNote from "../../ai/components/AiBattleNote.vue";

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
  if (computerTurn.value || aiTurn.value) return;
  if (phase.value === "done") return;
  if (phase.value === "review") {
    if (!cells.value[i]) return;
    const block = group(cells.value, i).stones;
    marked.value = marked.value.includes(i)
      ? marked.value.filter((n) => !block.includes(n))
      : [...marked.value, ...block];
    changed();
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
  changed();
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
  changed();
  schedule();
}
// 玩家不能代替电脑停手。
function pass(): void {
  if (!computerTurn.value && !aiTurn.value) applyPass();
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
  changed();
}
// 恢复对局以解决终局争议。
function resume() {
  phase.value = "play";
  passes.value = 0;
  marked.value = [];
  error.value = "";
  changed();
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
  changed();
}
// 停一手与普通落子共用动作协议，死子确认和计分仍由玩家完成。
const { aiTurn, hintTargets, hintText, changed } = useBoardCompanion({
  game: "go",
  rules:
    "9路围棋，1黑先手、2白，白贴7.5目，面积计分。禁止自杀与简单劫；连续两次停手进入人工确认死子，之后计分或继续对局。",
  sides: ["黑棋", "白棋"],
  mode,
  turn: () => player.value,
  result: () => result.value || null,
  canAct: () => phase.value === "play",
  state: () => ({
    size: SIZE,
    board: cells.value,
    previous: previous.value,
    passes: passes.value,
    captures: captures.value,
    phase: phase.value,
    markedDead: marked.value,
    lastMove: last.value,
  }),
  actions: () => [
    ...cells.value.flatMap((cell, i) =>
      !cell && place(cells.value, i, player.value, previous.value).board
        ? [cellAction(i, SIZE)]
        : [],
    ),
    { id: "pass", label: "停一手", value: -1, targets: [] },
  ],
  apply: (i) => (i === -1 ? applyPass() : applyMove(i)),
  fallback: () => {
    const i = chooseGoMove(
      cells.value,
      player.value,
      previous.value,
      passes.value,
    );
    return i === null ? "pass" : cellAction(i, SIZE).id;
  },
});
</script>
<template>
  <BattleMode v-model="mode" ai-enabled @change="reset" />
  <AiBattleNote :mode="mode" :ai-turn="aiTurn" side="白棋" :hint="hintText" />
  <div class="game-status">
    <strong aria-live="polite">{{
      result ||
      (phase === "review"
        ? mode !== "local"
          ? "请确认死子，点击棋块标记"
          : "双方确认死子，点击棋块标记"
        : aiTurn
          ? "轮到 AI 白棋…"
          : computerTurn
            ? "电脑思考中…"
            : `轮到${player === 1 ? "黑棋" : "白棋"}落子`)
    }}</strong><el-button @click="reset">重新开始</el-button>
  </div>
  <Board
    :cells="cells"
    :size="SIZE"
    :last="last"
    :marked="phase === 'play' ? hintTargets.map(Number) : marked"
    :disabled="phase === 'done' || computerTurn || aiTurn"
    @play="play"
  />
  <div class="game-actions">
    <el-button
      v-if="phase === 'play'"
      :disabled="computerTurn || aiTurn"
      @click="pass"
      >停一手 {{ passes ? "（已连续 1 次）" : "" }}</el-button
    ><template v-if="phase === 'review'"
      ><el-button type="primary" @click="finish">{{
        mode !== "local" ? "确认死子，计分" : "双方同意，计分"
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
