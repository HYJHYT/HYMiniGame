<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { readRecord, saveRecord } from "../../shared/storage";
import {
  advance,
  BIRD_RADIUS,
  BIRD_X,
  createGame,
  flap as flapBird,
  FLOOR,
  GATE_GAP,
  GATE_WIDTH,
  HEIGHT,
  WIDTH,
} from "./engine";

const game = ref(createGame());
const best = ref(readRecord("skyhop"));
let frameId = 0;
let lastFrame = 0;

// 把本局状态恢复为等待起飞，并重新记录动画时间。
function reset(): void {
  game.value = createGame();
  lastFrame = performance.now();
}

// 响应点击或空格输入；结束后再次输入会开启新局。
function flap(): void {
  if (game.value.status === "over") game.value = createGame();
  game.value = flapBird(game.value);
  lastFrame = performance.now();
}

// 阻止输入框和按钮内的空格按键误触游戏。
function keydown(event: KeyboardEvent): void {
  if ((event.target as HTMLElement)?.closest("input,textarea,select,button")) return;
  if (["Space", "ArrowUp"].includes(event.code)) event.preventDefault();
  if (["Space", "ArrowUp"].includes(event.code) && !event.repeat) flap();
}

// 切到后台时更新帧时间，避免回到页面后小鸟瞬间穿过障碍。
function resetFrameTime(): void {
  lastFrame = performance.now();
}

// 按动画帧更新物理状态，并保存新的最高分。
function frame(now: number): void {
  const seconds = Math.min(Math.max((now - lastFrame) / 1000, 0), 0.05);
  lastFrame = now;
  game.value = advance(game.value, seconds);
  if (game.value.score > best.value) {
    best.value = game.value.score;
    saveRecord("skyhop", best.value);
  }
  frameId = requestAnimationFrame(frame);
}

// 挂载时启动动画与键盘监听。
onMounted(() => {
  lastFrame = performance.now();
  frameId = requestAnimationFrame(frame);
  window.addEventListener("keydown", keydown);
  window.addEventListener("blur", resetFrameTime);
  document.addEventListener("visibilitychange", resetFrameTime);
});

// 卸载时回收动画帧和全局事件监听。
onUnmounted(() => {
  cancelAnimationFrame(frameId);
  window.removeEventListener("keydown", keydown);
  window.removeEventListener("blur", resetFrameTime);
  document.removeEventListener("visibilitychange", resetFrameTime);
});
</script>

<template>
  <div class="game-status">
    <strong>得分 {{ game.score }}</strong>
    <span class="muted">最高 {{ best }}</span>
    <el-button @click="reset">重新开始</el-button>
  </div>
  <div
    class="skyhop-stage"
    role="button"
    tabindex="0"
    aria-label="小鸟飞飞场地，点击或按空格拍翅膀"
    @pointerdown.prevent="flap"
  >
    <svg
      class="skyhop-board"
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      role="img"
      aria-label="小鸟飞飞游戏场地，点击让小鸟向上飞并穿过水管"
    >
      <defs>
        <linearGradient id="skyhop-sky" x2="0" y2="1">
          <stop stop-color="#dff1ec" />
          <stop offset="1" stop-color="#f6f4df" />
        </linearGradient>
      </defs>
      <rect :width="WIDTH" :height="HEIGHT" fill="url(#skyhop-sky)" />
      <circle cx="286" cy="83" r="27" fill="#f4d991" />
      <path d="M0 391q50-46 101 0t101 0 101 0 101 0v83H0z" fill="#a9c7a2" />
      <g v-for="(gate, index) in game.gates" :key="index">
        <rect
          :x="gate.x"
          y="0"
          :width="GATE_WIDTH"
          :height="gate.gapCenter - GATE_GAP / 2"
          rx="5"
          fill="#729c72"
        />
        <rect
          :x="gate.x - 5"
          :y="gate.gapCenter - GATE_GAP / 2 - 10"
          :width="GATE_WIDTH + 10"
          height="12"
          rx="4"
          fill="#5b835f"
        />
        <rect
          :x="gate.x"
          :y="gate.gapCenter + GATE_GAP / 2"
          :width="GATE_WIDTH"
          :height="FLOOR - gate.gapCenter - GATE_GAP / 2"
          rx="5"
          fill="#729c72"
        />
        <rect
          :x="gate.x - 5"
          :y="gate.gapCenter + GATE_GAP / 2 - 2"
          :width="GATE_WIDTH + 10"
          height="12"
          rx="4"
          fill="#5b835f"
        />
      </g>
      <path d="M0 474h360v46H0z" fill="#dfc985" />
      <path d="M0 474h360v8H0z" fill="#91b682" />
      <g :transform="`translate(${BIRD_X} ${game.birdY})`">
        <circle :r="BIRD_RADIUS" fill="#e7a95e" stroke="#fff8de" stroke-width="2" />
        <ellipse cx="-3" cy="4" rx="7" ry="5" fill="#f7d8a4" />
        <circle cx="5" cy="-4" r="2.3" fill="#3d5149" />
        <path d="m13 0 9 3-9 4z" fill="#d88550" />
        <path d="M-12 2q-8-8-10 2 5 5 11 3z" fill="#cb8552" />
      </g>
      <text x="180" y="79" text-anchor="middle" class="skyhop-score">{{ game.score }}</text>
      <text v-if="game.status === 'ready'" x="180" y="285" text-anchor="middle" class="skyhop-message">点一下，起飞！</text>
      <text v-else-if="game.status === 'over'" x="180" y="285" text-anchor="middle" class="skyhop-message">撞到了 · 再试一次</text>
    </svg>
  </div>
  <p class="game-note">点击屏幕、轻触或按空格 / ↑ 拍翅膀 · 穿过水管得分</p>
</template>

<style scoped>
.skyhop-stage {
  max-width: 360px;
  margin: 0 auto;
  overflow: hidden;
  border: 4px solid #b9cdb3;
  border-radius: 18px;
  background: #e5f0e7;
  cursor: pointer;
  touch-action: manipulation;
}
.skyhop-board {
  display: block;
  width: 100%;
  user-select: none;
}
.skyhop-score {
  fill: #fffdf0;
  stroke: #72876f;
  stroke-width: 3px;
  paint-order: stroke;
  font-size: 42px;
  font-weight: 800;
}
.skyhop-message {
  fill: #496c54;
  font-size: 19px;
  font-weight: 700;
}
</style>
