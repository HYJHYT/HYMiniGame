<script setup lang="ts">
import { ref, computed } from "vue";
import Board from "../../shared/Board.vue";
import { hasWon } from "./engine";
const props = defineProps<{ size: number; target: number }>();
const cells = ref<number[]>(Array(props.size ** 2).fill(0)),
  player = ref(1),
  result = ref(""),
  last = ref(-1);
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
function play(i: number) {
  if (cells.value[i] || result.value) return;
  cells.value[i] = player.value;
  last.value = i;
  if (hasWon(cells.value, props.size, i, props.target))
    result.value = `${label.value}获胜！`;
  else if (cells.value.every(Boolean)) result.value = "棋逢对手，本局平局";
  else player.value = 3 - player.value;
}
// 重置棋局和当前玩家。
function reset() {
  cells.value = Array(props.size ** 2).fill(0);
  player.value = 1;
  result.value = "";
  last.value = -1;
}
</script>
<template>
  <div class="game-status">
    <strong aria-live="polite">{{ result || `轮到 ${label} 落子` }}</strong
    ><el-button @click="reset">重新开始</el-button>
  </div>
  <div v-if="size === 3" class="tic-board">
    <button
      v-for="(cell, i) in cells"
      :key="i"
      :disabled="!!result || !!cell"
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
    :disabled="!!result"
    @play="play"
  />
  <p class="game-note">
    {{ size === 3 ? "三点一线，即刻获胜" : "黑棋先手 · 自由五子棋 · 无禁手" }} ·
    本地双人
  </p>
</template>
