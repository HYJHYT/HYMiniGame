<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import {
  createGame,
  shift,
  rotate,
  descend,
  hardDrop,
  blocks,
  landing,
  level,
  gravityMs,
  SHAPES,
  type TetrisState,
} from "./engine";
import { readRecord, saveRecord } from "../../shared/storage";
const game = ref(createGame()),
  phase = ref<"ready" | "running" | "paused" | "over">("ready"),
  best = ref(readRecord("tetris"));
let timer: ReturnType<typeof setInterval> | undefined,
  lastTime = 0,
  accumulator = 0;
// 叠加固定块、落点轮廓与活动块，隐藏棋盘上方的出生格。
const display = computed(() => {
  const cells = game.value.board.map((value) => ({ value, ghost: false }));
  for (const p of blocks(landing(game.value)))
    if (p.y >= 0 && !cells[p.y * 10 + p.x].value)
      cells[p.y * 10 + p.x] = { value: p.value, ghost: true };
  for (const p of blocks(game.value.active))
    if (p.y >= 0) cells[p.y * 10 + p.x] = { value: p.value, ghost: false };
  return cells;
});
// 下一个方块按固定四格容器预览，不改变游戏状态。
const preview = computed(() => {
  const shape = SHAPES[game.value.queue[0]];
  return Array.from(
    { length: 16 },
    (_, i) => shape[Math.floor(i / 4)]?.[i % 4] ?? 0,
  );
});
// 应用规则结果并保存最高分，失败后停止时钟推进。
function apply(next: TetrisState): void {
  game.value = next;
  if (next.score > best.value) {
    best.value = next.score;
    saveRecord("tetris", best.value);
  }
  if (next.over) phase.value = "over";
}
// 用户操作只在运行时生效，硬降后为新方块重新计重力时间。
function action(kind: "left" | "right" | "rotate" | "down" | "drop"): void {
  if (phase.value !== "running") return;
  if (kind === "left" || kind === "right")
    apply(shift(game.value, kind === "left" ? -1 : 1));
  else if (kind === "rotate") apply(rotate(game.value));
  else if (kind === "down") apply(descend(game.value, true));
  else {
    apply(hardDrop(game.value));
    accumulator = 0;
  }
}
// 用累计经过时间驱动重力，暂停期间不推进。
function frame(): void {
  if (phase.value !== "running") return;
  const now = performance.now();
  accumulator += Math.min(now - lastTime, 1000);
  lastTime = now;
  while (phase.value === "running" && accumulator >= gravityMs(game.value)) {
    accumulator -= gravityMs(game.value);
    apply(descend(game.value));
  }
}
// 重新开始保留最高分，其他局内状态全部归零。
function reset(): void {
  game.value = createGame();
  phase.value = "ready";
  accumulator = 0;
}
// 开始或暂停；结算后再次开始会先重建棋盘。
function toggle(): void {
  if (phase.value === "running") {
    frame();
    if (!game.value.over) phase.value = "paused";
    return;
  }
  if (phase.value === "over") reset();
  lastTime = performance.now();
  phase.value = "running";
}
// 键盘支持方向移动、上键旋转、空格硬降与 P 暂停。
function keydown(event: KeyboardEvent): void {
  if ((event.target as HTMLElement)?.closest("input,textarea,select")) return;
  const keys: Record<string, "left" | "right" | "rotate" | "down" | "drop"> = {
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowUp: "rotate",
    ArrowDown: "down",
    Space: "drop",
  };
  const kind = keys[event.code];
  if (kind) {
    event.preventDefault();
    if (kind !== "drop" || !event.repeat) action(kind);
  } else if (event.code === "KeyP") {
    event.preventDefault();
    if (!event.repeat) toggle();
  }
}
// 页面进入后台自动暂停，避免用户看不到棋盘时输掉对局。
function hide(): void {
  if (document.hidden && phase.value === "running") toggle();
}
// 注册时钟及全局输入监听。
onMounted(() => {
  timer = setInterval(frame, 30);
  window.addEventListener("keydown", keydown);
  document.addEventListener("visibilitychange", hide);
});
// 退出游戏后释放时钟与监听。
onUnmounted(() => {
  clearInterval(timer);
  window.removeEventListener("keydown", keydown);
  document.removeEventListener("visibilitychange", hide);
});
</script>
<template>
  <div class="game-status">
    <strong
      >得分 {{ game.score }}
      <span class="muted">/ 最高 {{ best }}</span></strong
    ><el-button @click="reset">重新开始</el-button>
  </div>
  <div class="tetris-layout">
    <div
      class="tetris-board"
      role="group"
      aria-label="俄罗斯方块棋盘，10 列 20 行"
      tabindex="0"
    >
      <span
        v-for="(cell, i) in display"
        :key="i"
        :class="[`tet-${cell.value}`, { ghost: cell.ghost }]"
        :data-filled="!!cell.value && !cell.ghost"
      ></span>
      <div v-if="phase !== 'running'" class="tetris-overlay" aria-live="polite">
        <strong>{{
          phase === "over"
            ? "方块堆到顶了"
            : phase === "paused"
              ? "已暂停"
              : "准备开局"
        }}</strong
        ><el-button type="primary" @click="toggle">{{
          phase === "paused"
            ? "继续游戏"
            : phase === "over"
              ? "再来一局"
              : "开始游戏"
        }}</el-button>
      </div>
    </div>
    <aside class="tetris-stats">
      <span>下一个</span>
      <div class="tetris-preview" aria-label="下一个方块">
        <i v-for="(value, i) in preview" :key="i" :class="`tet-${value}`"></i>
      </div>
      <p>
        等级 <b>{{ level(game) }}</b>
      </p>
      <p>
        消行 <b>{{ game.lines }}</b>
      </p>
      <el-button
        :disabled="phase === 'ready' || phase === 'over'"
        @click="toggle"
        >{{ phase === "paused" ? "继续" : "暂停" }}</el-button
      >
    </aside>
  </div>
  <div class="game-actions">
    <el-button aria-label="左移" @click="action('left')">←</el-button
    ><el-button @click="action('rotate')">旋转</el-button
    ><el-button aria-label="右移" @click="action('right')">→</el-button
    ><el-button @click="action('down')">软降</el-button
    ><el-button @click="action('drop')">硬降</el-button>
  </div>
  <p class="game-note">
    ← → 移动 · ↑ 旋转 · ↓ 软降 · 空格硬降 · P 暂停<br />每消除 10 行提升一级 ·
    轮廓显示落点
  </p>
</template>
<style scoped>
.tetris-layout {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  gap: 20px;
}
.tetris-board {
  position: relative;
  display: grid;
  grid-template-columns: repeat(10, minmax(0, 1fr));
  width: min(100%, 280px);
  aspect-ratio: 1/2;
  border: 5px solid #cbd7bb;
  background: #eff3e6;
  border-radius: 8px;
  overflow: hidden;
}
.tetris-board > span {
  border: 1px solid #dfe7d333;
  min-height: 0;
}
.tetris-stats {
  width: 82px;
  flex-shrink: 0;
  color: #7f8d73;
  font-size: 12px;
}
.tetris-stats p {
  display: flex;
  justify-content: space-between;
}
.tetris-stats b {
  color: #37553d;
  font-size: 18px;
}
.tetris-preview {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  aspect-ratio: 1;
  margin: 12px 0 20px;
}
.tetris-preview i {
  border-radius: 2px;
}
.tet-1 {
  background: #69aeba;
}
.tet-2 {
  background: #dec565;
}
.tet-3 {
  background: #aa82b8;
}
.tet-4 {
  background: #83ad6f;
}
.tet-5 {
  background: #ca8074;
}
.tet-6 {
  background: #7393bc;
}
.tet-7 {
  background: #d8a06b;
}
.tetris-board .ghost {
  background: transparent;
  box-shadow: inset 0 0 0 1px #829b6b;
}
.tetris-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 20px;
  background: #eff3e6dc;
}
.tetris-overlay strong {
  font-size: 20px;
}
@media (max-width: 460px) {
  .tetris-layout {
    gap: 12px;
  }
  .tetris-stats {
    width: 64px;
  }
  .tetris-board {
    width: calc(100% - 76px);
  }
  .tetris-stats .el-button {
    padding: 8px 12px;
  }
}
</style>
