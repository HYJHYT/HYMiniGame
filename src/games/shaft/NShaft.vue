<script setup lang="ts">
import { onMounted, onUnmounted, reactive, ref } from "vue";
import { readRecord, saveRecord } from "../../shared/storage";
import {
  advance,
  beginGame,
  CEILING_Y,
  createGame,
  dropThrough as dropShaft,
  HEIGHT,
  MAX_HEALTH,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  togglePause as toggleShaftPause,
  WIDTH,
  type PlatformType,
} from "./engine";

const game = ref(createGame());
const best = ref(readRecord("shaft"));
const input = reactive({ left: false, right: false });
let frameId = 0;
let lastFrame = 0;

// 开始或继续游戏，并重置动画帧时间。
function startGame(): void {
  game.value = beginGame(game.value);
  lastFrame = performance.now();
}

// 重开一局并清除当前按键状态。
function restart(): void {
  game.value = beginGame(createGame());
  input.left = false;
  input.right = false;
  lastFrame = performance.now();
}

// 根据当前状态暂停或继续游戏。
function togglePause(): void {
  game.value = toggleShaftPause(game.value);
  lastFrame = performance.now();
}

// 从脚下的平台直接落下到下一层。
function dropDown(): void {
  game.value = dropShaft(game.value);
  lastFrame = performance.now();
}

// 处理开始画面、暂停画面与结束画面的主要按钮。
function activateOverlay(): void {
  if (game.value.status === "over") restart();
  else startGame();
}

// 按住左移按钮时开始游戏并持续向左移动。
function holdLeft(event: PointerEvent): void {
  event.preventDefault();
  input.left = true;
  startGame();
}

// 按住右移按钮时开始游戏并持续向右移动。
function holdRight(event: PointerEvent): void {
  event.preventDefault();
  input.right = true;
  startGame();
}

// 松开触屏或鼠标按键后停止横向移动。
function releaseControls(): void {
  input.left = false;
  input.right = false;
}

// 处理方向键、A/D 与 P 暂停快捷键。
function handleKeydown(event: KeyboardEvent): void {
  const target = event.target;
  if (target instanceof HTMLElement && target.closest("input,textarea,select"))
    return;
  if (["ArrowLeft", "ArrowRight", "ArrowDown", "KeyA", "KeyD", "KeyS", "KeyP"].includes(event.code))
    event.preventDefault();
  if (event.code === "KeyP" && !event.repeat) {
    togglePause();
    return;
  }
  if (["ArrowDown", "KeyS"].includes(event.code)) {
    if (!event.repeat) dropDown();
    return;
  }
  if (["ArrowLeft", "KeyA"].includes(event.code)) input.left = true;
  if (["ArrowRight", "KeyD"].includes(event.code)) input.right = true;
  if (input.left || input.right) startGame();
}

// 松开方向键后停止对应方向的移动。
function handleKeyup(event: KeyboardEvent): void {
  if (["ArrowLeft", "KeyA"].includes(event.code)) input.left = false;
  if (["ArrowRight", "KeyD"].includes(event.code)) input.right = false;
}

// 切换窗口或标签页时清除按键并重置帧间隔。
function resetFrameTime(): void {
  releaseControls();
  lastFrame = performance.now();
}

// 按动画帧推进物理状态，并记录最高下楼层数。
function updateFrame(now: number): void {
  const seconds = Math.min(Math.max((now - lastFrame) / 1000, 0), 0.05);
  lastFrame = now;
  const horizontal = input.left === input.right ? 0 : input.left ? -1 : 1;
  game.value = advance(game.value, seconds, horizontal);
  if (game.value.score > best.value) {
    best.value = game.value.score;
    saveRecord("shaft", best.value);
  }
  frameId = requestAnimationFrame(updateFrame);
}

// 挂载组件时启动动画并注册键盘监听。
function startLoop(): void {
  lastFrame = performance.now();
  frameId = requestAnimationFrame(updateFrame);
  window.addEventListener("keydown", handleKeydown);
  window.addEventListener("keyup", handleKeyup);
  window.addEventListener("pointerup", releaseControls);
  window.addEventListener("blur", resetFrameTime);
  document.addEventListener("visibilitychange", resetFrameTime);
}

// 卸载组件时回收动画帧及全部全局监听器。
function stopLoop(): void {
  cancelAnimationFrame(frameId);
  window.removeEventListener("keydown", handleKeydown);
  window.removeEventListener("keyup", handleKeyup);
  window.removeEventListener("pointerup", releaseControls);
  window.removeEventListener("blur", resetFrameTime);
  document.removeEventListener("visibilitychange", resetFrameTime);
}

// 绘制不同平台对应的颜色。
function platformColor(type: PlatformType): string {
  const colors: Record<PlatformType, string> = {
    normal: "#87a977",
    fragile: "#d5ae67",
    spike: "#c9796b",
    spring: "#7d9eb4",
    moving: "#9a88b3",
  };
  return colors[type];
}

// 为平台类型生成清晰的中文提示。
function platformLabel(type: PlatformType): string {
  const labels: Record<PlatformType, string> = {
    normal: "安全平台",
    fragile: "易碎平台",
    spike: "尖刺平台",
    spring: "弹跳平台",
    moving: "移动平台",
  };
  return labels[type];
}

onMounted(startLoop);
onUnmounted(stopLoop);
</script>

<template>
  <div class="shaft-game">
    <div class="game-status shaft-status">
      <strong>下楼 {{ game.score }} 层</strong>
      <span class="shaft-lives" aria-label="剩余生命">
        <span v-for="life in MAX_HEALTH" :key="life" :class="{ lost: life > game.health }">♥</span>
      </span>
      <span class="muted">最高 {{ best }} 层</span>
    </div>

    <div class="shaft-stage">
      <svg
        class="shaft-board"
        :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
        role="img"
        aria-label="小朋友下楼梯游戏场地，躲开尖刺并落到平台上"
      >
        <defs>
          <linearGradient id="shaft-wall" x2="0" y2="1">
            <stop stop-color="#eef1df" />
            <stop offset="1" stop-color="#e5ebd8" />
          </linearGradient>
          <linearGradient id="shaft-center" x2="0" y2="1">
            <stop stop-color="#f9f7e9" />
            <stop offset="1" stop-color="#eff3e4" />
          </linearGradient>
        </defs>
        <rect :width="WIDTH" :height="HEIGHT" fill="url(#shaft-wall)" />
        <path d="M28 0h304v520H28z" fill="url(#shaft-center)" />
        <path d="M28 0v520M332 0v520" stroke="#cbd5bd" stroke-width="3" />
        <path d="M11 24h17m-17 64h17m-17 64h17m-17 64h17m-17 64h17m-17 64h17m-17 64h17m-17 64h17" stroke="#c1cdb4" stroke-width="3" stroke-linecap="round" />
        <path d="M332 24h17m-17 64h17m-17 64h17m-17 64h17m-17 64h17m-17 64h17m-17 64h17m-17 64h17" stroke="#c1cdb4" stroke-width="3" stroke-linecap="round" />
        <g :transform="`translate(0 ${-game.cameraY})`">
          <g v-for="platform in game.platforms" :key="platform.id">
            <title>{{ platformLabel(platform.type) }}</title>
            <rect :x="platform.x" :y="platform.y" :width="platform.width" height="9" rx="4" :fill="platformColor(platform.type)" />
            <rect :x="platform.x + 4" :y="platform.y + 8" :width="platform.width - 8" height="4" rx="2" fill="#536c4f" opacity="0.3" />
            <path
              v-if="platform.type === 'spike'"
              :d="`M${platform.x + 12} ${platform.y}l8-13 8 13m8 0 8-13 8 13m8 0 8-13 8 13`"
              fill="#f8e5cf"
              stroke="#a9544c"
              stroke-width="2"
              stroke-linejoin="round"
            />
            <path
              v-else-if="platform.type === 'spring'"
              :d="`M${platform.x + platform.width / 2 - 14} ${platform.y}q7-16 14 0t14 0`"
              fill="none"
              stroke="#f3f0df"
              stroke-width="4"
              stroke-linecap="round"
            />
            <path
              v-else-if="platform.type === 'fragile'"
              :d="`M${platform.x + platform.width / 2} ${platform.y + 2}l-6 7 7 4-5 7`"
              fill="none"
              stroke="#8e6a3e"
              stroke-width="2"
            />
          </g>
          <!-- 角色与平台共用外层镜头变换，此处只使用世界坐标，避免重复扣除镜头偏移。 -->
          <g :transform="`translate(${game.playerX} ${game.playerY})`">
            <ellipse cx="0" :cy="PLAYER_HEIGHT - 2" rx="12" ry="3" fill="#344d3b" opacity="0.16" />
            <circle cx="0" cy="7" r="7" fill="#f0c69a" stroke="#fff9e9" stroke-width="2" />
            <path d="M-7 6q1-10 8-8 6 1 6 8-5-5-14 0" fill="#725845" />
            <path d="M-7 15q7-4 14 0l3 11h-20z" fill="#769c78" stroke="#f7f5e7" stroke-width="2" />
            <path d="M-5 25l-2 4m12-4 2 4" stroke="#70584a" stroke-width="3" stroke-linecap="round" />
            <circle cx="2" cy="7" r="1.2" fill="#55483c" />
          </g>
        </g>
        <rect x="0" :y="CEILING_Y" :width="WIDTH" height="12" fill="#a95d55" />
        <path
          v-for="tooth in 12"
          :key="tooth"
          :d="`M${(tooth - 1) * 30} ${CEILING_Y + 11}l15 22 15-22`"
          fill="#c77b6c"
          stroke="#9c5b52"
          stroke-width="1"
        />
        <text x="180" y="42" text-anchor="middle" class="shaft-score">{{ game.score }} 层</text>
      </svg>
      <div v-if="game.status !== 'playing'" class="shaft-overlay">
        <strong>{{ game.status === "ready" ? "准备好向下了吗？" : game.status === "paused" ? "歇一会儿" : "这次到这里" }}</strong>
        <p>
          {{ game.status === "ready" ? "平台会不断上升并逐渐加速。按住左右方向寻找落点，或按 ↓ 穿过当前平台；避开顶部锯齿，别掉出底部。" : game.status === "paused" ? "平台已暂停上升。" : `你成功下了 ${game.score} 层，再试一次吧。` }}
        </p>
        <button class="shaft-primary" type="button" @click="activateOverlay">
          {{ game.status === "ready" ? "开始下楼" : game.status === "paused" ? "继续游戏" : "再来一局" }}
        </button>
      </div>
    </div>

    <div class="shaft-controls">
      <button class="shaft-control" type="button" aria-label="向左移动" @pointerdown="holdLeft" @pointerup="releaseControls" @pointercancel="releaseControls">←</button>
      <button class="shaft-control" type="button" aria-label="向右移动" @pointerdown="holdRight" @pointerup="releaseControls" @pointercancel="releaseControls">→</button>
      <button class="shaft-control" type="button" aria-label="向下落层" title="向下落层" @click="dropDown">↓</button>
      <button class="shaft-action" type="button" @click="togglePause">
        {{ game.status === "playing" ? "暂停" : game.status === "paused" ? "继续" : "暂停 / 继续" }}
      </button>
      <button class="shaft-action" type="button" @click="restart">重新开始</button>
    </div>
    <p class="game-note">按住 ←/→ 或 A/D 移动 · ↓ / S 或按钮穿过当前平台 · 普通平台恢复生命，尖刺平台会伤害你 · P 暂停</p>
  </div>
</template>

<style scoped>
.shaft-game {
  width: min(100%, 390px);
  margin: 0 auto;
}
.shaft-status {
  align-items: center;
  gap: 12px;
}
.shaft-lives {
  display: flex;
  gap: 3px;
  color: #c87163;
  font-size: 17px;
}
.shaft-lives .lost {
  color: #d8ddd1;
}
.shaft-stage {
  position: relative;
  width: min(100%, 360px);
  aspect-ratio: 9 / 13;
  margin: 0 auto;
  overflow: hidden;
  border: 1px solid #d2dcc7;
  border-radius: 16px;
  background: #eef1df;
  box-shadow: 0 4px 14px #394e2c12;
}
.shaft-board {
  display: block;
  width: 100%;
  height: 100%;
  user-select: none;
}
.shaft-score {
  fill: #49604a;
  font-size: 18px;
  font-weight: 800;
  paint-order: stroke;
  stroke: #f9f7e9;
  stroke-width: 4px;
}
.shaft-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 26px;
  background: #f5f6e9d9;
  text-align: center;
}
.shaft-overlay strong {
  color: #3f5944;
  font-size: 21px;
}
.shaft-overlay p {
  max-width: 250px;
  margin: 0;
  color: #71816c;
  font-size: 12px;
  line-height: 1.8;
}
.shaft-primary,
.shaft-action,
.shaft-control {
  border: 1px solid #d7dfce;
  border-radius: 999px;
  background: #fffef7;
  color: #50634d;
  font: inherit;
  cursor: pointer;
}
.shaft-primary {
  padding: 10px 20px;
  border-color: #749675;
  background: #749675;
  color: white;
}
.shaft-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 12px;
}
.shaft-control {
  width: 44px;
  height: 38px;
  font-size: 20px;
  touch-action: none;
  user-select: none;
}
.shaft-action {
  min-height: 38px;
  padding: 0 12px;
  font-size: 12px;
}
.shaft-primary:hover,
.shaft-action:hover,
.shaft-control:hover {
  filter: brightness(0.97);
}
.shaft-game .game-note {
  max-width: 360px;
  margin: 12px auto 0;
  font-size: 12px;
  line-height: 1.7;
}
@media (max-width: 460px) {
  .shaft-status {
    gap: 8px;
    font-size: 12px;
  }
  .shaft-lives {
    font-size: 15px;
  }
  .shaft-controls {
    gap: 6px;
  }
  .shaft-action {
    padding: 0 9px;
    font-size: 11px;
  }
}
</style>
