<script setup lang="ts">
import { computed, ref } from "vue";
import BattleMode from "../../shared/BattleMode.vue";
import { useBoardCompanion } from "../../ai/useBoardCompanion";
import AiBattleNote from "../../ai/components/AiBattleNote.vue";

import GameModeSelector, {
  type GameMode,
} from "../../shared/GameModeSelector.vue";
import LevelPicker from "../../shared/LevelPicker.vue";
import { readUnlockedLevel, unlockNextLevel } from "../../shared/levelProgress";
import { useComputerTurn } from "../../shared/useComputerTurn";
import { chooseMove } from "./ai";
import {
  COLUMNS,
  createBoard,
  createBoardFromColumns,
  dropPiece,
  getValidColumns,
  type Player,
} from "./engine";
import { CONNECT_FOUR_LEVELS } from "./levels";

const board = ref(createBoard());
const player = ref<Player>(1);
const winner = ref<Player | null>(null);
const winningLine = ref<number[]>([]);
const lastMove = ref<number | null>(null);
const mode = ref("computer");
const playMode = ref<GameMode>("free");
const currentLevel = ref(1);
const unlockedLevel = ref(
  readUnlockedLevel("connect4", CONNECT_FOUR_LEVELS.length),
);
const levelSolved = ref(false);
const levelFeedback = ref("");

// 电脑执黄棋；棋盘填满或对局结束后立即锁定电脑回合状态。
const computerTurn = computed(
  () =>
    playMode.value === "free" &&
    mode.value === "computer" &&
    player.value === 2 &&
    !winner.value &&
    getValidColumns(board.value).length > 0,
);

// 读取电脑回合状态供公共调度器执行前再次检查。
function isComputerTurn(): boolean {
  return computerTurn.value;
}

const { schedule: scheduleComputer, cancel: cancelComputer } = useComputerTurn(
  isComputerTurn,
  computerMove,
);

// 派生当前可落子列，避免维护重复状态。
const validColumns = computed(() => getValidColumns(board.value));

// 根据当前回合、胜者或棋盘是否已满生成状态提示。
const status = computed(() => {
  if (playMode.value === "levels") {
    if (levelSolved.value) return `第 ${currentLevel.value} 关挑战成功！`;
    return (
      levelFeedback.value ||
      `第 ${currentLevel.value} 关 · ${CONNECT_FOUR_LEVELS[currentLevel.value - 1]!.prompt}`
    );
  }
  if (winner.value) return `${winner.value === 1 ? "红棋" : "黄棋"}获胜！`;
  if (!validColumns.value.length) return "棋盘已满，本局平局。";
  if (aiTurn.value) return "轮到 AI 黄棋…";
  if (computerTurn.value) return "电脑思考中…";
  return `轮到${player.value === 1 ? "红棋" : "黄棋"}落子`;
});

// 为棋盘格提供行列、棋色和落子位置的读屏说明。
function cellLabel(index: number): string {
  const piece = board.value[index];
  const color = piece === 1 ? "红棋" : piece === 2 ? "黄棋" : "空位";
  return `${Math.floor(index / COLUMNS) + 1} 行 ${
    (index % COLUMNS) + 1
  } 列，${color}`;
}

// 通过统一规则入口落子，并更新胜负、回合及电脑调度状态。
function applyMove(column: number): void {
  if (winner.value) return;
  const move = dropPiece(board.value, column, player.value);
  if (!move) return;
  board.value = move.board;
  lastMove.value = move.index;
  winningLine.value = move.winningLine;
  if (move.winningLine.length) winner.value = player.value;
  else if (getValidColumns(move.board).length)
    player.value = player.value === 1 ? 2 : 1;
  changed();
  scheduleComputer();
}

// 玩家点击列后落子，电脑回合时忽略玩家输入。
function play(column: number): void {
  if (computerTurn.value || aiTurn.value) return;
  if (playMode.value === "levels") {
    if (levelSolved.value) return;
    const level = CONNECT_FOUR_LEVELS[currentLevel.value - 1]!;
    if (column !== level.answerColumn) {
      levelFeedback.value = "这步还没有解开局面，再观察一下。";
      return;
    }
    const move = dropPiece(board.value, column, 1);
    if (!move) return;
    board.value = move.board;
    lastMove.value = move.index;
    winningLine.value = move.winningLine;
    levelSolved.value = true;
    levelFeedback.value = "落子正确，挑战完成！";
    unlockedLevel.value = unlockNextLevel(
      "connect4",
      currentLevel.value,
      CONNECT_FOUR_LEVELS.length,
    );
    changed();
    return;
  }
  applyMove(column);
}

// 延迟后由电脑选择一列，再通过统一落子入口应用结果。
function computerMove(): void {
  if (!computerTurn.value) return;
  const column = chooseMove(board.value, player.value);
  if (column !== null) applyMove(column);
}

// 载入已解锁的固定残局，并取消上一局尚未执行的电脑回合。
function startLevel(level: number): void {
  if (
    level < 1 ||
    level > unlockedLevel.value ||
    level > CONNECT_FOUR_LEVELS.length
  )
    return;
  cancelComputer();
  currentLevel.value = level;
  board.value = createBoardFromColumns(CONNECT_FOUR_LEVELS[level - 1]!.columns);
  player.value = 1;
  winner.value = null;
  winningLine.value = [];
  lastMove.value = null;
  levelSolved.value = false;
  levelFeedback.value = "";
  changed();
}

// 在自由对战与战术关卡间切换并初始化对应棋盘。
function changePlayMode(nextMode: GameMode): void {
  playMode.value = nextMode;
  if (nextMode === "levels") startLevel(unlockedLevel.value);
  else reset();
}

// 进入刚刚解锁的下一道战术题。
function nextLevel(): void {
  if (currentLevel.value < CONNECT_FOUR_LEVELS.length)
    startLevel(currentLevel.value + 1);
}

// 重新初始化棋盘、先手、胜利提示和待执行的电脑回合。
function reset(): void {
  if (playMode.value === "levels") {
    startLevel(currentLevel.value);
    return;
  }
  cancelComputer();
  board.value = createBoard();
  player.value = 1;
  winner.value = null;
  winningLine.value = [];
  lastMove.value = null;
  levelSolved.value = false;
  levelFeedback.value = "";
  changed();
}
// 战术关卡保留固定解题流程，仅自由对战开放模型动作。
const { aiTurn, hintTargets, hintText, changed } = useBoardCompanion({
  game: "connect4",
  rules:
    "6行7列四子棋，1红先手、2黄。每手选择一列落到最低空位，横竖斜连续四子胜，满盘平局。",
  sides: ["红棋", "黄棋"],
  mode,
  turn: () => player.value,
  canAct: () => playMode.value === "free",
  result: () =>
    winner.value
      ? `${winner.value === 1 ? "红棋" : "黄棋"}获胜`
      : !validColumns.value.length
        ? "平局"
        : null,
  state: () => ({
    rows: 6,
    columns: COLUMNS,
    board: board.value,
    phase: playMode.value,
    lastMove: lastMove.value,
  }),
  actions: () =>
    validColumns.value.map((col) => ({
      id: `drop:${col + 1}`,
      label: `第 ${col + 1} 列落子`,
      value: col,
      targets: [dropPiece(board.value, col, player.value)!.index],
    })),
  apply: applyMove,
  fallback: () => {
    const col = chooseMove(board.value, player.value);
    return col === null ? null : `drop:${col + 1}`;
  },
});
</script>

<template>
  <GameModeSelector
    :model-value="playMode"
    @update:model-value="changePlayMode"
  />
  <BattleMode
    v-if="playMode === 'free'"
    v-model="mode"
    ai-enabled
    @change="reset"
  />
  <AiBattleNote
    v-if="playMode === 'free'"
    :mode="mode"
    :ai-turn="aiTurn"
    side="黄棋"
    :hint="hintText"
  />
  <LevelPicker
    v-if="playMode === 'levels'"
    :total="CONNECT_FOUR_LEVELS.length"
    :unlocked="unlockedLevel"
    :current="currentLevel"
    @select="startLevel"
  />
  <div class="game-status">
    <strong aria-live="polite">{{ status }}</strong>
    <div class="connect4-actions">
      <el-button @click="reset">{{
        playMode === "levels" ? "重试本关" : "重新开始"
      }}</el-button>
      <el-button
        v-if="
          playMode === 'levels' &&
          levelSolved &&
          currentLevel < CONNECT_FOUR_LEVELS.length
        "
        type="primary"
        @click="nextLevel"
        >下一关</el-button
      >
    </div>
  </div>
  <p v-if="playMode === 'levels'" class="connect4-level-title">
    {{ CONNECT_FOUR_LEVELS[currentLevel - 1]!.title }}
  </p>
  <div class="connect4-score" aria-label="双方当前回合">
    <span
      :class="{
        active: !winner && validColumns.length > 0 && player === 1,
      }"
    >
      <i class="connect4-piece red"></i>
      {{
        playMode === "levels"
          ? "你 · 红棋"
          : mode === "computer"
            ? "你 · 红棋"
            : "红棋"
      }}
    </span>
    <span
      :class="{
        active: !winner && validColumns.length > 0 && player === 2,
      }"
    >
      <i class="connect4-piece yellow"></i>
      {{
        playMode === "levels"
          ? "残局 · 黄棋"
          : mode === "computer"
            ? "电脑 · 黄棋"
            : mode === "ai"
              ? "AI · 黄棋"
              : "黄棋"
      }}
    </span>
  </div>
  <div class="connect4-controls" role="group" aria-label="选择落子列">
    <el-button
      v-for="column in COLUMNS"
      :key="column"
      :disabled="
        !validColumns.includes(column - 1) ||
        !!winner ||
        computerTurn ||
        aiTurn ||
        levelSolved
      "
      :aria-label="`在第 ${column} 列落子`"
      @click="play(column - 1)"
      >↓</el-button
    >
  </div>
  <div class="connect4-board" role="group" aria-label="四子棋棋盘">
    <button
      v-for="(cell, index) in board"
      :key="index"
      class="connect4-cell"
      :class="{
        'ai-hint': hintTargets.includes(index),
        'is-winning': winningLine.includes(index),
        'is-last': lastMove === index,
      }"
      :disabled="
        !validColumns.includes(index % COLUMNS) ||
        !!winner ||
        computerTurn ||
        aiTurn ||
        levelSolved
      "
      :aria-label="cellLabel(index)"
      @click="play(index % COLUMNS)"
    >
      <span
        class="connect4-piece"
        :class="cell === 1 ? 'red' : cell === 2 ? 'yellow' : 'empty'"
      ></span>
    </button>
  </div>
  <p class="connect4-notice" role="status">
    {{ winner ? "四子连线成功！" : "点击上方箭头或棋盘任意位置选择一列。" }}
  </p>
  <p class="game-note">
    红棋先手 · 横、竖或斜向连成四子即获胜 ·
    {{
      playMode === "levels"
        ? "战术关卡"
        : mode === "ai"
          ? "你执红，AI执黄"
          : mode === "computer"
            ? "你执红，电脑执黄"
            : "本地双人"
    }}
  </p>
</template>

<style scoped>
.connect4-score {
  display: flex;
  justify-content: center;
  gap: 14px;
  margin-bottom: 14px;
}
.connect4-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}
.connect4-actions .el-button {
  margin: 0;
}
.connect4-level-title {
  margin: -10px 0 14px;
  color: #728269;
  font-size: 13px;
  text-align: center;
}
.connect4-score > span {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 13px;
  border: 1px solid transparent;
  border-radius: 10px;
  font-size: 13px;
}
.connect4-score > .active {
  background: #edf2e5;
  border-color: #9eb490;
}
.connect4-piece {
  display: block;
  width: 78%;
  height: 78%;
  border-radius: 50%;
  box-shadow:
    inset 0 2px 3px #ffffff99,
    1px 3px 4px #162f3040;
}
.connect4-score .connect4-piece {
  width: 21px;
  height: 21px;
}
.connect4-piece.red {
  background: radial-gradient(circle at 32% 25%, #ff9182, #d74c43 76%);
}
.connect4-piece.yellow {
  background: radial-gradient(circle at 32% 25%, #ffe78c, #e5af3e 78%);
}
.connect4-piece.empty {
  background: #f5f2e8;
  box-shadow: inset 0 3px 6px #1d334533;
}
.connect4-controls,
.connect4-board {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  width: min(100%, 520px);
  margin-right: auto;
  margin-left: auto;
}
.connect4-controls {
  gap: clamp(4px, 1vw, 9px);
  padding: 0 clamp(9px, 2vw, 16px);
  margin-bottom: 7px;
}
.connect4-controls .el-button {
  width: 100%;
  min-height: 34px;
  margin: 0;
  border: 0;
  color: #728563;
  background: transparent;
  font-size: 22px;
}
.connect4-controls .el-button:not(.is-disabled):hover {
  color: #bd654c;
  background: #f4eee1;
}
.connect4-board {
  aspect-ratio: 7 / 6;
  gap: clamp(4px, 1vw, 9px);
  padding: clamp(9px, 2vw, 16px);
  overflow: hidden;
  border-radius: 22px;
  background: linear-gradient(145deg, #638568, #476d52);
  box-shadow:
    0 7px 18px #274b3030,
    inset 0 2px 2px #ffffff36;
}
.connect4-cell {
  display: grid;
  place-items: center;
  min-width: 0;
  min-height: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: #e4e5d9;
  box-shadow: inset 0 3px 6px #213b3035;
  cursor: pointer;
}
.connect4-cell .connect4-piece {
  width: 79%;
  height: 79%;
  transition: transform 160ms ease;
}
.connect4-cell:not(:disabled):hover .connect4-piece.empty {
  transform: scale(0.84);
  background: #d6ddc7;
}
.connect4-cell.is-winning .connect4-piece {
  outline: 3px solid #fff8dc;
  outline-offset: 1px;
}
.connect4-cell.is-last .connect4-piece:not(.empty) {
  position: relative;
}
.connect4-cell.is-last .connect4-piece:not(.empty)::after {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  width: 23%;
  height: 23%;
  margin: 0;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: #fff8dc;
  opacity: 0.8;
}
.connect4-cell:focus-visible,
.connect4-controls .el-button:focus-visible {
  outline: 3px solid #d69d69;
  outline-offset: 2px;
  z-index: 1;
}
.connect4-notice {
  min-height: 22px;
  margin: 16px 0 0;
  color: #607854;
  font-size: 12px;
  line-height: 1.8;
  text-align: center;
}
@media (max-width: 460px) {
  .connect4-score {
    gap: 5px;
  }
  .connect4-score > span {
    gap: 6px;
    padding: 8px;
    font-size: 12px;
  }
  .connect4-board {
    border-radius: 15px;
  }
}
</style>
