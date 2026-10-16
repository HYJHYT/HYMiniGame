<script setup lang="ts">
import { computed, ref } from "vue";
import { readRecord, saveRecord } from "../../shared/storage";
import { createPuzzle, isSolved, toggleLights, type Board } from "./engine";
import GameModeSelector, { type GameMode } from "../../shared/GameModeSelector.vue";
import LevelPicker from "../../shared/LevelPicker.vue";
import { readUnlockedLevel, unlockNextLevel } from "../../shared/levelProgress";
import { createLevelRandom, LIGHTS_LEVELS } from "./levels";

const size = ref(5);
const board = ref<Board>(createPuzzle(size.value));
const moves = ref(0);
const best = ref(readRecord(`lightsout-${size.value}`));
const history = ref<{ board: Board; moves: number }[]>([]);
const playMode = ref<GameMode>("free");
const currentLevel = ref(1);
const unlockedLevel = ref(readUnlockedLevel("lightsout", LIGHTS_LEVELS.length));

// 判断当前关卡是否已经全部熄灯。
const done = computed(() => isSolved(board.value));

// 按当前棋盘尺寸生成新局并清空撤销记录。
function newPuzzle(): void {
  if (playMode.value === "levels") {
    const config = LIGHTS_LEVELS[currentLevel.value - 1]!;
    size.value = config.size;
    board.value = createPuzzle(config.size, createLevelRandom(config.seed));
    best.value = readRecord(`lightsout-level-${currentLevel.value}`);
  } else {
    board.value = createPuzzle(size.value);
    best.value = readRecord(`lightsout-${size.value}`);
  }
  moves.value = 0;
  history.value = [];
}

// 进入指定的已解锁关卡并载入固定谜题。
function startLevel(level: number): void {
  if (level < 1 || level > unlockedLevel.value || level > LIGHTS_LEVELS.length)
    return;
  currentLevel.value = level;
  newPuzzle();
}

// 切换自由练习或关卡闯关模式。
function changeMode(nextMode: GameMode): void {
  playMode.value = nextMode;
  if (nextMode === "levels") startLevel(unlockedLevel.value);
  else newPuzzle();
}

// 切换棋盘尺寸后重新生成对应难度的局面。
function changeSize(nextSize: number): void {
  if (size.value === nextSize) return;
  size.value = nextSize;
  newPuzzle();
}

// 记录当前局面后翻灯，并在通关时更新最少步数。
function pressCell(index: number): void {
  if (done.value) return;
  history.value.push({ board: [...board.value], moves: moves.value });
  board.value = toggleLights(board.value, index, size.value);
  moves.value++;
  if (done.value && (!best.value || moves.value < best.value)) {
    best.value = moves.value;
    saveRecord(
      playMode.value === "levels"
        ? `lightsout-level-${currentLevel.value}`
        : `lightsout-${size.value}`,
      best.value,
    );
  }
  if (done.value && playMode.value === "levels")
    unlockedLevel.value = unlockNextLevel(
      "lightsout",
      currentLevel.value,
      LIGHTS_LEVELS.length,
    );
}

// 撤销最近一次翻灯操作。
function undo(): void {
  const previous = history.value.pop();
  if (!previous) return;
  board.value = previous.board;
  moves.value = previous.moves;
}

// 进入刚刚解锁的下一关。
function nextLevel(): void {
  if (currentLevel.value < LIGHTS_LEVELS.length)
    startLevel(currentLevel.value + 1);
}
</script>

<template>
  <GameModeSelector
    :model-value="playMode"
    @update:model-value="changeMode"
  />
  <LevelPicker
    v-if="playMode === 'levels'"
    :total="LIGHTS_LEVELS.length"
    :unlocked="unlockedLevel"
    :current="currentLevel"
    @select="startLevel"
  />
  <div class="game-status">
    <strong aria-live="polite">{{
      done
        ? playMode === "levels"
          ? `第 ${currentLevel} 关完成！用了 ${moves} 步`
          : `全灭成功！用了 ${moves} 步`
        : playMode === "levels"
          ? `第 ${currentLevel} 关 · 已走 ${moves} 步`
          : `已走 ${moves} 步`
    }}</strong>
    <el-button @click="newPuzzle">新谜题</el-button>
    <el-button
      v-if="playMode === 'levels' && done && currentLevel < LIGHTS_LEVELS.length"
      type="primary"
      @click="nextLevel"
      >下一关</el-button
    >
  </div>
  <div class="lightsout-options" aria-label="棋盘大小">
    <el-button
      v-if="playMode === 'free'"
      v-for="option in [5, 6, 7]"
      :key="option"
      size="small"
      :type="size === option ? 'primary' : 'default'"
      @click="changeSize(option)"
    >
      {{ option }} × {{ option }}
    </el-button>
    <el-button size="small" :disabled="!history.length" @click="undo">撤销一步</el-button>
  </div>
  <div
    class="lightsout-board"
    :style="{ '--lights-size': size }"
    role="group"
    :aria-label="`${size} 乘 ${size} 熄灯棋盘`"
  >
    <button
      v-for="(isOn, index) in board"
      :key="index"
      class="light-cell"
      :class="{ lit: isOn }"
      :aria-label="`${Math.floor(index / size) + 1} 行 ${index % size + 1} 列，${isOn ? '亮灯' : '熄灯'}`"
      :aria-pressed="isOn"
      :disabled="done"
      @click="pressCell(index)"
    >
      <span></span>
    </button>
  </div>
  <p v-if="done" class="lightsout-win" role="status">✨ 灯都熄灭啦，真棒！</p>
  <p class="game-note">
    点一格会翻转它和上下左右的邻居 ·
    {{ playMode === "levels" ? `本关最佳：${best ? `${best} 步` : "还没有纪录"}` : `当前最佳：${best ? `${best} 步` : "还没有纪录"}` }}
    <span v-if="playMode === 'levels' && done && currentLevel === LIGHTS_LEVELS.length"> · 全部关卡完成！</span>
  </p>
</template>

<style scoped>
.lightsout-options {
  display: flex;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0 0 18px;
}
.lightsout-board {
  display: grid;
  grid-template-columns: repeat(var(--lights-size), minmax(0, 1fr));
  width: min(100%, 440px);
  aspect-ratio: 1;
  gap: clamp(5px, 1.8vw, 10px);
  margin: 0 auto;
  padding: clamp(8px, 2vw, 14px);
  border: 1px solid #cbd7b9;
  border-radius: 18px;
  background: #eef1df;
  box-shadow: inset 0 2px 8px #71826518;
}
.light-cell {
  display: grid;
  place-items: center;
  min-width: 0;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: #abb69d;
  cursor: pointer;
  transition: background 150ms ease, transform 150ms ease, box-shadow 150ms ease;
}
.light-cell span {
  width: 34%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: #87927c;
  transition: inherit;
}
.light-cell.lit {
  background: #f1d78f;
  box-shadow: 0 3px 8px #b68b3e30;
}
.light-cell.lit span {
  background: #fff5c9;
  box-shadow: 0 0 18px 5px #fff3b580;
}
.light-cell:active:not(:disabled) {
  transform: scale(0.94);
}
.light-cell:focus-visible {
  outline: 3px solid #547a52;
  outline-offset: 2px;
}
.light-cell:disabled {
  cursor: default;
}
.lightsout-win {
  margin: 14px 0 0;
  color: #548451;
  text-align: center;
  font-weight: 700;
}
</style>
