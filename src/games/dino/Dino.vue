<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { readRecord, saveRecord } from "../../shared/storage";
import {
  advance,
  createGame,
  DINO_DUCK_HEIGHT,
  DINO_DUCK_WIDTH,
  DINO_X,
  GROUND_Y,
  HEIGHT,
  jump,
  setDucking,
  startGame,
  WIDTH,
} from "./engine";

const game = ref(createGame());
const best = ref(readRecord("dino"));
let frameId = 0;
let lastFrame = 0;

// 清空当前局面并保留已保存的最高纪录。
function reset(): void {
  game.value = createGame();
  lastFrame = performance.now();
}

// 从准备或结束状态开始新局，正常游戏时执行跳跃。
function startOrJump(): void {
  if (game.value.status === "over") game.value = createGame();
  if (game.value.status === "ready") game.value = startGame(game.value);
  game.value = jump(game.value);
  lastFrame = performance.now();
}

// 按住下方向键或触屏按钮时让恐龙蹲下。
function holdDuck(event?: PointerEvent): void {
  event?.preventDefault();
  game.value = setDucking(game.value, true);
}

// 松开下方向键或触屏按钮时恢复奔跑姿势。
function releaseDuck(): void {
  game.value = setDucking(game.value, false);
}

// 处理空格、上下方向键与表单输入区域的冲突。
function keydown(event: KeyboardEvent): void {
  if ((event.target as HTMLElement)?.closest("input,textarea,select")) return;
  if (["Space", "ArrowUp", "ArrowDown"].includes(event.code))
    event.preventDefault();
  if ((event.code === "Space" || event.code === "ArrowUp") && !event.repeat)
    startOrJump();
  if (event.code === "ArrowDown") holdDuck();
}

// 松开下方向键时取消蹲下状态。
function keyup(event: KeyboardEvent): void {
  if (event.code === "ArrowDown") releaseDuck();
}

// 窗口失焦或切到后台时清除按住状态并重置帧时间。
function clearInput(): void {
  releaseDuck();
  lastFrame = performance.now();
}

// 按动画帧更新时间与最高纪录。
function frame(now: number): void {
  const seconds = Math.min(Math.max((now - lastFrame) / 1000, 0), 0.05);
  lastFrame = now;
  game.value = advance(game.value, seconds);
  if (game.value.score > best.value) {
    best.value = game.value.score;
    saveRecord("dino", best.value);
  }
  frameId = requestAnimationFrame(frame);
}

// 挂载时启动动画帧并注册键盘监听。
onMounted(() => {
  lastFrame = performance.now();
  frameId = requestAnimationFrame(frame);
  window.addEventListener("keydown", keydown);
  window.addEventListener("keyup", keyup);
  window.addEventListener("blur", clearInput);
  document.addEventListener("visibilitychange", clearInput);
});

// 离开游戏时取消动画帧与全局监听。
onUnmounted(() => {
  cancelAnimationFrame(frameId);
  window.removeEventListener("keydown", keydown);
  window.removeEventListener("keyup", keyup);
  window.removeEventListener("blur", clearInput);
  document.removeEventListener("visibilitychange", clearInput);
});
</script>

<template>
  <div class="game-status">
    <strong>得分 {{ game.score }}</strong>
    <span class="muted">最高 {{ best }}</span>
    <el-button @click="reset">重新开始</el-button>
  </div>
  <div class="dino-stage">
    <svg
      class="dino-board"
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      role="img"
      aria-label="小恐龙跑酷场地，跳过仙人掌并躲开飞鸟"
    >
      <rect :width="WIDTH" :height="HEIGHT" fill="#fbfaf2" />
      <circle cx="604" cy="44" r="18" fill="#f0dda0" />
      <path d="M0 192H720" stroke="#849477" stroke-width="2" />
      <path d="M18 204h16m38 0h12m48 0h21m39 0h13m47 0h18m41 0h12m52 0h20m42 0h12m48 0h18m42 0h12m49 0h18m43 0h14m40 0h19m38 0h14" stroke="#b9b9a5" stroke-width="2" />
      <g
        v-for="(obstacle, index) in game.obstacles"
        :key="`${obstacle.kind}-${index}`"
        :transform="`translate(${obstacle.x}, ${obstacle.y})`"
      >
        <template v-if="obstacle.kind === 'cactus'">
          <rect
            :width="obstacle.width"
            :height="obstacle.height"
            rx="3"
            fill="#547b57"
          />
          <path
            v-if="obstacle.width > 25"
            d="M7 22v-8q0-5 5-5t5 5v5m10 6v-7q0-5 5-5"
            fill="none"
            stroke="#547b57"
            stroke-linecap="round"
            stroke-width="6"
          />
          <path
            v-if="obstacle.width > 25"
            d="M7 22v-8q0-5 5-5t5 5v5m10 6v-7q0-5 5-5"
            fill="none"
            stroke="#fbfaf2"
            stroke-linecap="round"
            stroke-width="1.5"
          />
        </template>
        <g v-else>
          <path
            d="M2 10q8-11 17-2l11-4-5 8q-8 9-18 2l-6 2 4-6z"
            fill="#6e7868"
          />
          <path d="M12 11q8-8 13-7-2 9-11 12z" fill="#a4ad8f" />
          <circle cx="22" cy="9" r="1.4" fill="#fffdf1" />
        </g>
      </g>
      <g
        v-if="game.ducking"
        :transform="`translate(${DINO_X - 2}, ${GROUND_Y - DINO_DUCK_HEIGHT})`"
        fill="#456b50"
      >
        <path d="M2 13h8V7h7V3h14v5h8v13H8v-4H2z" />
        <path d="M8 19v3h7v-3m13 0v3h7v-3" />
        <circle cx="28" cy="7" r="1.5" fill="#fbfaf2" />
      </g>
      <g
        v-else
        :transform="`translate(${DINO_X}, ${game.dinoY})`"
        fill="#456b50"
      >
        <path d="M2 9h7V4h15v4h7v9h-4v5h5v16h-8v-9h-5v9h-8v-9H7v9H0V19h4v-6H2z" />
        <path d="M0 17h-5v-4h8v7H0z" />
        <circle cx="20" cy="9" r="1.5" fill="#fbfaf2" />
      </g>
    </svg>
    <div v-if="game.status !== 'playing'" class="dino-overlay">
      <strong>{{ game.status === "ready" ? "准备好了吗？" : "撞到障碍了" }}</strong>
      <span>跳过仙人掌，躲开飞鸟，看看能跑多远。</span>
      <el-button type="primary" @click="startOrJump">
        {{ game.status === "ready" ? "开始游戏" : "再来一局" }}
      </el-button>
    </div>
  </div>
  <div class="game-actions dino-controls">
    <el-button type="primary" @click="startOrJump">跳跃 / 开始</el-button>
    <el-button
      @pointerdown="holdDuck"
      @pointerup="releaseDuck"
      @pointerleave="releaseDuck"
      @pointercancel="releaseDuck"
      >按住蹲下</el-button
    >
  </div>
  <p class="game-note">
    空格或 ↑ 跳跃 · 按住 ↓ 蹲下 · 手机可点按钮操作<br />
    障碍会越来越快，最高分保存在当前浏览器
  </p>
</template>

<style scoped>
.dino-stage {
  position: relative;
  overflow: hidden;
  max-width: 720px;
  margin: auto;
  border: 2px solid #d6ddca;
  border-radius: 12px;
  background: #fbfaf2;
  box-shadow: inset 0 -18px 0 #f1f0e5;
}
.dino-board {
  display: block;
  width: 100%;
  user-select: none;
}
.dino-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: #fbfaf2dd;
  text-align: center;
}
.dino-overlay strong {
  color: #456b50;
  font-size: 23px;
}
.dino-overlay span {
  color: #788271;
  font-size: 13px;
}
.dino-controls {
  gap: 10px;
}
.dino-controls .el-button:last-child {
  touch-action: none;
}
</style>
