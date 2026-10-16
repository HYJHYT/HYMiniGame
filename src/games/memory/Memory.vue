<script setup lang="ts">
import { ref, computed, onUnmounted } from "vue";
import { readRecord, saveRecord } from "../../shared/storage";
import GameModeSelector, { type GameMode } from "../../shared/GameModeSelector.vue";
import LevelPicker from "../../shared/LevelPicker.vue";
import { readUnlockedLevel, unlockNextLevel } from "../../shared/levelProgress";
import { MEMORY_LEVELS } from "./levels";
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
const cards = ref<string[]>([]),
  open = ref<number[]>([]),
  matched = ref<number[]>([]),
  moves = ref(0),
  best = ref(readRecord("memory")),
  locked = ref(false),
  playMode = ref<GameMode>("free"),
  currentLevel = ref(1),
  unlockedLevel = ref(readUnlockedLevel("memory", MEMORY_LEVELS.length)),
  pairCount = ref(8);
let timer: ReturnType<typeof setTimeout> | undefined;
// 计算是否已找齐所有配对。
const done = computed(
  () => cards.value.length > 0 && matched.value.length === cards.value.length,
);
// 按当前模式返回应读取的最佳步数纪录。
function readBest(): number {
  return playMode.value === "levels"
    ? readRecord(`memory-level-${currentLevel.value}`)
    : readRecord("memory");
}
// 使用 Fisher–Yates 洗牌并重置本局。
function reset() {
  clearTimeout(timer);
  const faces = symbols.slice(0, pairCount.value);
  cards.value = [...faces, ...faces];
  for (let i = cards.value.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards.value[i], cards.value[j]] = [cards.value[j]!, cards.value[i]!];
  }
  open.value = [];
  matched.value = [];
  moves.value = 0;
  locked.value = false;
}
// 按指定关卡加载配对数量并重置牌局。
function startLevel(level: number): void {
  if (level < 1 || level > unlockedLevel.value || level > MEMORY_LEVELS.length)
    return;
  currentLevel.value = level;
  pairCount.value = MEMORY_LEVELS[level - 1]!;
  best.value = readBest();
  reset();
}
// 切换自由练习或关卡闯关模式。
function changeMode(nextMode: GameMode): void {
  playMode.value = nextMode;
  if (nextMode === "levels") startLevel(unlockedLevel.value);
  else {
    pairCount.value = 8;
    best.value = readBest();
    reset();
  }
}
// 重开当前自由练习或关卡。
function restart(): void {
  if (playMode.value === "levels") startLevel(currentLevel.value);
  else reset();
}
// 进入刚刚解锁的下一关。
function nextLevel(): void {
  if (currentLevel.value < MEMORY_LEVELS.length)
    startLevel(currentLevel.value + 1);
}
// 翻牌后检查配对，不匹配时留出观察时间。
function flip(i: number) {
  if (locked.value || open.value.includes(i) || matched.value.includes(i))
    return;
  open.value.push(i);
  if (open.value.length !== 2) return;
  moves.value++;
  if (cards.value[open.value[0]!] === cards.value[open.value[1]!]) {
    matched.value.push(...open.value);
    open.value = [];
    if (done.value && (!best.value || moves.value < best.value)) {
      best.value = moves.value;
      saveRecord(
        playMode.value === "levels"
          ? `memory-level-${currentLevel.value}`
          : "memory",
        best.value,
      );
    }
    if (done.value && playMode.value === "levels")
      unlockedLevel.value = unlockNextLevel(
        "memory",
        currentLevel.value,
        MEMORY_LEVELS.length,
      );
  } else {
    locked.value = true;
    timer = setTimeout(() => {
      /* 延迟收起不匹配的卡牌。 */ open.value = [];
      locked.value = false;
    }, 850);
  }
}
// 离开页面时清理翻牌定时器。
onUnmounted(() => {
  clearTimeout(timer);
});
reset();
</script>
<template>
  <GameModeSelector
    :model-value="playMode"
    @update:model-value="changeMode"
  />
  <LevelPicker
    v-if="playMode === 'levels'"
    :total="MEMORY_LEVELS.length"
    :unlocked="unlockedLevel"
    :current="currentLevel"
    @select="startLevel"
  />
  <div class="game-status">
    <strong aria-live="polite">{{
      done
        ? playMode === "levels"
          ? `第 ${currentLevel} 关完成！用了 ${moves} 步`
          : `全部配对成功！用了 ${moves} 步`
        : `${moves} 步 · 已配对 ${matched.length / 2} / ${pairCount}`
    }}</strong
    ><div class="memory-actions">
      <el-button @click="restart">重新开始</el-button>
      <el-button
        v-if="playMode === 'levels' && done && currentLevel < MEMORY_LEVELS.length"
        type="primary"
        @click="nextLevel"
        >下一关</el-button
      >
    </div>
  </div>
  <div
    class="memory-board"
    :style="{ '--memory-columns': pairCount <= 8 ? 4 : 6 }"
  >
    <button
      v-for="(card, i) in cards"
      :key="i"
      :class="{
        revealed: open.includes(i) || matched.includes(i),
        matched: matched.includes(i),
      }"
      :disabled="locked || matched.includes(i) || open.includes(i)"
      :aria-label="
        open.includes(i) || matched.includes(i) ? card : `翻开第 ${i + 1} 张牌`
      "
      @click="flip(i)"
    >
      {{ open.includes(i) || matched.includes(i) ? card : "✦" }}
    </button>
  </div>
  <p class="game-note">
    {{ playMode === "levels" ? `第 ${currentLevel} 关最佳` : "最佳纪录" }}：{{ best ? `${best} 步` : "等你来创造" }}
    <span v-if="playMode === 'levels' && done && currentLevel === MEMORY_LEVELS.length"> · 全部关卡完成！</span>
  </p>
</template>
