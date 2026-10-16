<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import {
  generate,
  createTiles,
  combine,
  solve,
  explanation,
  display,
  symbol,
  isWon,
  type Tile,
  type Operator,
} from "./engine";
import GameModeSelector, {
  type GameMode,
} from "../../shared/GameModeSelector.vue";
import LevelPicker from "../../shared/LevelPicker.vue";
import { readUnlockedLevel, unlockNextLevel } from "../../shared/levelProgress";
import { TWENTY_FOUR_LEVELS } from "./levels";
const playMode = ref<GameMode>("free"),
  currentLevel = ref(1),
  unlockedLevel = ref(
    readUnlockedLevel("twentyfour", TWENTY_FOUR_LEVELS.length),
  ),
  numbers = ref(generate()),
  tiles = ref(createTiles(numbers.value)),
  selected = ref<number[]>([]),
  history = ref<Tile[][]>([]);
const assisted = ref(false),
  seconds = ref(0),
  message = ref(""),
  answer = ref<string[]>([]),
  started = ref(false);
let start = 0,
  timer: ReturnType<typeof setInterval> | undefined;
// 以精确数值判断完成，不允许只用部分数字提前获胜。
const won = computed(() => isWon(tiles.value));
// 根据当前玩法显示自由练习或关卡进度。
const statusText = computed(() =>
  won.value
    ? playMode.value === "levels"
      ? `第 ${currentLevel.value} 关完成！`
      : assisted.value
        ? "辅助完成！"
        : "独立完成！"
    : playMode.value === "levels"
      ? `24 点 · 第 ${currentLevel.value} 关 · ${seconds.value} 秒`
      : `24 点 · ${seconds.value} 秒`,
);
// 两个选定数字按点击顺序显示，减除运算的顺序清晰可见。
const selection = computed(() =>
  selected.value.map((i) => display(tiles.value[i].value)).join(" → "),
);
// 首次选牌或求助开始计时。
function begin(): void {
  if (!started.value) {
    started.value = true;
    start = performance.now();
  }
}
// 选两张不同的牌；第三次选牌替换已有选择。
function select(index: number): void {
  if (won.value) return;
  begin();
  message.value = "";
  if (selected.value.includes(index))
    selected.value = selected.value.filter((i) => i !== index);
  else
    selected.value =
      selected.value.length < 2 ? [...selected.value, index] : [index];
}
// 合并前保存快照，失败的除零操作不消耗数字和撤销次数。
function operate(operator: Operator): void {
  if (selected.value.length !== 2 || won.value) return;
  const next = combine(tiles.value, {
    first: selected.value[0],
    second: selected.value[1],
    operator,
  });
  if (!next) {
    message.value = "不能除以零，请交换顺序或选择其他运算。";
    return;
  }
  history.value.push(tiles.value);
  tiles.value = next;
  selected.value = [];
  answer.value = [];
  seconds.value = Math.floor((performance.now() - start) / 1000);
  message.value =
    tiles.value.length === 1 && !won.value
      ? "结果不是 24，可以撤销或重置本题。"
      : "";
  if (won.value && playMode.value === "levels")
    unlockedLevel.value = unlockNextLevel(
      "twentyfour",
      currentLevel.value,
      TWENTY_FOUR_LEVELS.length,
    );
}
// 撤销仅恢复数字快照，提示使用记录与计时继续保留。
function undo(): void {
  const previous = history.value.pop();
  if (!previous) return;
  tiles.value = previous;
  selected.value = [];
  message.value = "";
  answer.value = [];
}
// 重置同一题保留辅助标记，避免看过答案后被标成独立完成。
function reset(): void {
  tiles.value = createTiles(numbers.value);
  selected.value = [];
  history.value = [];
  answer.value = [];
  message.value = "";
  seconds.value = 0;
  started.value = false;
}
// 换题才清除辅助标记，并避开与上题相同的数字组合。
function next(): void {
  numbers.value = generate(numbers.value);
  assisted.value = false;
  reset();
}
// 载入已解锁的固定数字题，并清空上一题的操作状态。
function startLevel(level: number): void {
  if (
    level < 1 ||
    level > unlockedLevel.value ||
    level > TWENTY_FOUR_LEVELS.length
  )
    return;
  currentLevel.value = level;
  numbers.value = [...TWENTY_FOUR_LEVELS[level - 1]!.numbers];
  assisted.value = false;
  reset();
}
// 切换自由练习或关卡模式，并载入相应题目。
function changeMode(nextMode: GameMode): void {
  playMode.value = nextMode;
  if (nextMode === "levels") startLevel(unlockedLevel.value);
  else {
    numbers.value = generate();
    assisted.value = false;
    reset();
  }
}
// 进入刚解锁的下一道固定题目。
function nextLevel(): void {
  if (currentLevel.value < TWENTY_FOUR_LEVELS.length)
    startLevel(currentLevel.value + 1);
}
// 提示基于当前局面，已无解时明确要求撤销，不自动代做。
function hint(): void {
  if (won.value) return;
  begin();
  assisted.value = true;
  answer.value = [];
  const steps = solve(tiles.value);
  if (!steps?.length) {
    message.value = "当前组合已无解，请撤销一步或重置本题。";
    return;
  }
  const step = steps[0];
  selected.value = [step.first, step.second];
  message.value = `下一步：${display(tiles.value[step.first].value)} ${symbol(step.operator)} ${display(tiles.value[step.second].value)}。点击对应运算符执行。`;
}
// 完整解法始终从原题出发展示，不受当前错误步骤影响。
function reveal(): void {
  begin();
  assisted.value = true;
  answer.value = explanation(createTiles(numbers.value)) || [];
  message.value = "这是原题的一种解法，可重置本题后尝试。";
}
// 显示实际用时，完成后停止更新。
onMounted(() => {
  timer = setInterval(() => {
    if (started.value && !won.value)
      seconds.value = Math.floor((performance.now() - start) / 1000);
  }, 200);
});
// 卸载时释放计时器。
onUnmounted(() => clearInterval(timer));
</script>
<template>
  <GameModeSelector
    :model-value="playMode"
    @update:model-value="changeMode"
  />
  <LevelPicker
    v-if="playMode === 'levels'"
    :total="TWENTY_FOUR_LEVELS.length"
    :unlocked="unlockedLevel"
    :current="currentLevel"
    @select="startLevel"
  />
  <div class="game-status">
    <strong aria-live="polite">{{ statusText }}</strong>
    <div class="twenty-status-actions">
      <el-button v-if="playMode === 'free'" @click="next">换一题</el-button>
      <el-button v-else @click="reset">重试本关</el-button>
      <el-button
        v-if="playMode === 'levels' && won && currentLevel < TWENTY_FOUR_LEVELS.length"
        type="primary"
        @click="nextLevel"
        >下一关</el-button
      >
    </div>
  </div>
  <div class="twenty-original">
    <span>{{
      playMode === "levels"
        ? TWENTY_FOUR_LEVELS[currentLevel - 1]!.title
        : "本题数字"
    }}</span><b v-for="(n, i) in numbers" :key="i">{{ n }}</b>
  </div>
  <div class="twenty-tiles" role="group" aria-label="可用数字">
    <button
      v-for="(tile, i) in tiles"
      :key="`${history.length}-${i}`"
      :disabled="won"
      :class="{ chosen: selected.includes(i) }"
      :aria-label="`第 ${i + 1} 张，${display(tile.value)}`"
      :aria-pressed="selected.includes(i)"
      @click="select(i)"
    >
      <small>{{
        selected.includes(i) ? `第 ${selected.indexOf(i) + 1} 个` : "选择数字"
      }}</small
      ><strong>{{ display(tile.value) }}</strong
      ><span>{{ tile.expression }}</span>
    </button>
  </div>
  <p class="game-note">
    {{ selected.length ? `选中顺序：${selection}` : "先选两个数字，再选运算符"
    }}<br />{{
      won
        ? `用时 ${seconds} 秒`
        : assisted
          ? "本题已使用辅助"
          : "每张数字恰好用一次，最终得到 24"
    }}
  </p>
  <div class="twenty-operators">
    <el-button
      v-for="op in ['+', '-', '*', '/'] as Operator[]"
      :key="op"
      :aria-label="`运算 ${symbol(op)}`"
      :disabled="selected.length !== 2 || won"
      @click="operate(op)"
      >{{ symbol(op) }}</el-button
    ><el-button
      :disabled="selected.length !== 2 || won"
      @click="selected = [...selected].reverse()"
      >交换顺序</el-button
    >
  </div>
  <p v-if="message" class="game-note" role="status">{{ message }}</p>
  <div class="game-actions twenty-actions">
    <el-button :disabled="!history.length" @click="undo">撤销</el-button
    ><el-button @click="reset">重置本题</el-button
    ><el-button :disabled="won" @click="hint">提示下一步</el-button
    ><el-button :disabled="won" @click="reveal">查看解法</el-button>
  </div>
  <ol v-if="answer.length" class="twenty-answer" aria-label="原题解法">
    <li v-for="(line, i) in answer" :key="i">{{ line }}</li>
  </ol>
  <p class="game-note">
    {{
      playMode === "levels"
        ? currentLevel === TWENTY_FOUR_LEVELS.length && won
          ? "全部关卡完成！ · "
          : "解出本题即可解锁下一关。 · "
        : "数字范围 1—13，每题保证有解。 · "
    }}<br />减法和除法按选中顺序计算，中间结果可以是负数或分数。
  </p>
</template>
<style scoped>
.twenty-original {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  margin: 24px 0;
  color: #7a866c;
  font-size: 13px;
}
.twenty-original b {
  font-size: 22px;
  color: #486647;
}
.twenty-tiles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  max-width: 460px;
  margin: auto;
}
.twenty-tiles button {
  min-width: 0;
  min-height: 140px;
  border: 2px solid #dbe3ce;
  background: #f0f2e6;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 9px;
  padding: 12px;
  color: #426441;
}
.twenty-tiles .chosen {
  border-color: #658b51;
  background: #e0ebcc;
}
.twenty-tiles strong {
  font-size: clamp(28px, 5vw, 42px);
  overflow-wrap: anywhere;
  max-width: 100%;
}
.twenty-tiles small {
  font-size: 11px;
  color: #849070;
}
.twenty-tiles span {
  font-size: 12px;
  overflow-wrap: anywhere;
  max-width: 100%;
  line-height: 1.5;
}
.twenty-operators {
  display: flex;
  justify-content: center;
  gap: 6px;
  flex-wrap: wrap;
}
.twenty-operators .el-button {
  margin: 0;
  font-size: 20px;
}
.twenty-operators .el-button:last-child {
  font-size: 13px;
}
.twenty-actions {
  flex-wrap: wrap;
  gap: 8px;
}
.twenty-status-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}
.twenty-status-actions .el-button {
  margin: 0;
}
.twenty-actions .el-button {
  margin: 0;
}
.twenty-answer {
  background: #eff2e4;
  border-radius: 10px;
  padding: 20px 20px 20px 42px;
  font-size: 14px;
  color: #526d47;
  line-height: 2;
  overflow-wrap: anywhere;
}
</style>
