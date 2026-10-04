<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import { ElRadioGroup, ElRadioButton } from "element-plus";
import { createGame, reveal, toggleFlag, MINE_COUNT } from "./engine";
const game = ref(createGame()),
  mode = ref("reveal"),
  seconds = ref(0);
let start = 0,
  timer: ReturnType<typeof setInterval> | undefined;
// 由实际旗子数量计算剩余可用旗子。
const flags = computed(
  () => MINE_COUNT - game.value.cells.filter((cell) => cell.flag).length,
);
// 终局锁定所有操作。
const done = computed(
  () => game.value.status === "won" || game.value.status === "lost",
);
// 仅在第一次实际翻开时启动计时，终局记录最终经过秒数。
function open(index: number): void {
  const previous = game.value;
  game.value = reveal(game.value, index);
  if (previous === game.value) return;
  if (previous.status === "ready") start = performance.now();
  seconds.value = Math.floor((performance.now() - start) / 1000);
}
// 鼠标左键或触屏按当前工具执行操作。
function click(index: number): void {
  if (mode.value === "flag") flag(index);
  else open(index);
}
// 鼠标右键直接插旗，不受当前触屏工具影响。
function flag(index: number): void {
  game.value = toggleFlag(game.value, index);
}
// 清空棋盘、工具和计时状态。
function reset(): void {
  game.value = createGame();
  mode.value = "reveal";
  seconds.value = 0;
  start = 0;
}
// 显示雷、错误旗子或邻雷数字，终局展示全部雷。
function symbol(index: number): string {
  const cell = game.value.cells[index];
  if (done.value && cell.mine) return "✹";
  if (game.value.status === "lost" && cell.flag && !cell.mine) return "×";
  if (cell.flag) return "⚑";
  return cell.open && cell.adjacent ? String(cell.adjacent) : "";
}
// 读屏标签不会泄露未翻开格子的雷分布。
function label(index: number): string {
  const cell = game.value.cells[index];
  return `${Math.floor(index / 9) + 1} 行 ${(index % 9) + 1} 列，${cell.flag ? "已插旗" : cell.open ? (cell.mine ? "地雷" : `周围 ${cell.adjacent} 颗雷`) : "未翻开"}`;
}
// 按实际经过时间刷新计时，后台节流不影响统计。
onMounted(() => {
  timer = setInterval(() => {
    if (game.value.status === "playing")
      seconds.value = Math.floor((performance.now() - start) / 1000);
  }, 200);
});
// 离开游戏时释放刷新时钟。
onUnmounted(() => clearInterval(timer));
</script>
<template>
  <div class="game-status">
    <strong aria-live="polite">{{
      game.status === "won"
        ? "排雷成功！"
        : game.status === "lost"
          ? "踩到地雷了，再试一次"
          : "扫雷 · 9 × 9"
    }}</strong
    ><el-button @click="reset">重新开始</el-button>
  </div>
  <div class="mines-info">
    <span>⚑ 剩余旗子 {{ flags }}</span
    ><span>{{ seconds }} 秒</span>
  </div>
  <el-radio-group v-model="mode" aria-label="扫雷操作"
    ><el-radio-button value="reveal">翻开</el-radio-button
    ><el-radio-button value="flag">插旗</el-radio-button></el-radio-group
  >
  <div class="mines-board" role="group" aria-label="扫雷棋盘">
    <button
      v-for="(cell, i) in game.cells"
      :key="i"
      :class="{
        open: cell.open,
        flagged: cell.flag,
        exploded: game.exploded === i,
      }"
      :data-number="cell.adjacent"
      :disabled="done || cell.open"
      :aria-label="label(i)"
      @click="click(i)"
      @contextmenu.prevent="flag(i)"
    >
      {{ symbol(i) }}
    </button>
  </div>
  <p class="game-note">
    10 颗雷 · 首次翻开及周边安全<br />电脑右键插旗，手机切换上方工具 ·
    翻开所有安全格获胜
  </p>
</template>
<style scoped>
.mines-info {
  display: flex;
  justify-content: space-between;
  color: #728269;
  font-size: 13px;
  margin-bottom: 18px;
}
.mines-board {
  display: grid;
  grid-template-columns: repeat(9, minmax(0, 1fr));
  gap: 3px;
  padding: 8px;
  max-width: 440px;
  margin: 20px auto;
  background: #dce4cf;
  border-radius: 10px;
}
.mines-board button {
  aspect-ratio: 1;
  min-width: 0;
  padding: 0;
  border: 1px solid #a2b38f;
  border-radius: 4px;
  background: #93ab7d;
  box-shadow: inset 1px 2px #d7e1c9;
  color: #243e32;
  font-weight: 800;
  font-size: clamp(15px, 3vw, 23px);
}
.mines-board .open {
  background: #f0f3e7;
  border-color: #d0dac2;
  box-shadow: none;
}
.mines-board .flagged {
  color: #b76534;
}
.mines-board .exploded {
  background: #e3a293;
}
.mines-board .open[data-number="1"] {
  color: #3871a0;
}
.mines-board .open[data-number="2"] {
  color: #447c46;
}
.mines-board .open[data-number="3"] {
  color: #bd5b43;
}
</style>
