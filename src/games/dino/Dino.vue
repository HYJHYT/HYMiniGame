<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { readRecord, saveRecord } from "../../shared/storage";
import {
  advance,
  createGame,
  DINO_DUCK_HEIGHT,
  DINO_DUCK_WIDTH,
  DINO_HEIGHT,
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
      aria-label="小恐龙跑酷场地，跳过仙人掌并蹲下躲开俯冲飞鸟"
    >
      <defs>
        <pattern
          id="dino-ground-marks"
          width="56"
          height="12"
          patternUnits="userSpaceOnUse"
          :patternTransform="`translate(${ -((game.elapsed * (310 + Math.min(125, game.score * 0.36))) % 56) } 0)`"
        >
          <path
            d="M2 3h13m15 6h8m12-5h6"
            stroke="#b9b9a5"
            stroke-linecap="round"
            stroke-width="2"
          />
        </pattern>
      </defs>
      <rect :width="WIDTH" :height="HEIGHT" fill="#fbfaf2" />
      <g
        :transform="`translate(${ WIDTH - ((game.elapsed * 18) % (WIDTH + 100)) }, 0)`"
        fill="#e5e8d8"
      >
        <path d="M0 58c0-6 5-10 11-10 3-10 18-12 24-3 10-2 17 4 17 13z" />
      </g>
      <g
        :transform="`translate(${ WIDTH * 0.44 - ((game.elapsed * 11) % (WIDTH + 100)) }, 0)`"
        fill="#ececdd"
      >
        <path d="M0 91c0-5 4-8 9-8 3-8 16-9 21-2 8-2 14 3 14 10z" />
      </g>
      <circle cx="604" cy="44" r="18" fill="#f0dda0" />
      <path d="M0 192H720" stroke="#849477" stroke-width="2" />
      <rect
        y="194"
        :width="WIDTH"
        height="12"
        fill="url(#dino-ground-marks)"
      />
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
        <g v-else class="dino-bird">
          <path
            d="M0 58q7-12 13-14m-9 23q9-13 16-15"
            fill="none"
            stroke="#b6bca5"
            stroke-linecap="round"
            stroke-width="2"
          />
          <path
            v-if="Math.floor(game.elapsed * 9) % 2 === 0"
            d="M23 39Q9 29 7 3q17 8 25 29z"
            fill="#9da88c"
          />
          <path
            v-else
            d="M23 39Q9 48 9 69q17-9 23-27z"
            fill="#9da88c"
          />
          <path
            d="M7 39q9-13 22-5l13-7-7 15q-10 10-23 2l-8 7 3-10z"
            fill="#6e7868"
          />
          <path d="m39 30 7 2-7 3z" fill="#c5a96b" />
          <circle cx="34" cy="32" r="1.5" fill="#fffdf1" />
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
        <path d="M2 9h7V4h15v4h7v9h-4v5H8v-3H4v-6H2z" />
        <path d="M4 14h-6v-4h10v8H4z" />
        <circle cx="26" cy="10" r="1.5" fill="#fbfaf2" />
        <path
          v-if="game.dinoY < GROUND_Y - DINO_HEIGHT - 1"
          d="M8 21h6v8h-4v4H2v-4h6zm15 0h6v8h-4v4h-7v-4h5z"
        />
        <path
          v-else-if="game.status !== 'playing'"
          d="M8 21h6v15H4v-4h6zm15 0h6v15h-8v-4h2z"
        />
        <path
          v-else-if="Math.floor(game.elapsed * (8 + game.speed / 120)) % 2 === 0"
          d="M8 21h6v12H5v-4h3zm15 0h6v8h-4v-3h-2z"
        />
        <path v-else d="M8 21h6v8h-4v3H3v-4h5zm15 0h6v12h2v4h-8v-4h2z" />
      </g>
    </svg>
    <div v-if="game.status !== 'playing'" class="dino-overlay">
      <strong>{{ game.status === "ready" ? "准备好了吗？" : "撞到障碍了" }}</strong>
      <span>跳过仙人掌；遇到低空俯冲的飞鸟，落地蹲下通过。</span>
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
    空格或 ↑ 跳过仙人掌 · 遇到飞鸟时落地按住 ↓ 蹲下<br />
    地面与云朵会随速度滚动，手机可点按钮操作<br />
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
