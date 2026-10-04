<script setup lang="ts">
import { computed, ref } from "vue";
import XiangqiBoard from "../Board.vue";
import { solution, type Level } from "./levels";
const props = defineProps<{ level: Level }>(),
  index = ref(0);
// 复盘使用独立快照，避免改变正在玩的棋局。
const frames = computed(() => solution(props.level));
// 当前复盘画面与文字保持同一步。
const frame = computed(() => frames.value[index.value]);
</script>
<template>
  <div class="game-status">
    <strong>参考解法 {{ index }} / {{ frames.length - 1 }} 着</strong>
  </div>
  <XiangqiBoard :board="frame.board" :last="frame.last" disabled />
  <p class="game-note" aria-live="polite">{{ frame.text }}</p>
  <div class="game-actions">
    <el-button :disabled="!index" @click="index = 0">初始局面</el-button
    ><el-button :disabled="!index" @click="index--">上一步</el-button
    ><el-button :disabled="index === frames.length - 1" @click="index++"
      >下一步</el-button
    >
  </div>
</template>
