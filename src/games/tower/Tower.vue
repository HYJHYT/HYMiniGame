<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import {
  blocks,
  createTowerGame,
  descend,
  gravityMs,
  hardDrop,
  instability,
  movePiece,
  rotatePiece,
  towerHeight,
  towerMetrics,
  PLATFORM_END,
  PLATFORM_START,
  WIDTH,
  type TowerState,
} from "./engine";
import { readRecord, saveRecord } from "../../shared/storage";

type Phase = "ready" | "running" | "paused" | "over";
type Action = "left" | "right" | "rotate" | "soft" | "hard";

const CELL = 24;
const BOARD_LEFT = 40;
const BOARD_TOP = 20;
const VIEW_ROWS = 18;
const CANVAS_WIDTH = 320;
const CANVAS_HEIGHT = 480;
const PLATFORM_CENTER = (PLATFORM_START + PLATFORM_END + 1) / 2;
const BLOCK_COLORS: Record<number, { base: string; light: string; edge: string }> = {
  1: { base: "#6caeb4", light: "#b6d9d6", edge: "#477f89" },
  2: { base: "#d4b85b", light: "#f1df9e", edge: "#a88935" },
  3: { base: "#9b80b2", light: "#cbb9d8", edge: "#735c8a" },
  4: { base: "#7d9f6c", light: "#b8cba3", edge: "#58794d" },
  5: { base: "#c87c72", light: "#e8b2a5", edge: "#a05750" },
  6: { base: "#7894b9", light: "#b7c7df", edge: "#526f98" },
  7: { base: "#cf9866", light: "#edc69b", edge: "#a7774c" },
};

const game = ref<TowerState>(createTowerGame());
const phase = ref<Phase>("ready");
const best = ref(readRecord("wobble-tower"));
const canvas = ref<HTMLCanvasElement | null>(null);
let context: CanvasRenderingContext2D | null = null;
let animationId = 0;
let lastFrame = 0;
let gravityElapsed = 0;
let windElapsed = 0;
let swayPhase = 0;

// 应用规则状态、更新最高塔高并在结束时切换游戏阶段。
function apply(next: TowerState): void {
  game.value = next;
  const height = towerHeight(next);
  if (height > best.value) {
    best.value = height;
    saveRecord("wobble-tower", height);
  }
  if (next.over) phase.value = "over";
}

// 根据当前不稳定度调整横向风力和重力速度。
function advance(delta: number): void {
  const wobble = instability(game.value);
  swayPhase += (delta / 1000) * (1.8 + wobble * 4);

  if (wobble >= 0.24 && game.value.active) {
    windElapsed += delta;
    const windInterval = 1450 - wobble * 850;
    if (windElapsed >= windInterval) {
      windElapsed -= windInterval;
      const direction = Math.sin(swayPhase) >= 0 ? 1 : -1;
      apply(movePiece(game.value, direction));
    }
  } else {
    windElapsed = 0;
  }

  gravityElapsed += delta;
  let steps = 0;
  while (
    phase.value === "running" &&
    gravityElapsed >= gravityMs(game.value) &&
    steps < 3
  ) {
    gravityElapsed -= gravityMs(game.value);
    apply(descend(game.value));
    steps++;
  }
}

// 每帧更新重力、风力并重绘平台和摇晃的方块塔。
function frame(timestamp: number): void {
  const delta = lastFrame ? Math.min(timestamp - lastFrame, 50) : 16;
  lastFrame = timestamp;
  if (phase.value === "running") advance(delta);
  drawScene();
  animationId = requestAnimationFrame(frame);
}

// 使用规则引擎结果更新指定的操作类型。
function act(kind: Action): void {
  if (phase.value !== "running") return;
  if (kind === "left") apply(movePiece(game.value, -1));
  else if (kind === "right") apply(movePiece(game.value, 1));
  else if (kind === "rotate") apply(rotatePiece(game.value));
  else if (kind === "soft") apply(descend(game.value));
  else {
    apply(hardDrop(game.value));
    gravityElapsed = 0;
    windElapsed = 0;
  }
}

// 将当前方块向左移动一格。
function moveLeft(): void {
  act("left");
}

// 将当前方块向右移动一格。
function moveRight(): void {
  act("right");
}

// 旋转当前方块以适配平台或塔身空隙。
function rotate(): void {
  act("rotate");
}

// 手动让当前方块加速下落一格。
function softDrop(): void {
  act("soft");
}

// 让当前方块立即落到平台或塔身上。
function hardDropNow(): void {
  act("hard");
}

// 开始新局或从暂停状态继续游戏。
function start(): void {
  if (phase.value === "over") reset();
  phase.value = "running";
  lastFrame = performance.now();
}

// 切换暂停状态，并在恢复时重置帧时间基准。
function togglePause(): void {
  if (phase.value === "running") phase.value = "paused";
  else if (phase.value === "paused") {
    phase.value = "running";
    lastFrame = performance.now();
  }
}

// 重新开始一局并清除塔身、生命和局内计时。
function reset(): void {
  game.value = createTowerGame();
  phase.value = "ready";
  gravityElapsed = 0;
  windElapsed = 0;
  swayPhase = 0;
}

// 返回当前遮罩层的标题，显示准备、暂停或终局状态。
function overlayTitle(): string {
  if (phase.value === "ready") return "准备好垒高了吗？";
  if (phase.value === "paused") return "塔身暂时稳住了";
  if (game.value.reason === "collapse") return "高塔摇晃倒塌了";
  return "生命用完了";
}

// 返回遮罩层的玩法说明或对应失败原因。
function overlayMessage(): string {
  if (phase.value === "ready") return "接住方块，稳住重心，试着垒出最高的塔。";
  if (phase.value === "paused") return "准备好后继续接住下一块。";
  if (game.value.reason === "collapse") return "塔身失去平衡，摇晃度超过了承受范围。";
  return "落空的方块耗尽了三格生命。";
}

// 返回遮罩层按钮在不同阶段显示的文案。
function startLabel(): string {
  if (phase.value === "paused") return "继续游戏";
  if (phase.value === "over") return "再来一局";
  return "开始游戏";
}

// 处理方向键、旋转、软降、硬降和暂停快捷键。
function keydown(event: KeyboardEvent): void {
  if ((event.target as HTMLElement)?.closest("input,textarea,select,button")) return;
  const keys: Record<string, Action> = {
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
    ArrowUp: "rotate",
    KeyW: "rotate",
    ArrowDown: "soft",
    Space: "hard",
  };
  const kind = keys[event.code];
  if (kind) {
    event.preventDefault();
    if (kind !== "hard" || !event.repeat) act(kind);
  } else if (event.code === "KeyP") {
    event.preventDefault();
    if (!event.repeat) togglePause();
  }
}

// 切到后台时自动暂停，避免玩家看不到方块仍持续下落。
function hide(): void {
  if (document.hidden && phase.value === "running") togglePause();
}

// 绘制带高光和边框的单个方块格子。
function drawCell(
  target: CanvasRenderingContext2D,
  x: number,
  y: number,
  value: number,
): void {
  const color = BLOCK_COLORS[value] ?? BLOCK_COLORS[1];
  target.fillStyle = color.base;
  target.beginPath();
  target.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 5);
  target.fill();
  target.fillStyle = color.light;
  target.fillRect(x + 5, y + 4, CELL - 10, 3);
  target.strokeStyle = color.edge;
  target.lineWidth = 1;
  target.stroke();
}

// 计算镜头底部坐标，让塔顶和当前方块一直留在视野内。
function cameraBottom(): number {
  let highest = towerHeight(game.value);
  let lowestActive = Number.POSITIVE_INFINITY;
  if (game.value.active) {
    for (const cell of blocks(game.value.active)) {
      highest = Math.max(highest, cell.y + 1);
      lowestActive = Math.min(lowestActive, cell.y);
    }
  }
  const towerOffset = Math.max(0, highest - VIEW_ROWS + 6);
  if (lowestActive < towerOffset + 2) {
    return Math.max(0, Math.min(towerOffset, lowestActive - 1));
  }
  return towerOffset;
}

// 将世界中的方块高度换算成画布内的纵向位置。
function screenY(worldY: number, viewportBottom: number): number {
  return BOARD_TOP + (VIEW_ROWS - 1 - (worldY - viewportBottom)) * CELL;
}

// 绘制当前镜头中的棋盘网格，格数固定而世界高度持续扩展。
function drawGrid(target: CanvasRenderingContext2D): void {
  target.fillStyle = "#f4f6ee";
  target.fillRect(BOARD_LEFT, BOARD_TOP, WIDTH * CELL, VIEW_ROWS * CELL);
  target.strokeStyle = "#dfe6d8";
  target.lineWidth = 1;
  for (let column = 0; column <= WIDTH; column++) {
    const x = BOARD_LEFT + column * CELL;
    target.beginPath();
    target.moveTo(x, BOARD_TOP);
    target.lineTo(x, BOARD_TOP + VIEW_ROWS * CELL);
    target.stroke();
  }
  for (let row = 0; row <= VIEW_ROWS; row++) {
    const y = BOARD_TOP + row * CELL;
    target.beginPath();
    target.moveTo(BOARD_LEFT, y);
    target.lineTo(BOARD_LEFT + WIDTH * CELL, y);
    target.stroke();
  }
}

// 绘制世界底部的平台；镜头升高后提示平台仍在塔身下方。
function drawPlatform(
  target: CanvasRenderingContext2D,
  viewportBottom: number,
): void {
  const x = BOARD_LEFT + PLATFORM_START * CELL;
  const width = (PLATFORM_END - PLATFORM_START + 1) * CELL;
  const platformY = BOARD_TOP + (VIEW_ROWS + viewportBottom) * CELL;
  if (platformY > CANVAS_HEIGHT - 18) {
    target.fillStyle = "#71816c";
    target.font = "12px sans-serif";
    target.textAlign = "center";
    target.fillText("↓ 平台在下方", BOARD_LEFT + (WIDTH * CELL) / 2, CANVAS_HEIGHT - 8);
    return;
  }
  target.fillStyle = "#9a7547";
  target.beginPath();
  target.roundRect(x, platformY, width, 13, 5);
  target.fill();
  target.fillStyle = "#c4a16b";
  target.fillRect(x + 7, platformY + 3, width - 14, 3);
}

// 按重心偏移与摇晃幅度绘制当前镜头可见的塔身。
function drawTower(
  target: CanvasRenderingContext2D,
  viewportBottom: number,
): void {
  const metrics = towerMetrics(game.value);
  const lean = Math.max(-1, Math.min(1, (metrics.center - PLATFORM_CENTER) / 3));
  const angle = lean * 0.14 + Math.sin(swayPhase) * instability(game.value) * 0.1;
  const pivotX = BOARD_LEFT + PLATFORM_CENTER * CELL;
  const visibleTop = Math.max(viewportBottom, metrics.height - 1);
  const pivotY = screenY(visibleTop, viewportBottom) + CELL / 2;
  target.save();
  target.translate(pivotX, pivotY);
  target.rotate(angle);
  target.translate(-pivotX, -pivotY);
  const visibleEnd = Math.min(game.value.board.length, viewportBottom + VIEW_ROWS);
  for (let y = viewportBottom; y < visibleEnd; y++) {
    const row = game.value.board[y];
    if (!row) continue;
    for (let x = 0; x < WIDTH; x++) {
      const value = row[x];
      if (!value) continue;
      drawCell(target, BOARD_LEFT + x * CELL, screenY(y, viewportBottom), value);
    }
  }
  target.restore();
}

// 绘制当前下落方块，并随塔身摇晃产生轻微横向摆动。
function drawActivePiece(
  target: CanvasRenderingContext2D,
  viewportBottom: number,
): void {
  const active = game.value.active;
  if (!active) return;
  const drift = Math.sin(swayPhase) * instability(game.value) * 0.35 * CELL;
  for (const cell of blocks(active)) {
    if (cell.y < viewportBottom || cell.y >= viewportBottom + VIEW_ROWS) continue;
    drawCell(
      target,
      BOARD_LEFT + cell.x * CELL + drift,
      screenY(cell.y, viewportBottom),
      cell.value,
    );
  }
}

// 重绘可滚动视窗、底部平台指示、摇晃塔身和当前下落方块。
function drawScene(): void {
  if (!context) return;
  const viewportBottom = cameraBottom();
  context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  context.fillStyle = "#fbfcf7";
  context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawGrid(context);
  drawPlatform(context, viewportBottom);
  drawTower(context, viewportBottom);
  drawActivePiece(context, viewportBottom);
}

// 绑定键盘与页面可见性事件，并启动绘制循环。
function startLoop(): void {
  context = canvas.value?.getContext("2d") ?? null;
  window.addEventListener("keydown", keydown);
  document.addEventListener("visibilitychange", hide);
  lastFrame = performance.now();
  drawScene();
  animationId = requestAnimationFrame(frame);
}

// 退出游戏时释放动画帧及全局事件监听。
function stopLoop(): void {
  cancelAnimationFrame(animationId);
  window.removeEventListener("keydown", keydown);
  document.removeEventListener("visibilitychange", hide);
}

onMounted(startLoop);
onUnmounted(stopLoop);
</script>

<template>
  <div class="tower-game">
    <div class="tower-summary">
      <div class="tower-stat">
        <span>塔高</span><strong>{{ towerHeight(game) }} 层</strong>
      </div>
      <div class="tower-stat">
        <span>最高记录</span><strong>{{ best }} 层</strong>
      </div>
      <div class="tower-stat">
        <span>已落方块</span><strong>{{ game.placed }}</strong>
      </div>
      <el-button @click="reset">重新开始</el-button>
      <el-button
        :disabled="phase === 'ready' || phase === 'over'"
        @click="togglePause"
        >{{ phase === "paused" ? "继续" : "暂停" }}</el-button
      >
    </div>

    <div class="tower-status">
      <div class="tower-lives" aria-label="剩余生命">
        <span>生命</span>
        <strong>
          <span
            v-for="heart in 3"
            :key="heart"
            :class="{ lost: heart > game.lives }"
            >♥</span
          >
        </strong>
      </div>
      <div class="tower-wobble">
        <div>
          <span>摇晃度</span>
          <strong>{{ Math.round(instability(game) * 100) }}%</strong>
        </div>
        <div class="stability-track">
          <i :style="{ width: `${Math.round(instability(game) * 100)}%` }"></i>
        </div>
      </div>
    </div>

    <div class="tower-stage">
      <canvas
        ref="canvas"
        class="tower-canvas"
        width="320"
        height="480"
        role="img"
        aria-label="摇摇高塔游戏区域，镜头随塔身升高移动"
      ></canvas>
      <div v-if="phase !== 'running'" class="tower-overlay" aria-live="polite">
        <strong>{{ overlayTitle() }}</strong>
        <p>{{ overlayMessage() }}</p>
        <el-button type="primary" @click="start">{{ startLabel() }}</el-button>
      </div>
    </div>

    <div class="tower-actions">
      <el-button aria-label="左移" @click="moveLeft">←</el-button>
      <el-button aria-label="旋转" @click="rotate">旋转</el-button>
      <el-button aria-label="右移" @click="moveRight">→</el-button>
      <el-button @click="softDrop">软降</el-button>
      <el-button @click="hardDropNow">硬降</el-button>
    </div>
    <p class="game-note">
      ← → 移动 · ↑ 旋转 · ↓ 软降 · 空格硬降 · P 暂停<br />落空扣生命 · 塔高和重心影响稳定度
    </p>
  </div>
</template>

<style scoped>
.tower-game {
  width: min(100%, 430px);
  margin: 0 auto;
}
.tower-summary {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 9px 15px;
  margin-bottom: 15px;
}
.tower-stat {
  display: grid;
  gap: 3px;
  color: #87927d;
  font-size: 11px;
  text-align: center;
}
.tower-stat strong {
  color: #385540;
  font-size: 17px;
}
.tower-summary .el-button {
  margin: 0;
}
.tower-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  width: min(100%, 320px);
  margin: 0 auto 12px;
  color: #74836e;
  font-size: 12px;
}
.tower-lives {
  display: grid;
  gap: 4px;
}
.tower-lives strong {
  display: flex;
  gap: 5px;
  color: #c76f60;
  font-size: 18px;
}
.tower-lives .lost {
  color: #d9dcd3;
}
.tower-wobble {
  width: 170px;
}
.tower-wobble > div:first-child {
  display: flex;
  justify-content: space-between;
  margin-bottom: 5px;
}
.tower-wobble strong {
  color: #435b43;
}
.stability-track {
  height: 8px;
  overflow: hidden;
  border-radius: 8px;
  background: #e5eadd;
}
.stability-track i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #8eae78, #d6a25d, #c8685d);
  transition: width 0.2s;
}
.tower-stage {
  position: relative;
  width: min(100%, 320px);
  margin: auto;
  overflow: hidden;
  border: 1px solid #e1e6d9;
  border-radius: 13px;
  box-shadow: 0 4px 14px #394e2c12;
}
.tower-canvas {
  display: block;
  width: 100%;
  height: auto;
}
.tower-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 13px;
  padding: 25px;
  background: #f8f9f0d9;
  text-align: center;
}
.tower-overlay strong {
  color: #36523c;
  font-size: 21px;
}
.tower-overlay p {
  max-width: 235px;
  margin: 0;
  color: #74836c;
  font-size: 12px;
  line-height: 1.8;
}
.tower-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 15px;
}
.tower-actions .el-button {
  min-width: 45px;
  margin: 0;
}
.game-note {
  margin-top: 14px;
}
@media (max-width: 460px) {
  .tower-summary {
    gap: 8px 11px;
  }
  .tower-stat {
    font-size: 10px;
  }
  .tower-stat strong {
    font-size: 15px;
  }
  .tower-summary .el-button {
    padding: 8px 10px;
  }
  .tower-stage {
    width: min(100%, 320px);
  }
}
</style>
