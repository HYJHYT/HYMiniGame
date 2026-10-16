<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import {
  COLS,
  ROWS,
  createBoard,
  findPath,
  findPair,
  shuffleBoard,
  position,
  type Point,
} from "./engine";
import { readRecord, saveRecord } from "../../shared/storage";
import GameModeSelector, { type GameMode } from "../../shared/GameModeSelector.vue";
import LevelPicker from "../../shared/LevelPicker.vue";
import { readUnlockedLevel, unlockNextLevel } from "../../shared/levelProgress";
import { LINK_LEVELS } from "./levels";
const symbols = [
  "🍋",
  "🍒",
  "🥑",
  "🍇",
  "🍊",
  "🥝",
  "🍓",
  "🫐",
  "🍉",
  "🍍",
  "🥥",
  "🍎",
];
const board = ref(createBoard()),
  cols = ref(COLS),
  rows = ref(ROWS),
  selected = ref(-1),
  hint = ref<number[]>([]),
  path = ref<Point[]>([]),
  message = ref("选择两个相同图案，最多转两次弯。"),
  elapsed = ref(0),
  best = ref(readRecord("link-time")),
  playMode = ref<GameMode>("free"),
  currentLevel = ref(1),
  unlockedLevel = ref(readUnlockedLevel("link", LINK_LEVELS.length));
let started: number | null = null,
  animation: ReturnType<typeof setTimeout> | undefined,
  timer: ReturnType<typeof setInterval> | undefined;
// 剩余配对数由实际棋盘派生，空盘即为通关。
const remaining = computed(() => board.value.filter(Boolean).length / 2);
// SVG 与棋盘共用带边框坐标，每条线穿过格子中心。
const line = computed(() =>
  path.value.map((p) => `${p.x + 0.5},${p.y + 0.5}`).join(" "),
);
// 按当前模式读取本局应该展示的最佳用时。
function readBest(): number {
  return playMode.value === "levels"
    ? readRecord(`link-level-time-${currentLevel.value}`)
    : readRecord("link-time");
}
// 格式化用时，精确到十分之一秒。
function formatTime(value: number): string {
  return `${(value / 1000).toFixed(1)} 秒`;
}
// 第一次操作启动计时，重试前持续计时，洗牌和提示不会重置。
function start(): void {
  if (started === null) started = performance.now();
}
// 从真实经过时间更新显示，避免后台节流造成计时偏差。
function updateTime(): void {
  if (started !== null && remaining.value)
    elapsed.value = performance.now() - started;
}
// 清除状态并创建全新棋盘，取消上一局尚未完成的消除动画。
function reset(): void {
  clearTimeout(animation);
  board.value = createBoard(cols.value, rows.value);
  selected.value = -1;
  hint.value = [];
  path.value = [];
  elapsed.value = 0;
  started = null;
  message.value = "选择两个相同图案，最多转两次弯。";
  best.value = readBest();
}
// 进入指定的已解锁关卡并按关卡尺寸生成棋盘。
function startLevel(level: number): void {
  if (level < 1 || level > unlockedLevel.value || level > LINK_LEVELS.length)
    return;
  currentLevel.value = level;
  const config = LINK_LEVELS[level - 1]!;
  cols.value = config.cols;
  rows.value = config.rows;
  reset();
}
// 切换自由练习或关卡闯关模式。
function changeMode(nextMode: GameMode): void {
  playMode.value = nextMode;
  if (nextMode === "levels") startLevel(unlockedLevel.value);
  else {
    cols.value = COLS;
    rows.value = ROWS;
    reset();
  }
}
// 进入刚刚解锁的下一关。
function nextLevel(): void {
  if (currentLevel.value < LINK_LEVELS.length)
    startLevel(currentLevel.value + 1);
}
// 自动或手动洗牌均保留剩余图块、空位与本局计时。
function shuffle(): void {
  if (path.value.length || !remaining.value) return;
  start();
  board.value = shuffleBoard(board.value, cols.value, rows.value);
  selected.value = -1;
  hint.value = [];
  message.value = "已洗牌，可以继续配对。";
}
// 高亮一对可连接图块，不直接消除或重置用时。
function showHint(): void {
  if (path.value.length || !remaining.value) return;
  start();
  const pair = findPair(board.value, cols.value, rows.value);
  if (!pair) {
    shuffle();
    hint.value = findPair(board.value, cols.value, rows.value) ?? [];
  } else hint.value = pair;
  selected.value = -1;
  message.value = "试试这两个高亮的图案。";
}
// 动画完成后移除图块；无可用配对时自动洗牌，通关后保存最短用时。
function removePair(a: number, b: number): void {
  board.value[a] = board.value[b] = 0;
  path.value = [];
  selected.value = -1;
  hint.value = [];
  if (!remaining.value) {
    elapsed.value = Math.max(1, performance.now() - started!);
    if (!best.value || elapsed.value < best.value) {
      best.value = elapsed.value;
      saveRecord(
        playMode.value === "levels"
          ? `link-level-time-${currentLevel.value}`
          : "link-time",
        best.value,
      );
    }
    if (playMode.value === "levels")
      unlockedLevel.value = unlockNextLevel(
        "link",
        currentLevel.value,
        LINK_LEVELS.length,
      );
    message.value = "全部消除，通关成功！";
  } else if (!findPair(board.value, cols.value, rows.value)) {
    board.value = shuffleBoard(board.value, cols.value, rows.value);
    message.value = "没有可消除配对，已自动洗牌。";
  } else message.value = "配对成功，继续寻找！";
}
// 两次点击尝试连接；失败时保留后一次选择以便继续操作。
function select(index: number): void {
  if (!board.value[index] || path.value.length) return;
  start();
  hint.value = [];
  if (selected.value === index) {
    selected.value = -1;
    return;
  }
  if (selected.value < 0) {
    selected.value = index;
    return;
  }
  const a = selected.value,
    route = findPath(board.value, a, index, cols.value, rows.value);
  if (!route) {
    selected.value = index;
    message.value = "这两个暂时连不上，换一对试试。";
    return;
  }
  path.value = route;
  // 留出连线路径的展示时间，避免连点重复消除。
  animation = setTimeout(() => removePair(a, index), 280);
}
// 注册界面计时刷新。
onMounted(() => {
  timer = setInterval(updateTime, 100);
});
// 卸载时释放计时与动画，避免旧棋局回调影响其他游戏。
onUnmounted(() => {
  clearInterval(timer);
  clearTimeout(animation);
});
</script>
<template>
  <GameModeSelector
    :model-value="playMode"
    @update:model-value="changeMode"
  />
  <LevelPicker
    v-if="playMode === 'levels'"
    :total="LINK_LEVELS.length"
    :unlocked="unlockedLevel"
    :current="currentLevel"
    @select="startLevel"
  />
  <div class="game-status">
    <strong aria-live="polite">{{
      remaining
        ? playMode === "levels"
          ? `第 ${currentLevel} 关 · 剩余 ${remaining} / ${cols * rows / 2} 对`
          : `剩余 ${remaining} / ${cols * rows / 2} 对`
        : playMode === "levels"
          ? `第 ${currentLevel} 关完成！`
          : "全部消除！"
    }}</strong
    ><div class="link-status-actions">
      <el-button @click="reset">重新开始</el-button>
      <el-button
        v-if="playMode === 'levels' && !remaining && currentLevel < LINK_LEVELS.length"
        type="primary"
        @click="nextLevel"
        >下一关</el-button
      >
    </div>
  </div>
  <div class="link-metrics">
    <span>用时 {{ formatTime(elapsed) }}</span
    ><span>最佳 {{ best ? formatTime(best) : "等你创造" }}</span>
  </div>
  <div
    class="link-board"
    :style="{
      '--link-cols': cols + 2,
      '--link-rows': rows + 2,
      aspectRatio: `${cols + 2} / ${rows + 2}`,
    }"
    role="group"
    :aria-label="`连连看棋盘，${cols} 列 ${rows} 行`"
  >
    <button
      v-for="(cell, index) in board"
      :key="index"
      :style="{
        gridColumn: position(index, cols).x + 1,
        gridRow: position(index, cols).y + 1,
      }"
      :class="{
        empty: !cell,
        selected: selected === index,
        hinted: hint.includes(index),
      }"
      :disabled="!cell || !!path.length"
      :aria-label="`第 ${Math.floor(index / cols) + 1} 行 ${(index % cols) + 1} 列，${cell ? symbols[cell - 1] : '已消除'}`"
      :aria-pressed="selected === index"
      @click="select(index)"
    >
      {{ cell ? symbols[cell - 1] : "" }}
    </button>
    <svg :viewBox="`0 0 ${cols + 2} ${rows + 2}`" aria-hidden="true">
      <polyline
        v-if="path.length"
        :points="line"
        fill="none"
        stroke="#d48736"
        stroke-width=".09"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  </div>
  <div class="game-actions">
    <el-button :disabled="!remaining || !!path.length" @click="showHint"
      >提示</el-button
    ><el-button :disabled="!remaining || !!path.length" @click="shuffle"
      >洗牌</el-button
    >
  </div>
  <p class="link-message" role="status">{{ message }}</p>
  <p class="game-note">
    最多两次转弯 · 可沿棋盘外圈绕行 · 不限时<br />第一次操作开始计时，提示和洗牌不重置用时
    <span v-if="playMode === 'levels' && !remaining && currentLevel === LINK_LEVELS.length"> · 全部关卡完成！</span>
  </p>
</template>
<style scoped>
.link-metrics {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  color: #7a896d;
  font-size: 12px;
}
.link-board {
  display: grid;
  grid-template-columns: repeat(var(--link-cols), minmax(0, 1fr));
  grid-template-rows: repeat(var(--link-rows), minmax(0, 1fr));
  position: relative;
  max-width: 580px;
  margin: 18px auto 0;
  background: #eff2e6;
  border-radius: 14px;
}
.link-board button {
  min-width: 0;
  min-height: 0;
  padding: 0;
  margin: 2px;
  border: 1px solid #dbe3ce;
  border-radius: 8px;
  background: #fffdf2;
  font-size: clamp(18px, 3vw, 32px);
  box-shadow: 0 2px 0 #d5dfc4;
  line-height: 1;
}
.link-board button.empty {
  visibility: hidden;
}
.link-board button.selected {
  background: #f5e3b1;
  border-color: #bc853e;
}
.link-board button.hinted {
  background: #d8ecc4;
  border: 2px solid #64864a;
}
.link-board svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.link-message {
  text-align: center;
  font-size: 13px;
  color: #647955;
  min-height: 22px;
  line-height: 1.7;
}
.link-status-actions {
  display: flex;
  gap: 6px;
}
@media (max-width: 460px) {
  .link-board button {
    font-size: 20px;
    margin: 1px;
    border-radius: 5px;
  }
  .link-metrics {
    font-size: 11px;
  }
}
</style>
