<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import { ElRadioGroup, ElRadioButton, ElSwitch } from "element-plus";
import {
  generate,
  conflicts,
  completed,
  peers,
  type Difficulty,
  type Puzzle,
} from "./engine";
import GameModeSelector, {
  type GameMode,
} from "../../shared/GameModeSelector.vue";
import LevelPicker from "../../shared/LevelPicker.vue";
import { readUnlockedLevel, unlockNextLevel } from "../../shared/levelProgress";
import { readRecord, saveRecord } from "../../shared/storage";
import {
  calculateSudokuStars,
  getSudokuLevelPuzzle,
  SUDOKU_LEVELS,
} from "./levels";
const playMode = ref<GameMode>("free"),
  currentLevel = ref(1),
  unlockedLevel = ref(readUnlockedLevel("sudoku", SUDOKU_LEVELS.length)),
  bestStars = ref(0),
  earnedStars = ref(0),
  mistakes = ref(0),
  difficulty = ref<Difficulty>("easy"),
  puzzle = ref(generate("easy"));
const board = ref([...puzzle.value.givens]),
  notes = ref<number[][]>(Array.from({ length: 81 }, () => []));
const selected = ref(-1),
  pencil = ref(false),
  seconds = ref(0),
  started = ref(false);
let start = 0,
  timer: ReturnType<typeof setInterval> | undefined;
// 只标记规则冲突，不泄露未填格子的答案。
const errors = computed(() => conflicts(board.value));
// 完成状态锁定输入并停止计时。
const won = computed(() => completed(board.value));
// 按玩法展示关卡名称或自由练习的当前难度。
const statusText = computed(() =>
  won.value
    ? playMode.value === "levels"
      ? `第 ${currentLevel.value} 关完成 · ${"★".repeat(earnedStars.value)}`
      : "完成数独！"
    : playMode.value === "levels"
      ? `第 ${currentLevel.value} 关 · ${SUDOKU_LEVELS[currentLevel.value - 1]!.title}`
      : `数独 · ${seconds.value} 秒`,
);
// 选中格的相关区域用于视觉定位。
const related = computed(
  () => new Set(selected.value < 0 ? [] : peers(selected.value)),
);
// 换题时保留选定难度，清空本局输入、笔记和计时。
function applyPuzzle(nextPuzzle: Puzzle): void {
  puzzle.value = nextPuzzle;
  board.value = [...nextPuzzle.givens];
  notes.value = Array.from({ length: 81 }, () => []);
  selected.value = -1;
  seconds.value = 0;
  started.value = false;
  pencil.value = false;
  mistakes.value = 0;
  earnedStars.value = 0;
}
// 自由模式换一题；关卡模式重开时保留当前固定题目。
function reset(): void {
  applyPuzzle(
    playMode.value === "levels"
      ? getSudokuLevelPuzzle(currentLevel.value)
      : generate(difficulty.value),
  );
}
// 载入已解锁关卡的固定题目、难度和最佳星级。
function startLevel(level: number): void {
  if (level < 1 || level > unlockedLevel.value || level > SUDOKU_LEVELS.length)
    return;
  currentLevel.value = level;
  difficulty.value = SUDOKU_LEVELS[level - 1]!.difficulty;
  bestStars.value = readRecord(`sudoku-level-${level}-stars`);
  applyPuzzle(getSudokuLevelPuzzle(level));
}
// 切换自由练习或逐关挑战，并恢复该模式对应的题目。
function changeMode(nextMode: GameMode): void {
  playMode.value = nextMode;
  if (nextMode === "levels") startLevel(unlockedLevel.value);
  else reset();
}
// 按错误次数和通关时间计算星级，保存个人最佳并解锁下一关。
function recordLevelCompletion(): void {
  const level = SUDOKU_LEVELS[currentLevel.value - 1]!;
  const stars = calculateSudokuStars(
    seconds.value,
    mistakes.value,
    level.threeStarSeconds,
  );
  earnedStars.value = stars;
  bestStars.value = Math.max(
    bestStars.value,
    readRecord(`sudoku-level-${currentLevel.value}-stars`),
    stars,
  );
  saveRecord(`sudoku-level-${currentLevel.value}-stars`, bestStars.value);
  unlockedLevel.value = unlockNextLevel(
    "sudoku",
    currentLevel.value,
    SUDOKU_LEVELS.length,
  );
}
// 进入刚刚解锁的下一道数独题。
function nextLevel(): void {
  if (currentLevel.value < SUDOKU_LEVELS.length)
    startLevel(currentLevel.value + 1);
}
// 正式输入后清除同区域的相同笔记；题目数字不可更改。
function input(value: number): void {
  const i = selected.value;
  if (i < 0 || puzzle.value.givens[i] || won.value) return;
  if (!started.value) {
    started.value = true;
    start = performance.now();
  }
  if (!value) {
    board.value[i] = 0;
    notes.value[i] = [];
  } else if (pencil.value && !board.value[i]) {
    notes.value[i] = notes.value[i].includes(value)
      ? notes.value[i].filter((n) => n !== value)
      : [...notes.value[i], value];
  } else if (!pencil.value) {
    if (board.value[i] !== value && value !== puzzle.value.solution[i])
      mistakes.value++;
    board.value[i] = value;
    notes.value[i] = [];
    for (const p of peers(i))
      notes.value[p] = notes.value[p].filter((n) => n !== value);
  }
  seconds.value = Math.floor((performance.now() - start) / 1000);
  if (won.value && playMode.value === "levels") recordLevelCompletion();
}
// 键盘输入数字、删除及方向定位，表单控件内保留默认操作。
function keydown(event: KeyboardEvent): void {
  if ((event.target as HTMLElement)?.closest("input,textarea,select")) return;
  if (/^[1-9]$/.test(event.key)) {
    event.preventDefault();
    input(Number(event.key));
  } else if (["Backspace", "Delete", "0"].includes(event.key)) {
    event.preventDefault();
    input(0);
  } else if (
    ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
  ) {
    event.preventDefault();
    const i = Math.max(0, selected.value),
      r = Math.floor(i / 9),
      c = i % 9;
    selected.value =
      event.key === "ArrowLeft"
        ? r * 9 + Math.max(0, c - 1)
        : event.key === "ArrowRight"
          ? r * 9 + Math.min(8, c + 1)
          : event.key === "ArrowUp"
            ? Math.max(0, r - 1) * 9 + c
            : Math.min(8, r + 1) * 9 + c;
  }
}
// 标签说明位置、题目数字与错误状态，方便键盘及读屏操作。
function label(i: number): string {
  return `${Math.floor(i / 9) + 1} 行 ${(i % 9) + 1} 列，${board.value[i] || "空白"}${puzzle.value.givens[i] ? "，题目数字" : ""}${errors.value.has(i) ? "，冲突" : ""}`;
}
// 首次输入开始计时，完成后保持最终用时。
onMounted(() => {
  window.addEventListener("keydown", keydown);
  timer = setInterval(() => {
    if (started.value && !won.value)
      seconds.value = Math.floor((performance.now() - start) / 1000);
  }, 200);
});
// 离开时清理全局事件与时钟。
onUnmounted(() => {
  window.removeEventListener("keydown", keydown);
  clearInterval(timer);
});
</script>
<template>
  <GameModeSelector
    :model-value="playMode"
    @update:model-value="changeMode"
  />
  <LevelPicker
    v-if="playMode === 'levels'"
    :total="SUDOKU_LEVELS.length"
    :unlocked="unlockedLevel"
    :current="currentLevel"
    @select="startLevel"
  />
  <div class="game-status">
    <strong aria-live="polite">{{ statusText }}</strong>
    <div class="sudoku-actions">
      <el-button @click="reset">{{
        playMode === "levels" ? "重试本关" : "换一题"
      }}</el-button>
      <el-button
        v-if="playMode === 'levels' && won && currentLevel < SUDOKU_LEVELS.length"
        type="primary"
        @click="nextLevel"
        >下一关</el-button
      >
    </div>
  </div>
  <div
    v-if="playMode === 'levels'"
    class="sudoku-level-info"
    aria-live="polite"
  >
    <span>本关最佳</span>
    <strong>{{
      bestStars
        ? `${"★".repeat(bestStars)}${"☆".repeat(3 - bestStars)}`
        : "☆☆☆"
    }}</strong>
    <span>用时 {{ seconds }} 秒 · 错误 {{ mistakes }} 次</span>
  </div>
  <div class="sudoku-tools">
    <el-radio-group v-model="difficulty" aria-label="数独难度" @change="reset"
      v-if="playMode === 'free'"><el-radio-button value="easy">简单</el-radio-button
      ><el-radio-button value="normal">普通</el-radio-button></el-radio-group
    ><el-switch v-model="pencil" active-text="笔记" aria-label="笔记模式" />
  </div>
  <div class="sudoku-board" role="group" aria-label="数独棋盘">
    <button
      v-for="(value, i) in board"
      :key="i"
      :aria-label="label(i)"
      :aria-pressed="selected === i"
      :class="{
        given: puzzle.givens[i],
        selected: selected === i,
        related: related.has(i),
        error: errors.has(i),
        'box-right': i % 9 === 2 || i % 9 === 5,
        'box-bottom': Math.floor(i / 9) === 2 || Math.floor(i / 9) === 5,
      }"
      @click="selected = i"
    >
      <span v-if="value">{{ value }}</span
      ><span v-else class="sudoku-notes"
        ><i v-for="n in 9" :key="n">{{
          notes[i].includes(n) ? n : ""
        }}</i></span
      >
    </button>
  </div>
  <div class="sudoku-numbers">
    <el-button
      v-for="n in 9"
      :key="n"
      :disabled="won || selected < 0 || !!puzzle.givens[selected]"
      @click="input(n)"
      >{{ n }}</el-button
    >
  </div>
  <div class="game-actions">
    <el-button
      :disabled="won || selected < 0 || !!puzzle.givens[selected]"
      @click="input(0)"
      >清空格子</el-button
    >
  </div>
  <p class="game-note" aria-live="polite">
    {{
      won
        ? playMode === "levels"
          ? `用时 ${seconds} 秒，本次获得 ${earnedStars} 星。`
          : `用时 ${seconds} 秒，所有数字都找到了位置。`
        : errors.size
          ? "红色数字与同行、同列或同宫重复。"
          : "每行、每列、每个九宫格都填入 1—9，不能重复。"
    }}<br />选择格子后输入数字 · 笔记模式可记录候选数
    <template v-if="playMode === 'levels'">· 零错误且限时内完成得三星</template>
    <template v-else>· 切换难度会换题</template>
  </p>
</template>
<style scoped>
.sudoku-tools {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.sudoku-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}
.sudoku-actions .el-button {
  margin: 0;
}
.sudoku-level-info {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin: -4px 0 12px;
  color: #728269;
  font-size: 12px;
}
.sudoku-level-info strong {
  color: #bd8c39;
  font-size: 16px;
}
.sudoku-board {
  display: grid;
  grid-template-columns: repeat(9, minmax(0, 1fr));
  max-width: 450px;
  margin: 20px auto;
  border: 2px solid #728c65;
  border-radius: 5px;
  overflow: hidden;
}
.sudoku-board button {
  aspect-ratio: 1;
  min-width: 0;
  padding: 0;
  background: #fffef5;
  border: 0;
  border-right: 1px solid #d3ddc8;
  border-bottom: 1px solid #d3ddc8;
  color: #4681ac;
  font-size: clamp(20px, 4vw, 29px);
}
.sudoku-board .given {
  font-weight: 800;
  color: #38573d;
  background: #eef2e4;
}
.sudoku-board .related {
  background: #e6efdf;
}
.sudoku-board .selected {
  background: #c6dfb1;
  box-shadow: inset 0 0 0 2px #6c9557;
}
.sudoku-board .error {
  color: #b34339;
  background: #fae1d9;
}
.sudoku-board .box-right {
  border-right: 2px solid #728c65;
}
.sudoku-board .box-bottom {
  border-bottom: 2px solid #728c65;
}
.sudoku-notes {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  height: 100%;
  font-size: clamp(8px, 1.7vw, 12px);
  color: #718569;
}
.sudoku-notes i {
  font-style: normal;
  line-height: 1.15;
  display: grid;
  place-items: center;
}
.sudoku-numbers {
  display: grid;
  grid-template-columns: repeat(9, minmax(0, 1fr));
  gap: 4px;
  max-width: 450px;
  margin: auto;
}
.sudoku-numbers .el-button {
  margin: 0;
  padding: 0;
  min-width: 0;
  font-weight: 700;
}
</style>
