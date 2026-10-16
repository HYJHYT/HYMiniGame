<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import { ElRadioGroup, ElRadioButton } from "element-plus";
import { createGame, reveal, toggleFlag } from "./engine";
import GameModeSelector, { type GameMode } from "../../shared/GameModeSelector.vue";
import LevelPicker from "../../shared/LevelPicker.vue";
import { readUnlockedLevel, unlockNextLevel } from "../../shared/levelProgress";
import { MINE_LEVELS } from "./levels";
const playMode = ref<GameMode>("free"),
  currentLevel = ref(1),
  unlockedLevel = ref(readUnlockedLevel("mines", MINE_LEVELS.length)),
  game = ref(createGame()),
  toolMode = ref("reveal"),
  seconds = ref(0);
let start = 0,
  timer: ReturnType<typeof setInterval> | undefined;
// 由实际旗子数量计算剩余可用旗子。
const flags = computed(
  () => game.value.mineCount - game.value.cells.filter((cell) => cell.flag).length,
);
// 终局锁定所有操作。
const done = computed(
  () => game.value.status === "won" || game.value.status === "lost",
);
// 仅在第一次实际翻开时启动计时，终局记录最终经过秒数。
function open(index: number): void {
  const previous = game.value;
  game.value = reveal(game.value, index);
  if (previous === game.value) return;
  if (previous.status === "ready") start = performance.now();
  seconds.value = Math.floor((performance.now() - start) / 1000);
  if (game.value.status === "won" && playMode.value === "levels")
    unlockedLevel.value = unlockNextLevel(
      "mines",
      currentLevel.value,
      MINE_LEVELS.length,
    );
}
// 鼠标左键或触屏按当前工具执行操作。
function click(index: number): void {
  if (toolMode.value === "flag") flag(index);
  else open(index);
}
// 鼠标右键直接插旗，不受当前触屏工具影响。
function flag(index: number): void {
  game.value = toggleFlag(game.value, index);
}
// 清空当前局的计时起点和显示时间。
function resetClock(): void {
  seconds.value = 0;
  start = 0;
}
// 按指定关卡建立棋盘并清空工具与计时状态。
function startLevel(level: number): void {
  if (level < 1 || level > unlockedLevel.value || level > MINE_LEVELS.length)
    return;
  currentLevel.value = level;
  const config = MINE_LEVELS[level - 1]!;
  game.value = createGame(config.size, config.mineCount);
  toolMode.value = "reveal";
  resetClock();
}
// 切换自由练习或关卡闯关，并载入对应棋盘。
function changeMode(nextMode: GameMode): void {
  playMode.value = nextMode;
  if (nextMode === "levels") startLevel(unlockedLevel.value);
  else reset();
}
// 清空当前棋盘并保留关卡模式中的关卡与进度。
function reset(): void {
  if (playMode.value === "levels") {
    startLevel(currentLevel.value);
    return;
  }
  game.value = createGame();
  toolMode.value = "reveal";
  resetClock();
}
// 进入刚刚解锁的下一关。
function nextLevel(): void {
  if (currentLevel.value < MINE_LEVELS.length)
    startLevel(currentLevel.value + 1);
}
// 显示雷、错误旗子或邻雷数字，终局展示全部雷。
function symbol(index: number): string {
  const cell = game.value.cells[index];
  if (done.value && cell.mine) return "✹";
  if (game.value.status === "lost" && cell.flag && !cell.mine) return "×";
  if (cell.flag) return "⚑";
  return cell.open && cell.adjacent ? String(cell.adjacent) : "";
}
// 读屏标签不会泄露未翻开格子的雷分布。
function label(index: number): string {
  const cell = game.value.cells[index];
  return `${Math.floor(index / game.value.size) + 1} 行 ${(index % game.value.size) + 1} 列，${cell.flag ? "已插旗" : cell.open ? (cell.mine ? "地雷" : `周围 ${cell.adjacent} 颗雷`) : "未翻开"}`;
}
// 按实际经过时间刷新计时，后台节流不影响统计。
onMounted(() => {
  timer = setInterval(() => {
    if (game.value.status === "playing")
      seconds.value = Math.floor((performance.now() - start) / 1000);
  }, 200);
});
// 离开游戏时释放刷新时钟。
onUnmounted(() => clearInterval(timer));
</script>
<template>
  <GameModeSelector
    :model-value="playMode"
    @update:model-value="changeMode"
  />
  <LevelPicker
    v-if="playMode === 'levels'"
    :total="MINE_LEVELS.length"
    :unlocked="unlockedLevel"
    :current="currentLevel"
    @select="startLevel"
  />
  <div class="game-status">
    <strong aria-live="polite">{{
      game.status === "won"
        ? playMode === "levels"
          ? `第 ${currentLevel} 关排雷成功！`
          : "排雷成功！"
        : game.status === "lost"
          ? "踩到地雷了，再试一次"
          : playMode === "levels"
            ? `第 ${currentLevel} 关 · ${game.size} × ${game.size}`
            : `扫雷 · ${game.size} × ${game.size}`
    }}</strong
    ><div class="mines-status-actions">
      <el-button @click="reset">重新开始</el-button>
      <el-button
        v-if="playMode === 'levels' && game.status === 'won' && currentLevel < MINE_LEVELS.length"
        type="primary"
        @click="nextLevel"
        >下一关</el-button
      >
    </div>
  </div>
  <div class="mines-info">
    <span>⚑ 剩余旗子 {{ flags }}</span
    ><span>{{ seconds }} 秒</span>
  </div>
  <el-radio-group v-model="toolMode" aria-label="扫雷操作"
    ><el-radio-button value="reveal">翻开</el-radio-button
    ><el-radio-button value="flag">插旗</el-radio-button></el-radio-group
  >
  <div
    class="mines-board"
    :style="{ '--mines-size': game.size }"
    role="group"
    aria-label="扫雷棋盘"
  >
    <button
      v-for="(cell, i) in game.cells"
      :key="i"
      :class="{
        open: cell.open,
        flagged: cell.flag,
        exploded: game.exploded === i,
      }"
      :data-number="cell.adjacent"
      :disabled="done || cell.open"
      :aria-label="label(i)"
      @click="click(i)"
      @contextmenu.prevent="flag(i)"
    >
      {{ symbol(i) }}
    </button>
  </div>
  <p class="game-note">
    <span v-if="playMode === 'levels' && game.status === 'won' && currentLevel === MINE_LEVELS.length">全部关卡完成！ · </span>
    {{ game.mineCount }} 颗雷 · 首次翻开及周边安全<br />电脑右键插旗，手机切换上方工具 ·
    翻开所有安全格获胜
  </p>
</template>
<style scoped>
.mines-info {
  display: flex;
  justify-content: space-between;
  color: #728269;
  font-size: 13px;
  margin-bottom: 18px;
}
.mines-board {
  display: grid;
  grid-template-columns: repeat(var(--mines-size), minmax(0, 1fr));
  gap: 3px;
  padding: 8px;
  max-width: 440px;
  margin: 20px auto;
  background: #dce4cf;
  border-radius: 10px;
}
.mines-board button {
  aspect-ratio: 1;
  min-width: 0;
  padding: 0;
  border: 1px solid #a2b38f;
  border-radius: 4px;
  background: #93ab7d;
  box-shadow: inset 1px 2px #d7e1c9;
  color: #243e32;
  font-weight: 800;
  font-size: clamp(15px, 3vw, 23px);
}
.mines-board .open {
  background: #f0f3e7;
  border-color: #d0dac2;
  box-shadow: none;
}
.mines-board .flagged {
  color: #b76534;
}
.mines-board .exploded {
  background: #e3a293;
}
.mines-board .open[data-number="1"] {
  color: #3871a0;
}
.mines-board .open[data-number="2"] {
  color: #447c46;
}
.mines-board .open[data-number="3"] {
  color: #bd5b43;
}
.mines-status-actions {
  display: flex;
  gap: 6px;
}
</style>
