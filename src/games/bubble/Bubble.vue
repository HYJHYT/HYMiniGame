<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import GameModeSelector, { type GameMode } from "../../shared/GameModeSelector.vue";
import LevelPicker from "../../shared/LevelPicker.vue";
import { readUnlockedLevel, unlockNextLevel } from "../../shared/levelProgress";
import { readRecord, saveRecord } from "../../shared/storage";
import {
  addBubbleEndlessRow,
  BUBBLE_COLORS,
  BUBBLE_HEIGHT,
  BUBBLE_RADIUS,
  BUBBLE_START_X,
  BUBBLE_START_Y,
  BUBBLE_WIDTH,
  bubblePosition,
  createBubbleEndlessBoard,
  createBubbleLevelBoard,
  hasBubbles,
  shootBubble,
  traceBubbleAim,
  type BubbleBoard,
  type BubbleColor,
} from "./engine";
import { BUBBLE_LEVELS } from "./levels";

const playMode = ref<GameMode>("free");
const currentLevel = ref(1);
const unlockedLevel = ref(readUnlockedLevel("bubble", BUBBLE_LEVELS.length));
const board = ref< BubbleBoard >(createBubbleEndlessBoard());
const score = ref(0);
const popped = ref(0);
const shotsUsed = ref(0);
const status = ref<"playing" | "won" | "lost">("playing");
const aimAngle = ref(0);
const best = ref(readRecord("bubble"));
const message = ref("拖动瞄准，松开发射；也可以点击发射按钮。");
const currentBubble = ref<BubbleColor>("coral");
const nextBubble = ref<BubbleColor>("blue");
// 根据当前棋盘和方向刷新瞄准轨迹供 SVG 展示。
const trajectory = computed(() => traceBubbleAim(board.value, aimAngle.value));
let activePointer: number | null = null;

// 从棋盘现存颜色中随机选择下一颗泡泡，提升可操作性。
function pickColor(source: BubbleBoard): BubbleColor {
  const available: BubbleColor[] = [];
  for (const color of BUBBLE_COLORS) {
    let found = false;
    for (const row of source)
      for (const cell of row)
        if (cell === color) found = true;
    if (found) available.push(color);
  }
  const choices = available.length ? available : [...BUBBLE_COLORS];
  return choices[Math.floor(Math.random() * choices.length)]!;
}

// 返回当前关卡的目标与发射次数限制。
function levelRule(): { target: number; shots: number } {
  return BUBBLE_LEVELS[currentLevel.value - 1]!;
}

// 初始化无尽模式的新棋盘并清除本局计分。
function startEndless(): void {
  board.value = createBubbleEndlessBoard();
  score.value = 0;
  popped.value = 0;
  shotsUsed.value = 0;
  status.value = "playing";
  aimAngle.value = 0;
  best.value = readRecord("bubble");
  currentBubble.value = pickColor(board.value);
  nextBubble.value = pickColor(board.value);
  message.value = "每发射 5 次，泡泡墙就会向下压一行。";
}

// 加载指定关卡图案与发射限制。
function startLevel(level: number): void {
  if (level < 1 || level > unlockedLevel.value || level > BUBBLE_LEVELS.length)
    return;
  currentLevel.value = level;
  playMode.value = "levels";
  board.value = createBubbleLevelBoard(BUBBLE_LEVELS[level - 1]!.pattern);
  score.value = 0;
  popped.value = 0;
  shotsUsed.value = 0;
  status.value = "playing";
  aimAngle.value = 0;
  currentBubble.value = pickColor(board.value);
  nextBubble.value = pickColor(board.value);
  message.value = "在有限发射次数内完成目标。";
}

// 切换无尽或关卡模式，并载入对应开局。
function changeMode(nextMode: GameMode): void {
  playMode.value = nextMode;
  if (nextMode === "levels") startLevel(unlockedLevel.value);
  else startEndless();
}

// 重新开始当前模式中的本局。
function restart(): void {
  if (playMode.value === "levels") startLevel(currentLevel.value);
  else startEndless();
}

// 根据剩余发射次数记录本关星级并解锁下一关。
function completeLevel(): void {
  status.value = "won";
  const remaining = levelRule().shots - shotsUsed.value;
  const stars = remaining >= Math.ceil(levelRule().shots * 0.55)
    ? 3
    : remaining >= Math.ceil(levelRule().shots * 0.25)
      ? 2
      : 1;
  const key = `bubble-stars-${currentLevel.value}`;
  if (stars > readRecord(key)) saveRecord(key, stars);
  unlockedLevel.value = unlockNextLevel(
    "bubble",
    currentLevel.value,
    BUBBLE_LEVELS.length,
  );
  message.value = `关卡完成，获得 ${stars} 颗星！`;
}

// 按本局目标清除泡泡、累计分数并推进模式状态。
function fire(): void {
  if (status.value !== "playing") return;
  const shot = shootBubble(board.value, currentBubble.value, aimAngle.value);
  if (!shot.placed) {
    status.value = "lost";
    message.value = "没有可放置的位置，重新排列角度再试。";
    return;
  }
  board.value = shot.board;
  shotsUsed.value++;
  popped.value += shot.popped;
  score.value += shot.popped * 10;
  currentBubble.value = nextBubble.value;
  nextBubble.value = pickColor(board.value);
  if (playMode.value === "free") {
    if (shotsUsed.value % 5 === 0) {
      const shifted = addBubbleEndlessRow(board.value);
      board.value = shifted.board;
      if (shifted.lost) status.value = "lost";
    }
    if (score.value > best.value) {
      best.value = score.value;
      saveRecord("bubble", best.value);
    }
    message.value = status.value === "lost"
      ? "泡泡墙碰到底部了！"
      : shot.popped
        ? `漂亮！消除了 ${shot.popped} 个泡泡。`
        : "泡泡已落位，继续寻找同色组合。";
    return;
  }
  const rule = levelRule();
  if (popped.value >= rule.target || !hasBubbles(board.value)) {
    completeLevel();
    return;
  }
  if (shotsUsed.value >= rule.shots) {
    status.value = "lost";
    message.value = "发射次数用完了，再调整一下瞄准路线。";
    return;
  }
  message.value = shot.popped
    ? `消除了 ${shot.popped} 个泡泡，还差 ${Math.max(0, rule.target - popped.value)} 个。`
    : "没有凑成三连，换个角度继续。";
}

// 在无尽模式中每局记录个人最高分。
function swapBubble(): void {
  if (status.value !== "playing") return;
  [currentBubble.value, nextBubble.value] = [nextBubble.value, currentBubble.value];
}

// 将鼠标或触屏位置换算为发射角度。
function updateAim(event: PointerEvent): void {
  if (!event.isPrimary || status.value !== "playing") return;
  const rect = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * BUBBLE_WIDTH;
  const y = ((event.clientY - rect.top) / rect.height) * BUBBLE_HEIGHT;
  aimAngle.value = Math.max(
    -1.38,
    Math.min(1.38, Math.atan2(x - BUBBLE_START_X, BUBBLE_START_Y - y)),
  );
}

// 按下时捕获指针，保证触屏拖动期间仍能更新瞄准方向。
function pointerDown(event: PointerEvent): void {
  if (!event.isPrimary || status.value !== "playing") return;
  activePointer = event.pointerId;
  (event.currentTarget as SVGSVGElement).setPointerCapture(event.pointerId);
  updateAim(event);
}

// 拖动期间持续更新弹道角度。
function pointerMove(event: PointerEvent): void {
  updateAim(event);
}

// 松开指针后根据最终瞄准角发射泡泡。
function pointerUp(event: PointerEvent): void {
  if (activePointer !== event.pointerId) return;
  updateAim(event);
  activePointer = null;
  fire();
}

// 系统取消手势时释放当前指针状态。
function pointerCancel(): void {
  activePointer = null;
}

// 将弹道采样点转换为 SVG 折线属性。
function aimPoints(): string {
  let points = "";
  for (const point of trajectory.value.points)
    points += `${point.x},${point.y} `;
  return points.trim();
}

// 使用方向键微调角度，空格发射，X 交换当前泡泡。
function keydown(event: KeyboardEvent): void {
  if ((event.target as HTMLElement)?.closest("input,textarea,select")) return;
  if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
    event.preventDefault();
    aimAngle.value = Math.max(
      -1.38,
      Math.min(1.38, aimAngle.value + (event.code === "ArrowLeft" ? -0.08 : 0.08)),
    );
  } else if (event.code === "Space" && !event.repeat) {
    event.preventDefault();
    fire();
  } else if (event.code === "KeyX" && !event.repeat) swapBubble();
}

// 进入游戏时启用键盘瞄准与发射操作。
onMounted(() => window.addEventListener("keydown", keydown));

// 离开游戏时移除全局键盘监听。
onUnmounted(() => window.removeEventListener("keydown", keydown));
</script>

<template>
  <GameModeSelector
    :model-value="playMode"
    free-label="无尽模式"
    levels-label="关卡挑战"
    @update:model-value="changeMode"
  />
  <LevelPicker
    v-if="playMode === 'levels'"
    :total="BUBBLE_LEVELS.length"
    :unlocked="unlockedLevel"
    :current="currentLevel"
    @select="startLevel"
  />
  <div class="game-status bubble-status">
    <strong v-if="playMode === 'free'">得分 {{ score }} <span class="muted">/ 最高 {{ best }}</span></strong>
    <strong v-else>第 {{ currentLevel }} 关 · 已消除 {{ popped }} / {{ levelRule().target }}</strong>
    <div class="bubble-status-side">
      <span>{{ playMode === 'free' ? `发射 ${shotsUsed}` : `剩余 ${Math.max(0, levelRule().shots - shotsUsed)} 发` }}</span>
      <el-button @click="restart">重新开始</el-button>
    </div>
  </div>
  <div class="bubble-game">
    <svg
      class="bubble-board"
      :viewBox="`0 0 ${BUBBLE_WIDTH} ${BUBBLE_HEIGHT}`"
      role="application"
      aria-label="泡泡射手棋盘，拖动瞄准后松开发射"
      @pointerdown="pointerDown"
      @pointermove="pointerMove"
      @pointerup="pointerUp"
      @pointercancel="pointerCancel"
    >
      <defs>
        <linearGradient id="bubble-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#eef3e5" />
          <stop offset="1" stop-color="#dce8d8" />
        </linearGradient>
      </defs>
      <rect width="360" height="500" rx="22" fill="url(#bubble-sky)" />
      <line x1="13" y1="360" x2="347" y2="360" class="bubble-danger-line" />
      <polyline :points="aimPoints()" class="bubble-aim-line" />
      <template v-for="(row, rowIndex) in board" :key="rowIndex">
        <template v-for="(color, colIndex) in row" :key="colIndex">
          <circle
            v-if="color"
            :cx="bubblePosition(rowIndex, colIndex).x"
            :cy="bubblePosition(rowIndex, colIndex).y"
            :r="BUBBLE_RADIUS - 1"
            :class="`bubble-ball bubble-${color}`"
          />
        </template>
      </template>
      <path d="M154 479 Q180 437 206 479 Z" class="bubble-launcher" />
      <circle :cx="BUBBLE_START_X" :cy="BUBBLE_START_Y" :r="BUBBLE_RADIUS" :class="`bubble-ball bubble-${currentBubble}`" />
      <g v-if="status !== 'playing'" class="bubble-inline-message">
        <rect x="45" y="204" width="270" height="90" rx="18" />
        <text x="180" y="244" text-anchor="middle">{{ status === 'won' ? '关卡完成！' : '本局结束' }}</text>
        <text x="180" y="271" text-anchor="middle" class="bubble-inline-subtitle">{{ message }}</text>
      </g>
    </svg>
  </div>
  <div class="game-actions bubble-actions">
    <el-button @click="swapBubble">换泡泡 <span :class="`bubble-swatch bubble-${nextBubble}`"></span></el-button>
    <el-button type="primary" :disabled="status !== 'playing'" @click="fire">发射 <span :class="`bubble-swatch bubble-${currentBubble}`"></span></el-button>
    <el-button v-if="playMode === 'levels' && status === 'won' && currentLevel < BUBBLE_LEVELS.length" type="success" @click="startLevel(currentLevel + 1)">下一关</el-button>
  </div>
  <p class="bubble-message" aria-live="polite">{{ message }}</p>
  <p class="game-note">
    {{ playMode === 'free' ? '每 5 次发射泡泡墙下降一行，坚持越久分数越高' : `限 ${levelRule().shots} 次发射 · 消除 ${levelRule().target} 个泡泡即可通关` }}
    <br />瞄准后发射，同色泡泡凑够三个会消除；脱离顶端的泡泡也会掉落
  </p>
</template>

<style scoped>
.bubble-game {
  width: min(100%, 360px);
  margin: 0 auto;
}
.bubble-board {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 22px;
  box-shadow: 0 12px 28px #50675020, inset 0 1px #fff;
  touch-action: none;
  user-select: none;
}
.bubble-ball {
  stroke: #ffffffbf;
  stroke-width: 1.5;
  filter: drop-shadow(0 2px 2px #455b4935);
}
.bubble-coral { fill: #dd7d81; }
.bubble-blue { fill: #7797c1; }
.bubble-gold { fill: #e3b75e; }
.bubble-mint { fill: #75ad8d; }
.bubble-violet { fill: #a087b7; }
.bubble-danger-line {
  stroke: #bd786b99;
  stroke-width: 1.5;
  stroke-dasharray: 6 6;
}
.bubble-aim-line {
  fill: none;
  stroke: #647a5d9c;
  stroke-width: 2;
  stroke-dasharray: 5 7;
  pointer-events: none;
}
.bubble-launcher { fill: #617c5e; stroke: #f8f5e6; stroke-width: 2; }
.bubble-inline-message rect { fill: #f8f8edee; stroke: #ffffff; stroke-width: 2; }
.bubble-inline-message text { fill: #486b4c; font-size: 20px; font-weight: 700; }
.bubble-inline-message .bubble-inline-subtitle { fill: #75846d; font-size: 11px; font-weight: 500; }
.bubble-status { align-items: center; }
.bubble-status-side { display: flex; align-items: center; gap: 10px; color: #7a876f; font-size: 12px; }
.bubble-actions { margin-top: 14px; }
.bubble-swatch { display: inline-block; width: 13px; height: 13px; margin-left: 4px; border: 1px solid #fff; border-radius: 50%; vertical-align: -2px; }
.bubble-message { min-height: 19px; margin: 8px 0 0; color: #718267; font-size: 13px; text-align: center; }
@media (max-width: 480px) {
  .bubble-game { width: min(100%, 340px); }
  .bubble-status-side { gap: 6px; }
}
</style>
