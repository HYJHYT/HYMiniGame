<script setup lang="ts">
import { computed, ref } from "vue";
import GameModeSelector, { type GameMode } from "../../shared/GameModeSelector.vue";
import LevelPicker from "../../shared/LevelPicker.vue";
import { readUnlockedLevel, unlockNextLevel } from "../../shared/levelProgress";
import { readRecord, saveRecord } from "../../shared/storage";
import {
  createMatch3Board,
  MATCH3_GEMS,
  MATCH3_SIZE,
  type Match3Gem,
  type Match3Board,
  tryMatch3Swap,
} from "./engine";
import { MATCH3_LEVELS, type Match3Level } from "./levels";

const playMode = ref<GameMode>("free");
const currentLevel = ref(1);
const unlockedLevel = ref(readUnlockedLevel("match3", MATCH3_LEVELS.length));
const board = ref<Match3Board>(createMatch3Board());
const score = ref(0);
const movesUsed = ref(0);
const selected = ref<number | null>(null);
const notice = ref("");
const status = ref<"playing" | "won" | "lost">("playing");
const best = ref(readRecord("match3"));
const collected = ref<Record<Match3Gem, number>>({
  "🍒": 0,
  "🍋": 0,
  "🍇": 0,
  "🥝": 0,
  "🫐": 0,
  "🍊": 0,
});

// 读取当前关卡规则，避免界面与结算使用不同的数据。
const activeLevel = computed<Match3Level>(
  () => MATCH3_LEVELS[currentLevel.value - 1]!,
);

// 按当前目标显示得分或指定宝石的收集进度。
function progressText(): string {
  const goal = activeLevel.value.goal;
  if (goal.type === "score") return `${score.value} / ${goal.target} 分`;
  return `${collected.value[goal.gem]} / ${goal.target} ${goal.gem}`;
}

// 判断本关的指定目标是否达成。
function goalReached(): boolean {
  const goal = activeLevel.value.goal;
  return goal.type === "score"
    ? score.value >= goal.target
    : collected.value[goal.gem] >= goal.target;
}

// 初始化无尽模式并清除上一局状态。
function startEndless(): void {
  board.value = createMatch3Board();
  score.value = 0;
  movesUsed.value = 0;
  selected.value = null;
  status.value = "playing";
  notice.value = "交换相邻宝石，连成三个或更多！";
  best.value = readRecord("match3");
  for (const gem of MATCH3_GEMS) collected.value[gem] = 0;
}

// 初始化已解锁的指定关卡。
function startLevel(level: number): void {
  if (level < 1 || level > unlockedLevel.value || level > MATCH3_LEVELS.length)
    return;
  currentLevel.value = level;
  playMode.value = "levels";
  board.value = createMatch3Board();
  score.value = 0;
  movesUsed.value = 0;
  selected.value = null;
  status.value = "playing";
  notice.value = "完成目标即可解锁下一关。";
  for (const gem of MATCH3_GEMS) collected.value[gem] = 0;
}

// 切换无尽模式或关卡模式，并从干净棋盘开始。
function changeMode(nextMode: GameMode): void {
  playMode.value = nextMode;
  if (nextMode === "levels") startLevel(unlockedLevel.value);
  else startEndless();
}

// 重新开始当前模式中的棋盘。
function restart(): void {
  if (playMode.value === "levels") startLevel(currentLevel.value);
  else startEndless();
}

// 根据剩余步数保存本关的最佳星级。
function saveLevelStars(): void {
  const remaining = activeLevel.value.moves - movesUsed.value;
  const stars = remaining >= Math.ceil(activeLevel.value.moves * 0.55)
    ? 3
    : remaining >= Math.ceil(activeLevel.value.moves * 0.25)
      ? 2
      : 1;
  const key = `match3-stars-${currentLevel.value}`;
  if (stars > readRecord(key)) saveRecord(key, stars);
  unlockedLevel.value = unlockNextLevel(
    "match3",
    currentLevel.value,
    MATCH3_LEVELS.length,
  );
  notice.value = `关卡完成，获得 ${stars} 颗星！`;
}

// 选择格子并在相邻时尝试交换和结算连锁。
function selectCell(index: number): void {
  if (status.value !== "playing") return;
  if (selected.value === null) {
    selected.value = index;
    return;
  }
  if (selected.value === index) {
    selected.value = null;
    return;
  }

  const turn = tryMatch3Swap(board.value, selected.value, index);
  if (!turn.changed) {
    selected.value = index;
    notice.value = "这次交换没有连成组合，再试一个相邻宝石。";
    return;
  }

  board.value = turn.stuck ? createMatch3Board() : turn.board;
  score.value += turn.score;
  movesUsed.value++;
  selected.value = null;
  notice.value = turn.stuck ? "没有可消除组合，棋盘已重新排列。" : "漂亮的连锁！";
  for (const gem of MATCH3_GEMS)
    collected.value[gem] += turn.clearedByGem[gem] || 0;

  if (playMode.value === "free") {
    if (score.value > best.value) {
      best.value = score.value;
      saveRecord("match3", best.value);
    }
    return;
  }
  if (goalReached()) {
    status.value = "won";
    saveLevelStars();
  } else if (movesUsed.value >= activeLevel.value.moves) {
    status.value = "lost";
    notice.value = "步数用完了，重新安排交换顺序再试一次。";
  }
}

// 进入刚刚解锁的下一关。
function nextLevel(): void {
  if (currentLevel.value < MATCH3_LEVELS.length)
    startLevel(currentLevel.value + 1);
}

// 将宝石类型映射成稳定的颜色样式序号。
function gemClass(gem: Match3Gem): string {
  return `match-gem-${MATCH3_GEMS.indexOf(gem)}`;
}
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
    :total="MATCH3_LEVELS.length"
    :unlocked="unlockedLevel"
    :current="currentLevel"
    @select="startLevel"
  />
  <div class="game-status">
    <strong aria-live="polite">
      <template v-if="playMode === 'levels'">
        第 {{ currentLevel }} 关 · {{ progressText() }}
      </template>
      <template v-else>得分 {{ score }} <span class="muted">/ 最高 {{ best }}</span></template>
    </strong>
    <div class="match3-status-actions">
      <span v-if="playMode === 'levels'">步数 {{ Math.max(0, activeLevel.moves - movesUsed) }}</span>
      <el-button @click="restart">重新开始</el-button>
    </div>
  </div>
  <div class="match3-board" role="group" aria-label="宝石消消乐棋盘">
    <div v-for="(row, rowIndex) in board" :key="rowIndex" class="match3-row">
      <button
        v-for="(gem, colIndex) in row"
        :key="colIndex"
        type="button"
        :class="[
          'match3-cell',
          gem ? gemClass(gem) : 'match-gem-empty',
          { selected: selected === rowIndex * MATCH3_SIZE + colIndex },
        ]"
        :disabled="status !== 'playing' || !gem"
        :aria-label="`第 ${rowIndex + 1} 行第 ${colIndex + 1} 列 ${gem || '空格'}`"
        @click="selectCell(rowIndex * MATCH3_SIZE + colIndex)"
      >
        {{ gem || "" }}
      </button>
    </div>
    <div v-if="status !== 'playing'" class="match3-overlay" aria-live="polite">
      <strong>{{ status === 'won' ? `第 ${currentLevel} 关完成！` : '步数用完了' }}</strong>
      <span v-if="status === 'won'">{{ notice }}</span>
      <el-button v-if="status === 'won' && currentLevel < MATCH3_LEVELS.length" type="primary" @click="nextLevel">下一关</el-button>
      <el-button v-else type="primary" @click="restart">再试一次</el-button>
    </div>
  </div>
  <p class="match3-notice" aria-live="polite">{{ notice }}</p>
  <p class="game-note">
    {{ playMode === 'levels' ? (activeLevel.goal.type === 'score' ? `目标：获得 ${activeLevel.goal.target} 分` : `目标：收集 ${activeLevel.goal.gem} × ${activeLevel.goal.target}`) : '尽可能连消得分，棋盘无步可走时会自动重排' }}
    <br />点击两颗相邻宝石交换；横向或纵向连成三个即可消除
  </p>
</template>

<style scoped>
.match3-board {
  position: relative;
  width: min(100%, 470px);
  aspect-ratio: 1;
  margin: 12px auto;
  padding: 10px;
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  grid-template-rows: repeat(8, minmax(0, 1fr));
  gap: 5px;
  border-radius: 18px;
  background: #dce5d0;
  box-shadow: inset 0 2px 8px #77856b35;
  touch-action: manipulation;
}
.match3-row {
  display: contents;
}
.match3-cell {
  min-width: 0;
  padding: 0;
  border: 0;
  border-radius: 12px;
  color: #fff;
  font-size: clamp(18px, 5vw, 34px);
  line-height: 1;
  text-shadow: 0 2px 3px #0002;
  cursor: pointer;
  box-shadow: inset 0 2px 3px #ffffff70, 0 2px 4px #53664d22;
  transition: transform 120ms ease, filter 120ms ease;
}
.match3-cell:hover:not(:disabled) {
  filter: brightness(1.08);
}
.match3-cell.selected {
  outline: 3px solid #fff8ca;
  outline-offset: -4px;
  transform: scale(.9);
}
.match-gem-0 { background: #d98086; }
.match-gem-1 { background: #e5bd62; }
.match-gem-2 { background: #9b80ad; }
.match-gem-3 { background: #79a990; }
.match-gem-4 { background: #758fbe; }
.match-gem-5 { background: #e49b63; }
.match-gem-empty { background: #cbd6bd; box-shadow: none; }
.match3-status-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #79866f;
  font-size: 12px;
}
.match3-overlay {
  position: absolute;
  inset: 10px;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  border-radius: 12px;
  background: #f7f8eee8;
  text-align: center;
}
.match3-overlay strong {
  font-size: 22px;
  color: #486b4c;
}
.match3-overlay span,
.match3-notice {
  color: #7b896e;
  font-size: 13px;
  text-align: center;
}
.match3-notice {
  min-height: 18px;
  margin: 8px 0 0;
}
@media (max-width: 480px) {
  .match3-board { gap: 4px; padding: 7px; border-radius: 13px; }
  .match3-cell { border-radius: 8px; }
  .match3-overlay { inset: 7px; }
}
</style>
