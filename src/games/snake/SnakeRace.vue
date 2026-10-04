<script setup lang="ts">
import { computed, shallowReactive, ref, onMounted, onUnmounted } from "vue";
import {
  createRace,
  stepRace,
  raceResult,
  validDirection,
  raceWon,
} from "./raceEngine";
import { chooseRaceDirection } from "./raceAi";
import { createRaceClock, nextRaceEvent } from "./raceClock";
import type { Point } from "./engine";
import { createPowerRace, advancePower, type PowerRace } from "./powerRace";
import {
  LEVEL_COUNT,
  createLevel,
  readCompleted,
  completeLevel,
} from "./levels";
const props = defineProps<{ power?: boolean }>();
const completed = ref(readCompleted(props.power));
const level = ref(Math.min(completed.value + 1, LEVEL_COUNT));
const config = shallowReactive(createLevel(level.value));
// 仅真正完成胜利的对局显示下一关入口。
const won = computed(
  () =>
    status.value === "done" &&
    raceWon(state.value.snakes, elapsed.value >= config.durationMs),
);
// 障碍格索引在每次重新生成地图时更新。
const obstacles = computed(
  () => new Set(config.obstacles.map((p) => p.y * config.size + p.x)),
);
const powerState = ref<PowerRace | null>(
  props.power ? createPowerRace(config) : null,
);
const state = ref(powerState.value?.race ?? createRace(config));
const status = ref<"ready" | "running" | "paused" | "done">("ready");
const elapsed = ref(0),
  next = ref<Point>({ ...config.snakes[0].direction });
let timer: ReturnType<typeof setInterval> | undefined;
let lastTime = 0;
let clock = createRaceClock(config);
// 显示剩余整秒，不把暂停时间计入比赛。
const seconds = computed(() =>
  Math.max(0, Math.ceil((config.durationMs - elapsed.value) / 1000)),
);
// 将所有蛇渲染到同一个棋盘，死亡蛇没有身体。
const cells = computed(() => {
  const result = new Map<
    number,
    { computer: boolean; head: boolean; id: string }
  >();
  for (const snake of state.value.snakes)
    if (snake.alive)
      snake.body.forEach((p, i) => {
        // 记录归属与蛇头，供界面统一着色。
        result.set(p.y * config.size + p.x, {
          computer: snake.computer,
          head: i === 0,
          id: snake.id,
        });
      });
  return result;
});
// 玩家输入只更新下一帧方向，不允许直接掉头。
function turn(x: number, y: number): void {
  const player = state.value.snakes.find((snake) => !snake.computer)!;
  if (player.alive && validDirection({ x, y }, player.direction))
    next.value = { x, y };
}
// 按独立移动期限顺序推进双方，同一时刻的移动统一判碰撞。
function frame(): void {
  if (status.value !== "running") return;
  const now = performance.now(),
    delta = Math.min(now - lastTime, config.durationMs - elapsed.value);
  lastTime = now;
  elapsed.value += delta;
  if (powerState.value) {
    powerState.value.race = state.value;
    advancePower(powerState.value, config, elapsed.value, next.value);
    state.value = powerState.value.race;
  }
  while (!props.power && !state.value.result) {
    const movingIds = nextRaceEvent(clock, state.value.snakes, elapsed.value);
    if (!movingIds) break;
    const directions: Record<string, Point> = {};
    for (const snake of state.value.snakes)
      if (snake.alive && movingIds.has(snake.id))
        directions[snake.id] = snake.computer
          ? chooseRaceDirection(state.value, snake, config)
          : next.value;
    state.value = stepRace(state.value, config, directions, movingIds);
  }
  if (!state.value.result && elapsed.value >= config.durationMs)
    state.value = {
      ...state.value,
      result: raceResult(state.value.snakes, true),
    };
  if (state.value.result) {
    status.value = "done";
    completed.value = completeLevel(
      completed.value,
      level.value,
      raceWon(state.value.snakes, elapsed.value >= config.durationMs),
      props.power,
    );
  }
}
// 重试时重新生成障碍布局，并清除计时与输入。
function reset(): void {
  Object.assign(config, createLevel(level.value, config.obstacles));
  powerState.value = props.power ? createPowerRace(config) : null;
  state.value = powerState.value?.race ?? createRace(config);
  status.value = "ready";
  elapsed.value = 0;
  clock = createRaceClock(config);
  next.value = { ...config.snakes[0].direction };
}
// 根据对局有效时间显示效果，暂停时剩余秒数也随之冻结。
function effectLabel(id: string): string {
  const effect = powerState.value?.effects[id];
  if (!effect) return "";
  const labels: string[] = [];
  if (effect.boostUntil > elapsed.value)
    labels.push(
      `⚡ ${((effect.boostUntil - elapsed.value) / 1000).toFixed(1)}s`,
    );
  if (effect.freezeUntil > elapsed.value)
    labels.push(
      `❄ ${((effect.freezeUntil - elapsed.value) / 1000).toFixed(1)}s`,
    );
  else if (effect.immuneUntil > elapsed.value) labels.push("免冻");
  return labels.join(" · ");
}
// 为冻结身体和加速蛇头提供独立样式。
function effected(index: number, kind: "freeze" | "boost"): boolean {
  const cell = cells.value.get(index);
  if (!cell || !powerState.value) return false;
  const effect = powerState.value.effects[cell.id];
  return kind === "freeze"
    ? effect.freezeUntil > elapsed.value
    : cell.head && effect.boostUntil > elapsed.value;
}
// 用图标区分两种道具，普通食物保持原显示。
function itemIcon(index: number): string {
  const item = powerState.value?.item;
  return item && index === item.y * config.size + item.x
    ? item.kind === "speed"
      ? "⚡"
      : "❄"
    : "";
}
// 只允许进入已解锁关卡，切换后生成新地图并等待开始。
function selectLevel(value: number): void {
  if (
    value < 1 ||
    value > Math.min(completed.value + 1, LEVEL_COUNT) ||
    status.value === "running"
  )
    return;
  level.value = value;
  reset();
}
// 胜利后进入下一关，第十关通关后保留重试入口。
function nextLevel(): void {
  if (won.value && level.value < LEVEL_COUNT) selectLevel(level.value + 1);
}
// 暂停前同步已经经过的比赛时间，恢复时重新记录时间基准。
function toggle(): void {
  if (status.value === "running") {
    frame();
    if (!state.value.result) status.value = "paused";
    return;
  }
  if (status.value === "done") reset();
  lastTime = performance.now();
  status.value = "running";
}
// 使用棋盘与方向按钮之外的键盘快捷键控制整局。
function keydown(event: KeyboardEvent): void {
  if ((event.target as HTMLElement)?.closest("input,textarea,select")) return;
  const keys: Record<string, Point> = {
    ArrowUp: { x: 0, y: -1 },
    w: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
    s: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 },
    a: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    d: { x: 1, y: 0 },
  };
  const direction = keys[event.key];
  if (direction) {
    event.preventDefault();
    turn(direction.x, direction.y);
  } else if (event.code === "Space") {
    event.preventDefault();
    if (!event.repeat) toggle();
  }
}
// 页面进入后台时暂停双方，防止用户看不到棋盘时继续比赛。
function hide(): void {
  if (document.hidden && status.value === "running") toggle();
}
// 注册统一时钟与输入监听，不为每条蛇创建单独定时器。
onMounted(() => {
  timer = setInterval(frame, 30);
  window.addEventListener("keydown", keydown);
  document.addEventListener("visibilitychange", hide);
});
// 离开或切换模式时销毁时钟及监听。
onUnmounted(() => {
  clearInterval(timer);
  window.removeEventListener("keydown", keydown);
  document.removeEventListener("visibilitychange", hide);
});
</script>
<template>
  <div class="level-picker" role="group" aria-label="选择关卡">
    <el-button
      v-for="n in LEVEL_COUNT"
      :key="n"
      :type="n === level ? 'primary' : 'default'"
      :disabled="
        n > Math.min(completed + 1, LEVEL_COUNT) || status === 'running'
      "
      :aria-label="`第 ${n} 关${n > completed + 1 ? '，未解锁' : ''}`"
      @click="selectLevel(n)"
      >{{ n }}{{ n <= completed ? " ✓" : "" }}</el-button
    >
  </div>
  <p class="level-info">
    第 {{ level }} / {{ LEVEL_COUNT }} 关 · {{ config.obstacles.length }} 格障碍
    · {{ config.snakes.length - 1 }} 条电脑蛇<span v-if="level === 10">
      · 电脑围堵</span
    ><br />每次重试重新生成障碍<span v-if="completed === 10">
      · 十关已全部通关！</span
    >
  </p>
  <div class="game-status">
    <strong
      >{{ power ? "道具闯关" : "同盘闯关" }}
      <span class="muted"
        >剩余 <span data-testid="race-seconds">{{ seconds }}</span> 秒</span
      ></strong
    ><el-button @click="reset">重新开始</el-button>
  </div>
  <div class="race-scores">
    <span
      v-for="snake in state.snakes"
      :key="snake.id"
      :class="{ computer: snake.computer, dead: !snake.alive }"
      ><i></i>{{ snake.name }} <b>{{ snake.score }}</b
      ><small v-if="!snake.alive">已死亡</small
      ><small v-else-if="power">{{ effectLabel(snake.id) }}</small></span
    >
  </div>
  <div
    class="snake-board race-board"
    :style="{ gridTemplateColumns: `repeat(${config.size},1fr)` }"
    tabindex="0"
    aria-label="人机同盘贪吃蛇，绿色为玩家，蓝色为电脑"
  >
    <span
      v-for="i in config.size * config.size"
      :key="i"
      :data-snake="cells.get(i - 1)?.id"
      :class="{
        body: cells.has(i - 1),
        head: cells.get(i - 1)?.head,
        computer: cells.get(i - 1)?.computer,
        obstacle: obstacles.has(i - 1),
        frozen: effected(i - 1, 'freeze'),
        boosted: effected(i - 1, 'boost'),
        poweritem: !!itemIcon(i - 1),
        food: state.food && i - 1 === state.food.y * config.size + state.food.x,
      }"
      >{{ itemIcon(i - 1) }}</span
    >
    <div v-if="status !== 'running'" class="snake-overlay" aria-live="polite">
      <strong>{{
        status === "done"
          ? state.result
          : status === "paused"
            ? "双方已暂停"
            : "准备同盘开赛"
      }}</strong>
      <p v-if="status === 'done'">
        {{
          state.snakes
            .map((snake) => `${snake.name} ${snake.score} 分`)
            .join(" · ")
        }}
      </p>
      <el-button
        v-if="won && level < LEVEL_COUNT"
        type="primary"
        @click="nextLevel"
        >下一关</el-button
      >
      <p v-if="won && level === LEVEL_COUNT">恭喜，十关全部通关！</p>
      <el-button type="primary" @click="toggle">{{
        status === "paused"
          ? "继续比赛"
          : status === "done"
            ? "重试本关"
            : "开始比赛"
      }}</el-button>
    </div>
  </div>
  <div class="game-actions">
    <el-button
      :disabled="status === 'ready' || status === 'done'"
      @click="toggle"
      >{{ status === "paused" ? "继续" : "暂停" }}</el-button
    ><el-button aria-label="向左" @click="turn(-1, 0)">←</el-button
    ><el-button aria-label="向上" @click="turn(0, -1)">↑</el-button
    ><el-button aria-label="向下" @click="turn(0, 1)">↓</el-button
    ><el-button aria-label="向右" @click="turn(1, 0)">→</el-button>
  </div>
  <p class="game-note">
    <template v-if="power"
      >⚡ 加速 30% 持续 3 秒 · ❄ 冰冻其他蛇 1 秒<br />拾取立即生效，解冻后免冻 2
      秒；冻结身体仍会撞死蛇。<br
    /></template>
    电脑速度为你的
    {{ Math.round((config.tickMs / config.computerTickMs) * 100) }}%<br />
    方向键 / WASD 移动 · 空格暂停 · 吃食物 +10 分<br />玩家死亡判负，电脑全灭判胜；同时死亡玩家判负。<br />超时比较存活蛇得分，同分为平局；死亡蛇身立即消失。
  </p>
  <p v-if="powerState" class="game-note" role="status">
    {{ powerState.notice }}
  </p>
</template>
<style scoped>
.race-board > span.poweritem {
  display: grid;
  place-items: center;
  color: #147a97;
  background: #fff0b1;
  border-radius: 4px;
  font-size: clamp(10px, 2vw, 17px);
  line-height: 1;
}
.race-board > span.body.frozen {
  background: #a9e4ee;
  box-shadow: inset 0 0 0 1px #43a6c1;
}
.race-board > span.head.boosted::after {
  content: "⚡";
  color: #fff493;
  font-size: 12px;
}
.level-picker {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 7px;
  margin-bottom: 10px;
}
.level-picker .el-button {
  margin: 0;
  padding: 8px 5px;
  min-width: 0;
}
.level-info {
  font-size: 12px;
  line-height: 1.8;
  color: #718368;
  text-align: center;
  margin: 0 0 18px;
}
.race-board > span.obstacle {
  background: repeating-linear-gradient(
    135deg,
    #6b7169,
    #6b7169 3px,
    #82877e 3px,
    #82877e 6px
  );
  border: 1px solid #515a4f;
  border-radius: 2px;
}
.race-scores {
  display: flex;
  justify-content: center;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 15px;
  font-size: 13px;
}
.race-scores > span {
  display: flex;
  align-items: center;
  gap: 7px;
}
.race-scores i {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  background: #2d553e;
}
.race-scores .computer i {
  background: #477aa5;
}
.race-scores .dead {
  opacity: 0.5;
}
.race-scores small {
  font-size: 10px;
}
.race-board .body.computer {
  background: #739cc0;
}
.race-board .head.computer {
  background: #365e89;
}
.race-board .head::after {
  content: "••";
  display: block;
  color: white;
  font-size: 8px;
  line-height: 1;
  text-align: center;
}
.snake-overlay {
  padding: 16px;
  text-align: center;
}
.snake-overlay strong {
  font-size: 20px;
}
.snake-overlay p {
  font-size: 12px;
  margin: 0;
}
</style>
