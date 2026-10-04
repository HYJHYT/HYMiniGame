<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { createBoard, slide, spawn, canMove, type Direction } from "./engine";
import { readRecord, saveRecord } from "../../shared/storage";
const board = ref(createBoard()),
  score = ref(0),
  best = ref(readRecord("2048")),
  over = ref(false),
  celebrate = ref(false),
  reached = ref(false);
let pointer: { id: number; x: number; y: number } | null = null;
// 只有实际移动才生成新数字并更新分数，无效按键不改变棋盘。
function move(direction: Direction): void {
  if (over.value || celebrate.value) return;
  const result = slide(board.value, direction);
  if (!result.changed) return;
  board.value = spawn(result.board);
  score.value += result.score;
  if (score.value > best.value) {
    best.value = score.value;
    saveRecord("2048", best.value);
  }
  if (!reached.value && board.value.some((value) => value >= 2048)) {
    reached.value = true;
    celebrate.value = true;
  }
  over.value = !canMove(board.value);
}
// 达到目标后允许继续冲击更大的数字。
function resume(): void {
  celebrate.value = false;
}
// 重置本局，同时保留本地最高分。
function reset(): void {
  board.value = createBoard();
  score.value = 0;
  over.value = false;
  celebrate.value = false;
  reached.value = false;
  pointer = null;
}
// 方向键控制，输入框内不拦截输入。
function keydown(event: KeyboardEvent): void {
  if ((event.target as HTMLElement)?.closest("input,textarea,select")) return;
  const keys: Record<string, Direction> = {
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowUp: "up",
    ArrowDown: "down",
  };
  if (keys[event.key]) {
    event.preventDefault();
    move(keys[event.key]);
  }
}
// 捕获一根手指或鼠标的滑动起点。
function down(event: PointerEvent): void {
  // 弹层按钮保留原生点击目标，不参与棋盘手势捕获。
  if ((event.target as HTMLElement)?.closest("button")) return;
  if (!event.isPrimary || event.button !== 0) return;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}
// 按主方向识别滑动，短距离点击不触发移动。
function up(event: PointerEvent): void {
  if (!pointer || pointer.id !== event.pointerId) return;
  const dx = event.clientX - pointer.x,
    dy = event.clientY - pointer.y;
  pointer = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  move(
    Math.abs(dx) > Math.abs(dy)
      ? dx > 0
        ? "right"
        : "left"
      : dy > 0
        ? "down"
        : "up",
  );
}
// 系统取消触屏手势时丢弃未完成输入。
function cancelPointer(): void {
  pointer = null;
}
// 按数值区间设置配色，大数字保持可读。
function tileClass(value: number): string {
  return value ? `tile-${Math.min(11, Math.log2(value))}` : "empty";
}
// 进入时注册键盘操作。
onMounted(() => window.addEventListener("keydown", keydown));
// 退出后不再拦截方向键。
onUnmounted(() => window.removeEventListener("keydown", keydown));
</script>
<template>
  <div class="game-status">
    <strong
      >得分 {{ score }} <span class="muted">/ 最高 {{ best }}</span></strong
    ><el-button @click="reset">重新开始</el-button>
  </div>
  <div
    class="merge-board"
    role="group"
    aria-label="2048 棋盘，可滑动或使用方向键"
    tabindex="0"
    @pointerdown="down"
    @pointerup="up"
    @pointercancel="cancelPointer"
  >
    <div
      v-for="(value, i) in board"
      :key="i"
      class="merge-tile"
      :class="tileClass(value)"
      :aria-label="`第 ${i + 1} 格 ${value || '空位'}`"
    >
      {{ value || "" }}
    </div>
    <div v-if="celebrate || over" class="merge-overlay" aria-live="polite">
      <strong>{{ celebrate ? "合成 2048！" : "没有可移动的格子了" }}</strong
      ><el-button v-if="celebrate" type="primary" @click.stop="resume"
        >继续挑战</el-button
      ><el-button v-else type="primary" @click.stop="reset">再来一局</el-button>
    </div>
  </div>
  <div class="game-actions">
    <el-button aria-label="向左" @click="move('left')">←</el-button
    ><el-button aria-label="向上" @click="move('up')">↑</el-button
    ><el-button aria-label="向下" @click="move('down')">↓</el-button
    ><el-button aria-label="向右" @click="move('right')">→</el-button>
  </div>
  <p class="game-note">
    方向键、滑动或按钮操作 · 相同数字合并<br />达到 2048 后可继续挑战更大的数字
  </p>
</template>
<style scoped>
.merge-board {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  padding: 12px;
  max-width: 420px;
  aspect-ratio: 1;
  margin: 20px auto;
  background: #b7bda4;
  border-radius: 14px;
  touch-action: none;
  user-select: none;
}
.merge-tile {
  display: grid;
  place-items: center;
  min-width: 0;
  aspect-ratio: 1;
  border-radius: 8px;
  background: #d5dac6;
  color: #48613f;
  font-size: clamp(22px, 4vw, 38px);
  font-weight: 800;
}
.tile-1 {
  background: #f1f0dc;
}
.tile-2 {
  background: #e5e9c2;
}
.tile-3 {
  background: #d3dda1;
}
.tile-4 {
  background: #b4cd84;
}
.tile-5 {
  background: #8cae66;
  color: white;
}
.tile-6 {
  background: #668e51;
  color: white;
}
.tile-7 {
  background: #46744b;
  color: white;
}
.tile-8 {
  background: #d6ac5f;
  color: white;
}
.tile-9 {
  background: #ce974c;
  color: white;
  font-size: 27px;
}
.tile-10 {
  background: #bf8040;
  color: white;
  font-size: 25px;
}
.tile-11 {
  background: #a96b33;
  color: white;
  font-size: 22px;
}
.merge-overlay {
  position: absolute;
  inset: 0;
  background: #f2f3e6e8;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 15px;
}
.merge-overlay strong {
  font-size: 22px;
}
@media (max-width: 460px) {
  .merge-board {
    gap: 7px;
    padding: 9px;
  }
  .merge-tile {
    font-size: 26px;
  }
  .tile-10,
  .tile-11 {
    font-size: 21px;
  }
}
</style>
