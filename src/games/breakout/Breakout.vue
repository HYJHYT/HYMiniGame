<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import {
  createGame,
  movePaddle,
  launch,
  advance,
  WIDTH,
  HEIGHT,
  PADDLE_WIDTH,
  PADDLE_Y,
  RADIUS,
} from "./engine";
import { readRecord, saveRecord } from "../../shared/storage";
const game = ref(createGame()),
  paused = ref(false),
  best = ref(readRecord("breakout"));
const colors = [
  "#b584a1",
  "#ad94bb",
  "#7fa4bd",
  "#7fae99",
  "#adbf80",
  "#d8b878",
];
const held = new Set<string>();
let frameId = 0,
  last = 0;
// 统一移动入口，暂停及终局不改变挡板。
function move(x: number): void {
  if (!paused.value) game.value = movePaddle(game.value, x);
}
// 将响应式 SVG 的屏幕坐标映射为固定物理坐标。
function pointer(event: PointerEvent): void {
  if (!event.isPrimary) return;
  const rect = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
  move(((event.clientX - rect.left) / rect.width) * WIDTH);
}
// 触屏按下后捕获拖动，防止手指移出区域后丢失控制。
function down(event: PointerEvent): void {
  if (!event.isPrimary || event.button !== 0) return;
  (event.currentTarget as SVGSVGElement).setPointerCapture(event.pointerId);
  pointer(event);
}
// 主动发球；暂停状态先恢复且重置帧时间。
function start(): void {
  paused.value = false;
  last = performance.now();
  game.value = launch(game.value);
}
// 暂停清空按键，恢复时不累计暂停时长。
function toggle(): void {
  if (game.value.status !== "playing") return;
  paused.value = !paused.value;
  held.clear();
  last = performance.now();
}
// 重置本局，同时保留本地纪录。
function reset(): void {
  game.value = createGame();
  paused.value = false;
  held.clear();
  last = performance.now();
}
// 方向键持续移动，空格发球，P 暂停。
function keydown(event: KeyboardEvent): void {
  if ((event.target as HTMLElement)?.closest("input,textarea,select")) return;
  if (["ArrowLeft", "ArrowRight", "Space", "KeyP"].includes(event.code))
    event.preventDefault();
  if (event.code === "ArrowLeft" || event.code === "ArrowRight")
    held.add(event.code);
  else if (event.code === "Space" && !event.repeat) {
    if (paused.value) start();
    else if (game.value.status === "ready") start();
  } else if (event.code === "KeyP" && !event.repeat) toggle();
}
// 松开键盘时停止对应方向的移动。
function keyup(event: KeyboardEvent): void {
  held.delete(event.code);
}
// 后台或失焦时自动暂停，避免卡住按键与无人接球。
function hide(): void {
  held.clear();
  if (game.value.status === "playing") paused.value = true;
}
// 按实际帧耗时更新，物理引擎负责细分碰撞步长。
function frame(now: number): void {
  const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05);
  last = now;
  if (!paused.value) {
    const direction =
      Number(held.has("ArrowRight")) - Number(held.has("ArrowLeft"));
    if (direction) move(game.value.paddle + direction * 420 * dt);
    game.value = advance(game.value, dt);
    if (game.value.score > best.value) {
      best.value = game.value.score;
      saveRecord("breakout", best.value);
    }
  }
  frameId = requestAnimationFrame(frame);
}
// 挂载时启动动画及键盘监听。
onMounted(() => {
  last = performance.now();
  frameId = requestAnimationFrame(frame);
  window.addEventListener("keydown", keydown);
  window.addEventListener("keyup", keyup);
  window.addEventListener("blur", hide);
  document.addEventListener("visibilitychange", hide);
});
// 离开游戏时取消动画及全局监听。
onUnmounted(() => {
  cancelAnimationFrame(frameId);
  window.removeEventListener("keydown", keydown);
  window.removeEventListener("keyup", keyup);
  window.removeEventListener("blur", hide);
  document.removeEventListener("visibilitychange", hide);
});
</script>
<template>
  <div class="game-status">
    <strong
      >得分 {{ game.score }}
      <span class="muted">/ 最高 {{ best }}</span></strong
    ><el-button @click="reset">重新开始</el-button>
  </div>
  <div class="breakout-info">
    <span>生命 {{ "♥".repeat(game.lives) || "—" }}</span
    ><span>剩余砖块 {{ game.bricks.filter((b) => b.alive).length }}</span>
  </div>
  <div class="breakout-stage">
    <svg
      class="breakout-board"
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      role="img"
      aria-label="弹球场地，可左右拖动控制挡板"
      @pointerdown="down"
      @pointermove="pointer"
    >
      <defs>
        <pattern
          id="breakout-grid"
          width="24"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke="#dce5d2"
            stroke-width="0.6"
          />
        </pattern>
      </defs>
      <rect :width="WIDTH" :height="HEIGHT" fill="url(#breakout-grid)" />
      <template v-for="(brick, i) in game.bricks" :key="i">
        <rect
          v-if="brick.alive"
          :x="brick.x"
          :y="brick.y"
          :width="brick.width"
          :height="brick.height"
          :fill="colors[brick.row]"
          rx="4"
        />
      </template>
      <rect
        :x="game.paddle - PADDLE_WIDTH / 2"
        :y="PADDLE_Y"
        :width="PADDLE_WIDTH"
        height="12"
        rx="6"
        fill="#547f51"
      />
      <circle
        :cx="game.x"
        :cy="game.y"
        :r="RADIUS"
        fill="#b17a43"
        stroke="#fff8de"
        stroke-width="2"
      />
    </svg>
    <div
      v-if="paused || game.status === 'won' || game.status === 'lost'"
      class="breakout-overlay"
      aria-live="polite"
    >
      <strong>{{
        game.status === "won"
          ? "砖块全部清空！"
          : game.status === "lost"
            ? "生命用完了"
            : "已暂停"
      }}</strong
      ><el-button type="primary" @click="paused ? start() : reset()">{{
        paused ? "继续游戏" : "再来一局"
      }}</el-button>
    </div>
  </div>
  <div class="game-actions">
    <el-button v-if="game.status === 'ready'" type="primary" @click="start"
      >发球</el-button
    ><el-button v-else :disabled="game.status !== 'playing'" @click="toggle">{{
      paused ? "继续" : "暂停"
    }}</el-button>
  </div>
  <p class="game-note">
    左右方向键、鼠标或触屏拖动控制挡板<br />空格发球 · P 暂停 ·
    挡板边缘可改变反弹方向 · 清空砖块获胜
  </p>
</template>
<style scoped>
.breakout-info {
  display: flex;
  justify-content: space-between;
  color: #7c896c;
  font-size: 13px;
  margin-bottom: 16px;
}
.breakout-stage {
  position: relative;
  max-width: 480px;
  margin: auto;
  border: 4px solid #cbd7bb;
  border-radius: 12px;
  overflow: hidden;
  background: #f0f4e7;
}
.breakout-board {
  display: block;
  width: 100%;
  touch-action: none;
  user-select: none;
}
.breakout-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 22px;
  background: #f0f4e7de;
}
.breakout-overlay strong {
  font-size: 23px;
}
</style>
