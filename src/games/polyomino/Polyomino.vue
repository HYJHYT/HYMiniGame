<script setup lang="ts">
import { computed, ref } from "vue";
import { buildBoard, calculateCounts, checkPlacement, isLevelSolved, rotateCells } from "./engine";
import { levels } from "./levels";
import type { GridCell, PlacedPiece, PuzzlePiece } from "./types";

const levelIndex = ref(0);
// 根据关卡编号获取当前关卡，异常编号时回退到第一关。
const level = computed(() => levels[levelIndex.value] ?? levels[0]!);
const placements = ref<PlacedPiece[]>([]);
const activePieceId = ref<string | null>(level.value.pieces[0]?.id ?? null);
const rotations = ref<Record<string, number>>({});
const feedback = ref("拖动拼块到棋盘，或先选中拼块再点落点。");

// 根据当前关卡和拼放结果生成棋盘显示状态。
const board = computed(() => buildBoard(level.value, placements.value));
// 汇总当前棋盘的占用格数，以及行列计数。
const counts = computed(() => calculateCounts(level.value, placements.value));
// 判断当前拼放是否已经满足本关目标。
const complete = computed(() => isLevelSolved(level.value, placements.value));

// 返回拼块是否已经放到棋盘上。
function isPlaced(pieceId: string): boolean {
  for (const placement of placements.value) {
    if (placement.pieceId === pieceId) return true;
  }
  return false;
}

// 读取拼块当前的旋转角度，未旋转时返回零。
function pieceRotation(pieceId: string): number {
  return rotations.value[pieceId] ?? 0;
}

// 返回拼块在当前方向下的格子坐标。
function orientedCells(piece: PuzzlePiece): GridCell[] {
  return rotateCells(piece.cells, pieceRotation(piece.id));
}

// 按旋转后的拼块边界设置候选区的网格大小。
function pieceGridStyle(piece: PuzzlePiece): Record<string, string> {
  const cells = orientedCells(piece);
  let width = 1;
  let height = 1;
  for (const [x, y] of cells) {
    width = Math.max(width, x + 1);
    height = Math.max(height, y + 1);
  }
  return {
    gridTemplateColumns: "repeat(" + width + ", 17px)",
    gridTemplateRows: "repeat(" + height + ", 17px)",
  };
}

// 统计本关全部拼块包含的格子数。
function totalCellCount(): number {
  let total = 0;
  for (const piece of level.value.pieces) total += piece.cells.length;
  return total;
}

// 选择一个尚未放置的拼块作为当前操作对象。
function selectPiece(piece: PuzzlePiece): void {
  if (isPlaced(piece.id)) return;
  activePieceId.value = piece.id;
  feedback.value = "已选中“" + piece.name + "”，点棋盘格子放置，或拖到棋盘上。";
}

// 将当前拼块顺时针旋转四分之一圈。
function rotateSelected(): void {
  const pieceId = activePieceId.value;
  if (!pieceId || isPlaced(pieceId)) return;
  rotations.value = {
    ...rotations.value,
    [pieceId]: (pieceRotation(pieceId) + 1) % 4,
  };
  feedback.value = "拼块已旋转 90°。";
}

// 放置选中的拼块，并在成功后自动选中下一块。
function placePieceAt(pieceId: string | null, x: number, y: number): void {
  if (complete.value) return;
  if (!pieceId) {
    feedback.value = "先从右侧选择一块拼图。";
    return;
  }
  const rotation = pieceRotation(pieceId);
  const result = checkPlacement(
    level.value,
    placements.value,
    pieceId,
    x,
    y,
    rotation,
  );
  if (!result.valid) {
    feedback.value = result.reason;
    return;
  }

  const nextPlacements = [
    ...placements.value,
    { pieceId, x, y, rotation },
  ];
  placements.value = nextPlacements;
  if (isLevelSolved(level.value, nextPlacements)) {
    activePieceId.value = null;
    feedback.value = "目标达成！这一关拼好了。";
    return;
  }

  activePieceId.value = null;
  for (const piece of level.value.pieces) {
    let alreadyPlaced = false;
    for (const placement of nextPlacements) {
      if (placement.pieceId === piece.id) {
        alreadyPlaced = true;
        break;
      }
    }
    if (!alreadyPlaced) {
      activePieceId.value = piece.id;
      break;
    }
  }
  feedback.value = "放置成功，继续完成剩下的目标。";
}

// 在棋盘格上点击时，把选中的拼块左上角对齐到该格。
function handleBoardClick(x: number, y: number): void {
  placePieceAt(activePieceId.value, x, y);
}

// 允许拖放事件落到棋盘格上。
function allowDrop(event: DragEvent): void {
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
}

// 开始拖动拼块时只显示拼块图形作为预览，并同步当前选中项。
function handleDragStart(event: DragEvent, piece: PuzzlePiece): void {
  if (isPlaced(piece.id)) {
    event.preventDefault();
    return;
  }
  activePieceId.value = piece.id;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", piece.id);
    const currentTarget = event.currentTarget;
    const shape =
      currentTarget instanceof HTMLElement
        ? currentTarget.querySelector<HTMLElement>(".piece-shape")
        : null;
    if (shape) {
      const bounds = shape.getBoundingClientRect();
      event.dataTransfer.setDragImage(
        shape,
        Math.round(bounds.width / 2),
        Math.round(bounds.height / 2),
      );
    }
  }
}

// 松开拖动的拼块时，尝试将其左上角放到目标格。
function handleDrop(x: number, y: number, event: DragEvent): void {
  const pieceId = event.dataTransfer?.getData("text/plain");
  placePieceAt(pieceId || activePieceId.value, x, y);
}

// 撤回最近放置的拼块，方便调整布局。
function undoPlacement(): void {
  const previous = placements.value[placements.value.length - 1];
  if (!previous) return;
  placements.value = placements.value.slice(0, -1);
  activePieceId.value = previous.pieceId;
  feedback.value = "已撤回最近一块，可以重新摆放。";
}

// 清空当前关卡的拼放结果和旋转状态。
function resetLevel(): void {
  placements.value = [];
  rotations.value = {};
  activePieceId.value = level.value.pieces[0]?.id ?? null;
  feedback.value = "棋盘已清空，重新开始吧。";
}

// 切换关卡后清空进度，并选中该关的第一块拼图。
function changeLevel(value: number | string): void {
  const nextIndex = Number(value);
  if (!Number.isInteger(nextIndex) || nextIndex < 0 || nextIndex >= levels.length)
    return;
  levelIndex.value = nextIndex;
  placements.value = [];
  rotations.value = {};
  activePieceId.value = levels[nextIndex]?.pieces[0]?.id ?? null;
  feedback.value = "拖动拼块到棋盘，或先选中拼块再点落点。";
}
</script>

<template>
  <div class="polyomino-game">
    <header class="polyomino-header">
      <div>
        <div class="polyomino-eyebrow">GRID SHAPE PUZZLE</div>
        <h2>方格拼阵</h2>
      </div>
      <div class="polyomino-tools">
        <el-select
          :model-value="levelIndex"
          aria-label="选择关卡"
          class="level-select"
          @change="changeLevel"
        >
          <el-option
            v-for="(item, index) in levels"
            :key="item.id"
            :label="(index + 1) + ' · ' + item.title"
            :value="index"
          />
        </el-select>
        <el-button @click="resetLevel">重新开始</el-button>
      </div>
    </header>

    <div class="level-intro">
      <div>
        <strong>第 {{ levelIndex + 1 }} 关 · {{ level.title }}</strong>
        <p>{{ level.description }}</p>
      </div>
      <el-tag round effect="plain">
        {{ level.mode === "pattern" ? "图案目标" : "行列目标" }}
      </el-tag>
    </div>

    <div class="polyomino-layout">
      <section class="board-panel" aria-label="拼放棋盘">
        <div class="board-topline">
          <span>5 × 5 拼放区</span>
          <span>{{ counts.filled }} / {{ totalCellCount() }} 格已放</span>
        </div>
        <div
          class="polyomino-board"
          :style="{
            gridTemplateColumns: 'repeat(' + level.size + ', minmax(0, 1fr))',
          }"
          role="group"
          aria-label="方格拼放棋盘"
        >
          <template v-for="row in board" :key="'row-' + row[0]?.y">
            <button
              v-for="cell in row"
              :key="cell.x + '-' + cell.y"
              class="board-cell"
              :class="[
                {
                  'is-blocked': cell.blocked,
                  'is-target': cell.target && !cell.pieceId,
                  'is-occupied': !!cell.pieceId,
                },
                cell.color ? 'piece-' + cell.color : '',
              ]"
              :aria-label="
                '第' +
                (cell.y + 1) +
                '行第' +
                (cell.x + 1) +
                '列' +
                (cell.blocked
                  ? '，禁放格'
                  : cell.pieceName
                    ? '，' + cell.pieceName
                    : cell.target
                      ? '，目标格'
                      : '，空格')
              "
              @click="handleBoardClick(cell.x, cell.y)"
              @dragover="allowDrop"
              @drop.prevent="handleDrop(cell.x, cell.y, $event)"
            >
              <span v-if="cell.blocked" class="blocked-mark">×</span>
              <span
                v-else-if="cell.target && !cell.pieceId"
                class="target-mark"
                aria-hidden="true"
              ></span>
            </button>
          </template>
        </div>

        <div class="goal-card">
          <template v-if="level.mode === 'pattern'">
            <div class="goal-title">本关目标</div>
            <p>填满浅色目标格，其他格保持空白。</p>
            <div class="pattern-progress">
              <span>图案覆盖</span>
              <strong>{{ counts.filled }} / {{ level.targetCells?.length }}</strong>
            </div>
          </template>
          <template v-else>
            <div class="goal-title">行列目标</div>
            <div class="count-group">
              <span class="count-label">每行</span>
              <div class="count-list">
                <span
                  v-for="(target, index) in level.rowTargets"
                  :key="'row-target-' + index"
                  :class="{ met: counts.rows[index] === target }"
                >
                  {{ index + 1 }}行 {{ counts.rows[index] }} / {{ target }}
                </span>
              </div>
            </div>
            <div class="count-group">
              <span class="count-label">每列</span>
              <div class="count-list">
                <span
                  v-for="(target, index) in level.columnTargets"
                  :key="'column-target-' + index"
                  :class="{ met: counts.columns[index] === target }"
                >
                  {{ index + 1 }}列 {{ counts.columns[index] }} / {{ target }}
                </span>
              </div>
            </div>
          </template>
        </div>
      </section>

      <aside class="piece-panel" aria-label="可用拼块">
        <div class="piece-panel-heading">
          <div>
            <strong>拼块托盘</strong>
            <span>拖到棋盘，或点选后再点落点</span>
          </div>
          <el-tag size="small" round>{{ level.pieces.length - placements.length }} 块</el-tag>
        </div>

        <div class="piece-list">
          <button
            v-for="piece in level.pieces"
            :key="piece.id"
            class="piece-card"
            :class="{
              selected: activePieceId === piece.id,
              used: isPlaced(piece.id),
            }"
            :disabled="isPlaced(piece.id) || complete"
            draggable="true"
            @click="selectPiece(piece)"
            @dragstart="handleDragStart($event, piece)"
          >
            <span class="piece-name">{{ piece.name }}</span>
            <span class="piece-cell-count">{{ piece.cells.length }} 格</span>
            <span class="piece-shape" :style="pieceGridStyle(piece)">
              <i
                v-for="(cell, index) in orientedCells(piece)"
                :key="index"
                :class="'piece-' + piece.color"
                :style="{ gridColumn: cell[0] + 1, gridRow: cell[1] + 1 }"
              ></i>
            </span>
            <span v-if="isPlaced(piece.id)" class="piece-done">已放置</span>
          </button>
        </div>

        <div class="piece-actions">
          <el-button
            type="primary"
            :disabled="!activePieceId || complete"
            @click="rotateSelected"
          >
            旋转 90°
          </el-button>
          <el-button :disabled="placements.length === 0" @click="undoPlacement">
            撤回
          </el-button>
        </div>
        <p class="polyomino-feedback" aria-live="polite">{{ feedback }}</p>
      </aside>
    </div>

    <div v-if="complete" class="level-complete" role="status">
      <div>
        <strong>目标达成！</strong>
        <span>这一关的拼块和条件都符合要求。</span>
      </div>
      <el-button
        v-if="levelIndex < levels.length - 1"
        type="primary"
        @click="changeLevel(levelIndex + 1)"
      >
        下一关
      </el-button>
      <el-tag v-else type="success" round>全部关卡完成</el-tag>
    </div>
  </div>
</template>

<style scoped>
.polyomino-game {
  color: var(--app-text);
}
.polyomino-header,
.polyomino-tools,
.level-intro,
.board-topline,
.piece-panel-heading,
.piece-actions,
.level-complete {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.polyomino-header {
  margin-bottom: 18px;
}
.polyomino-header h2 {
  margin: 4px 0 0;
  color: var(--app-heading);
  font-size: 26px;
}
.polyomino-eyebrow {
  color: var(--app-muted-strong);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 2px;
}
.polyomino-tools {
  justify-content: flex-end;
}
.level-select {
  width: 165px;
}
.level-intro {
  padding: 13px 16px;
  margin-bottom: 17px;
  border: 1px solid var(--app-border);
  border-radius: 14px;
  background: var(--app-subtle-surface);
}
.level-intro strong {
  color: var(--app-heading);
}
.level-intro p {
  margin: 4px 0 0;
  color: var(--app-muted);
  font-size: 13px;
}
.polyomino-layout {
  display: grid;
  grid-template-columns: minmax(250px, 1fr) minmax(210px, 265px);
  align-items: start;
  gap: 18px;
}
.board-panel,
.piece-panel {
  min-width: 0;
  padding: 16px;
  border: 1px solid var(--app-border);
  border-radius: 16px;
  background: var(--app-surface);
}
.board-topline {
  max-width: 450px;
  margin: 0 auto 10px;
  color: var(--app-muted);
  font-size: 12px;
}
.polyomino-board {
  display: grid;
  gap: 6px;
  width: min(100%, 450px);
  aspect-ratio: 1;
  margin: 0 auto;
  padding: 8px;
  border: 1px solid var(--app-border);
  border-radius: 15px;
  background: var(--app-soft-surface);
}
.board-cell {
  position: relative;
  display: grid;
  min-width: 0;
  padding: 0;
  place-items: center;
  border: 1px solid var(--app-border);
  border-radius: 7px;
  background: var(--app-card);
  transition:
    transform 120ms ease,
    background-color 120ms ease,
    border-color 120ms ease;
}
.board-cell:hover:not(.is-blocked):not(.is-occupied) {
  z-index: 1;
  transform: scale(1.035);
  border-color: #84a783;
}
.board-cell.is-target {
  border: 2px solid #90ad83;
  background: #eaf0df;
}
.board-cell.is-blocked {
  border-color: #d7d9e2;
  background: #e6e7ed;
  cursor: not-allowed;
}
.blocked-mark {
  color: #a2a5b3;
  font-size: clamp(18px, 4vw, 32px);
  font-weight: 600;
}
.target-mark {
  width: 25%;
  height: 25%;
  border: 2px solid #9db18d;
  border-radius: 4px;
  opacity: 0.8;
}
.board-cell.is-occupied {
  border-color: #ffffffaa;
  box-shadow: inset 0 1px 0 #ffffff75, 0 2px 4px #263f3517;
}
.piece-coral {
  background: #d98e7f;
}
.piece-gold {
  background: #d7b666;
}
.piece-mint {
  background: #83ae9a;
}
.piece-lavender {
  background: #a696bd;
}
.piece-blue {
  background: #819bbd;
}
.goal-card {
  max-width: 450px;
  margin: 14px auto 0;
  padding: 13px 14px;
  border-radius: 12px;
  background: var(--app-subtle-surface);
}
.goal-title {
  margin-bottom: 5px;
  color: var(--app-heading);
  font-size: 13px;
  font-weight: 800;
}
.goal-card p {
  margin: 0 0 8px;
  color: var(--app-muted);
  font-size: 12px;
}
.pattern-progress {
  display: flex;
  justify-content: space-between;
  color: var(--app-muted);
  font-size: 12px;
}
.pattern-progress strong {
  color: var(--app-brand);
}
.count-group {
  display: grid;
  grid-template-columns: 38px 1fr;
  gap: 7px;
  margin-top: 8px;
  align-items: start;
}
.count-label {
  padding-top: 3px;
  color: var(--app-muted-strong);
  font-size: 11px;
}
.count-list {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.count-list span {
  padding: 3px 6px;
  border-radius: 6px;
  background: var(--app-card);
  color: var(--app-muted);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}
.count-list span.met {
  background: #e3eedf;
  color: #426e4d;
}
.piece-panel-heading {
  margin-bottom: 12px;
}
.piece-panel-heading > div {
  display: grid;
  gap: 3px;
}
.piece-panel-heading strong {
  color: var(--app-heading);
  font-size: 14px;
}
.piece-panel-heading span {
  color: var(--app-muted);
  font-size: 11px;
}
.piece-list {
  display: grid;
  gap: 8px;
}
.piece-card {
  position: relative;
  display: grid;
  min-height: 75px;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 3px 8px;
  padding: 10px 12px;
  border: 1px solid var(--app-border);
  border-radius: 11px;
  background: var(--app-card);
  text-align: left;
  transition: border-color 120ms ease, transform 120ms ease;
}
.piece-card:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: #9db49b;
}
.piece-card.selected {
  border: 2px solid #668a68;
  background: var(--app-subtle-surface);
}
.piece-card.used {
  opacity: 0.48;
}
.piece-name {
  color: var(--app-heading);
  font-size: 12px;
  font-weight: 750;
}
.piece-cell-count {
  color: var(--app-muted);
  font-size: 10px;
}
.piece-shape {
  display: grid;
  grid-row: 1 / span 2;
  grid-column: 2;
  align-self: center;
  gap: 2px;
  padding: 4px;
}
.piece-shape i {
  width: 15px;
  height: 15px;
  border: 1px solid #ffffffaa;
  border-radius: 3px;
}
.piece-done {
  color: var(--app-muted-strong);
  font-size: 10px;
}
.piece-actions {
  justify-content: flex-start;
  margin-top: 12px;
}
.piece-actions .el-button {
  margin: 0;
}
.polyomino-feedback {
  min-height: 34px;
  margin: 10px 0 0;
  color: var(--app-muted);
  font-size: 12px;
  line-height: 1.5;
}
.level-complete {
  margin-top: 16px;
  padding: 14px 16px;
  border: 1px solid #a8c4a0;
  border-radius: 13px;
  background: #e9f1e4;
  color: #426744;
}
.level-complete > div {
  display: grid;
  gap: 3px;
}
.level-complete span {
  font-size: 12px;
}
:global(:root[data-theme="dark"]) .board-cell.is-target {
  border-color: #718d65;
  background: #2d3b2d;
}
:global(:root[data-theme="dark"]) .board-cell.is-blocked {
  border-color: #4a4b56;
  background: #353640;
}
:global(:root[data-theme="dark"]) .target-mark {
  border-color: #8ea780;
}
:global(:root[data-theme="dark"]) .count-list span.met {
  background: #2b422f;
  color: #b9d8b7;
}
:global(:root[data-theme="dark"]) .level-complete {
  border-color: #486c49;
  background: #26392b;
  color: #c4dfbd;
}
@media (max-width: 680px) {
  .polyomino-header,
  .level-intro {
    align-items: flex-start;
  }
  .polyomino-header {
    flex-wrap: wrap;
  }
  .polyomino-tools {
    width: 100%;
    justify-content: flex-start;
  }
  .level-intro {
    flex-direction: column;
  }
  .polyomino-layout {
    grid-template-columns: 1fr;
  }
  .piece-panel {
    padding: 13px;
  }
  .piece-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 400px) {
  .board-panel {
    padding: 11px;
  }
  .polyomino-board {
    gap: 4px;
    padding: 6px;
  }
  .board-cell {
    border-radius: 5px;
  }
  .piece-list {
    grid-template-columns: 1fr;
  }
}
</style>
