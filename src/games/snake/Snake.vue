<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import { advance, foodFor, type Point } from "./engine";
import { readRecord, saveRecord } from "../../shared/storage";
const size = 20,
  snake = ref<Point[]>([]),
  food = ref<Point | null>(null),
  direction = ref<Point>({ x: 1, y: 0 }),
  next = ref<Point>({ x: 1, y: 0 }),
  status = ref("ready"),
  points = ref(0),
  best = ref(readRecord("snake"));
let timer: ReturnType<typeof setInterval> | undefined;
// 构建格点索引，避免渲染时重复搜索蛇身。
const occupied = computed(
  () => new Set(snake.value.map((p) => p.y * size + p.x)),
);
// 重置游戏，等待用户开始。
function reset() {
  snake.value = [
    { x: 8, y: 10 },
    { x: 7, y: 10 },
    { x: 6, y: 10 },
  ];
  direction.value = { x: 1, y: 0 };
  next.value = { x: 1, y: 0 };
  food.value = foodFor(snake.value, size);
  points.value = 0;
  status.value = "ready";
}
// 防止反向移动，方向在下一帧生效。
function turn(x: number, y: number) {
  if (x === -direction.value.x && y === -direction.value.y) return;
  next.value = { x, y };
}
// 推进游戏并同步本地最高分。
function tick() {
  if (status.value !== "running") return;
  direction.value = next.value;
  const step = advance(snake.value, direction.value, food.value, size);
  if (step.dead) {
    status.value = "dead";
    return;
  }
  snake.value = step.snake;
  if (step.ate) {
    points.value += 10;
    if (points.value > best.value) {
      best.value = points.value;
      saveRecord("snake", best.value);
    }
    food.value = foodFor(snake.value, size);
    if (!food.value) status.value = "won";
  }
}
// 切换开始与暂停，结束后开始新一局。
function toggle() {
  if (status.value === "dead" || status.value === "won") reset();
  status.value = status.value === "running" ? "paused" : "running";
}
// 处理键盘方向输入及空格暂停。
function keydown(e: KeyboardEvent) {
  if ((e.target as HTMLElement)?.closest("input,textarea,select")) return;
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
  const point = keys[e.key];
  if (point) {
    e.preventDefault();
    turn(point.x, point.y);
  } else if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) toggle();
  }
}
// 切换到后台时自动暂停。
function hide() {
  if (document.hidden && status.value === "running") status.value = "paused";
}
// 挂载时启动统一游戏时钟并监听输入。
onMounted(() => {
  timer = setInterval(tick, 150);
  window.addEventListener("keydown", keydown);
  document.addEventListener("visibilitychange", hide);
});
// 卸载时释放时钟与全局监听器。
onUnmounted(() => {
  clearInterval(timer);
  window.removeEventListener("keydown", keydown);
  document.removeEventListener("visibilitychange", hide);
});
reset();
</script>
<template>
  <div class="game-status">
    <strong
      >得分 {{ points }} <span class="muted">/ 最高 {{ best }}</span></strong
    ><el-button @click="reset">重新开始</el-button>
  </div>
  <div
    class="snake-board"
    tabindex="0"
    aria-label="贪吃蛇游戏区，方向键移动，空格开始或暂停"
  >
    <span
      v-for="i in size * size"
      :key="i"
      :class="{
        body: occupied.has(i - 1),
        head: i - 1 === snake[0]!.y * size + snake[0]!.x,
        food: food && i - 1 === food.y * size + food.x,
      }"
    ></span>
    <div v-if="status !== 'running'" class="snake-overlay">
      <strong>{{
        {
          ready: "准备好了吗？",
          paused: "休息一下",
          dead: "再来一局吧！",
          won: "完美通关！",
        }[status]
      }}</strong
      ><el-button type="primary" @click="toggle">{{
        status === "paused" ? "继续游戏" : "开始游戏"
      }}</el-button>
    </div>
  </div>
  <div class="game-actions">
    <el-button
      :disabled="status !== 'running' && status !== 'paused'"
      @click="toggle"
      >{{ status === "paused" ? "继续" : "暂停" }}</el-button
    ><el-button aria-label="向左" @click="turn(-1, 0)">←</el-button
    ><el-button aria-label="向上" @click="turn(0, -1)">↑</el-button
    ><el-button aria-label="向下" @click="turn(0, 1)">↓</el-button
    ><el-button aria-label="向右" @click="turn(1, 0)">→</el-button>
  </div>
  <p class="game-note">方向键 / WASD 移动 · 空格暂停 · 也可点击方向按钮</p>
</template>
