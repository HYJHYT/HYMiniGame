<script setup lang="ts">
import { ref, computed } from "vue";
import Board from "../../shared/Board.vue";
import BattleMode from "../../shared/BattleMode.vue";
import { useComputerTurn } from "../../shared/useComputerTurn";
import { chooseTicMove } from "./ticAi";
import { chooseGomokuMove } from "./gomokuAi";
import { hasWon } from "./engine";
const props = defineProps<{ size: number; target: number }>();
const cells = ref<number[]>(Array(props.size ** 2).fill(0)),
  player = ref(1),
  result = ref(""),
  last = ref(-1);
const mode = ref("computer");
// 电脑固定后手，胜负确定后立即停止电脑回合。
const computerTurn = computed(
  () => mode.value === "computer" && player.value === 2 && !result.value,
);
// 读取当前回合供公共调度器执行前再次检查。
function isComputerTurn(): boolean {
  return !!computerTurn.value;
}
const { schedule, cancel } = useComputerTurn(isComputerTurn, computerMove);
// 根据棋盘选择独立策略，再通过正常落子入口应用结果。
function computerMove(): void {
  const index =
    props.size === 3
      ? chooseTicMove(cells.value, player.value)
      : chooseGomokuMove(cells.value, player.value);
  if (index !== null) applyMove(index);
}
// 根据游戏类型显示棋子名称。
const label = computed(() =>
  props.size === 3
    ? player.value === 1
      ? "X"
      : "O"
    : player.value === 1
      ? "黑棋"
      : "白棋",
);
// 落子后判断胜负与平局。
function applyMove(i: number) {
  if (cells.value[i] || result.value) return;
  cells.value[i] = player.value;
  last.value = i;
  if (hasWon(cells.value, props.size, i, props.target))
    result.value = `${label.value}获胜！`;
  else if (cells.value.every(Boolean)) result.value = "棋逢对手，本局平局";
  else player.value = 3 - player.value;
  schedule();
}
// 电脑回合禁止玩家操作。
function play(i: number): void {
  if (!computerTurn.value) applyMove(i);
}
// 重置棋局和当前玩家。
function reset() {
  cancel();
  cells.value = Array(props.size ** 2).fill(0);
  player.value = 1;
  result.value = "";
  last.value = -1;
}
</script>
<template>
  <BattleMode v-model="mode" @change="reset" />
  <div class="game-status">
    <strong aria-live="polite">{{
      result || (computerTurn ? "电脑思考中…" : `轮到 ${label} 落子`)
    }}</strong
    ><el-button @click="reset">重新开始</el-button>
  </div>
  <div v-if="size === 3" class="tic-board">
    <button
      v-for="(cell, i) in cells"
      :key="i"
      :disabled="!!result || !!cell || !!computerTurn"
      :aria-label="`第 ${i + 1} 格 ${cell ? (cell === 1 ? 'X' : 'O') : '空位'}`"
      :class="{ 'o-cell': cell === 2 }"
      @click="play(i)"
    >
      {{ cell ? (cell === 1 ? "×" : "○") : "" }}
    </button>
  </div>
  <Board
    v-else
    :cells="cells"
    :size="size"
    :last="last"
    :disabled="!!result || !!computerTurn"
    @play="play"
  />
  <p class="game-note">
    {{ size === 3 ? "三点一线，即刻获胜" : "黑棋先手 · 自由五子棋 · 无禁手" }} ·
    {{
      mode === "computer"
        ? size === 3
          ? "你执 X，电脑执 O"
          : "你执黑，电脑执白"
        : "本地双人"
    }}
  </p>
</template>
