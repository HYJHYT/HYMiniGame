<script setup lang="ts">
import { computed, onUnmounted, ref } from "vue";
import {
  buildBoard,
  calculateCounts,
  checkPlacement,
  findGoalViolationCells,
  isLevelSolved,
  rotateCells,
  rotatePlacedPieceAt,
} from "./engine";
import { levels } from "./levels";
import type { BoardCell, GridCell, PlacedPiece, PuzzlePiece } from "./types";

interface PieceDragPayload {
  source: "tray" | "board";
  pieceId: string;
  offsetX?: number;
  offsetY?: number;
}

interface SelectedPlacedPiece {
  pieceId: string;
  offsetX: number;
  offsetY: number;
  pivotX: number;
  pivotY: number;
}

const levelIndex = ref(0);
// 根据关卡编号获取当前关卡，异常编号时回退到第一关。
const level = computed(() => levels[levelIndex.value] ?? levels[0]!);
const placements = ref<PlacedPiece[]>([]);
const history = ref<PlacedPiece[][]>([]);
const activePieceId = ref<string | null>(level.value.pieces[0]?.id ?? null);
const selectedPlacedPiece = ref<SelectedPlacedPiece | null>(null);
const rotations = ref<Record<string, number>>({});
const feedback = ref("拖动拼块到棋盘，或先选中拼块再点落点；右键可旋转。");
const elapsedSeconds = ref(0);
const showAnswer = ref(false);
let levelTimerId: number | null = null;

// 根据当前关卡和拼放结果生成棋盘显示状态。
const board = computed(() => buildBoard(level.value, placements.value));
// 根据当前关卡答案生成独立棋盘，不覆盖玩家的实际摆放。
const answerBoard = computed(() =>
  buildBoard(level.value, level.value.solution ?? []),
);
// 汇总当前棋盘的占用格数，以及行列计数。
const counts = computed(() => calculateCounts(level.value, placements.value));
// 收集不符合图案覆盖或行列数量目标的格子，供提示和样式复用。
const invalidCellKeys = computed(() => {
  const keys = new Set<string>();
  for (const [x, y] of findGoalViolationCells(level.value, placements.value))
    keys.add(x + "," + y);
  return keys;
});
// 目标条件不符时持续显示对应错误提示，直至布局调整正确。
const goalWarning = computed(() => {
  if (invalidCellKeys.value.size === 0) return null;
  return level.value.mode === "pattern"
    ? "错误：有拼块落在目标图案外，红框标出了问题格。"
    : "错误：行列占用数量超过目标，红框标出了问题格。";
});
// 判断当前拼放是否已经满足本关目标。
const complete = computed(() => isLevelSolved(level.value, placements.value));
// 每关操作满三分钟且尚未通关时开放答案按钮。
const hintAvailable = computed(
  () =>
    !!level.value.solution &&
    !complete.value &&
    elapsedSeconds.value >= 3 * 60,
);

// 停止当前关卡的计时器。
function stopLevelTimer(): void {
  if (levelTimerId === null) return;
  window.clearInterval(levelTimerId);
  levelTimerId = null;
}

// 每秒累加游戏时间，通关后立即停止计时。
function tickLevelTimer(): void {
  if (complete.value) {
    stopLevelTimer();
    return;
  }
  elapsedSeconds.value++;
}

// 首次成功改变布局时启动计时，已在计时的关卡不重复创建计时器。
function startLevelTimer(): void {
  if (levelTimerId !== null) return;
  levelTimerId = window.setInterval(tickLevelTimer, 1000);
}

// 重置关卡用时并关闭已经打开的答案对话框。
function resetLevelTimer(): void {
  stopLevelTimer();
  elapsedSeconds.value = 0;
  showAnswer.value = false;
}

// 达到提示时间后打开答案布局，并停止本关计时。
function revealAnswer(): void {
  if (!hintAvailable.value) return;
  stopLevelTimer();
  showAnswer.value = true;
}

// 组件卸载时清理本关计时器，避免遗留定时任务。
onUnmounted(stopLevelTimer);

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
  selectedPlacedPiece.value = null;
  activePieceId.value = piece.id;
  feedback.value = "已选中“" + piece.name + "”，点棋盘格子放置，或拖到棋盘上。";
}

// 读取指定编号的已放置拼块。
function findPlacedPiece(pieceId: string): PlacedPiece | undefined {
  for (const placement of placements.value) {
    if (placement.pieceId === pieceId) return placement;
  }
  return undefined;
}

// 保存当前布局快照，供撤回放置、移动和旋转操作。
function rememberHistory(): void {
  const snapshot: PlacedPiece[] = [];
  for (const placement of placements.value) snapshot.push({ ...placement });
  history.value = [...history.value, snapshot];
}

// 用新的坐标和方向替换棋盘上的同一块拼图。
function replacePlacedPiece(updated: PlacedPiece): void {
  const next: PlacedPiece[] = [];
  for (const placement of placements.value) {
    next.push(
      placement.pieceId === updated.pieceId ? updated : placement,
    );
  }
  placements.value = next;
}

// 顺时针旋转托盘中的拼块，并将它设为当前操作对象。
function rotateTrayPiece(pieceId: string): void {
  if (isPlaced(pieceId)) return;
  startLevelTimer();
  selectedPlacedPiece.value = null;
  activePieceId.value = pieceId;
  rotations.value = {
    ...rotations.value,
    [pieceId]: (pieceRotation(pieceId) + 1) % 4,
  };
  feedback.value = "拼块已旋转 90°；可以继续拖动或放置。";
}

// 围绕棋盘上指定的拼块格旋转，并保留这个格子作为旋转中心。
function rotatePlacedPiece(pieceId: string, pivotX: number, pivotY: number): void {
  const current = findPlacedPiece(pieceId);
  if (!current) return;
  activePieceId.value = null;
  selectedPlacedPiece.value = {
    pieceId,
    offsetX: pivotX - current.x,
    offsetY: pivotY - current.y,
    pivotX,
    pivotY,
  };
  const result = rotatePlacedPieceAt(
    level.value,
    placements.value,
    pieceId,
    pivotX,
    pivotY,
  );
  if (!result.valid || !result.placement) {
    feedback.value = result.reason;
    return;
  }
  startLevelTimer();
  rememberHistory();
  replacePlacedPiece(result.placement);
  rotations.value = {
    ...rotations.value,
    [pieceId]: result.placement.rotation,
  };
  selectedPlacedPiece.value = {
    pieceId,
    offsetX: pivotX - result.placement.x,
    offsetY: pivotY - result.placement.y,
    pivotX,
    pivotY,
  };
  if (complete.value) {
    stopLevelTimer();
    feedback.value = "目标达成！这一关拼好了。";
    return;
  }
  feedback.value = goalWarning.value ?? result.reason;
}

// 将旋转按钮用于已选棋盘拼块或当前托盘拼块。
function rotateSelected(): void {
  const placed = selectedPlacedPiece.value;
  if (placed) {
    rotatePlacedPiece(placed.pieceId, placed.pivotX, placed.pivotY);
    return;
  }
  if (activePieceId.value) rotateTrayPiece(activePieceId.value);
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

  startLevelTimer();
  rememberHistory();
  const nextPlacements = [
    ...placements.value,
    { pieceId, x, y, rotation },
  ];
  placements.value = nextPlacements;
  selectedPlacedPiece.value = null;
  if (isLevelSolved(level.value, nextPlacements)) {
    stopLevelTimer();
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
  feedback.value =
    goalWarning.value ?? "放置成功，继续完成剩下的目标。";
}

// 移动已放置的拼块，并让被抓取的格子落到指定位置。
function movePlacedPieceAt(
  pieceId: string,
  destinationX: number,
  destinationY: number,
  offsetX: number,
  offsetY: number,
): void {
  const current = findPlacedPiece(pieceId);
  if (!current) {
    feedback.value = "没有找到这块已放置的拼图。";
    return;
  }
  const nextX = destinationX - offsetX;
  const nextY = destinationY - offsetY;
  if (nextX === current.x && nextY === current.y) {
    feedback.value = "拼块位置没有变化。";
    return;
  }

  const remaining: PlacedPiece[] = [];
  for (const placement of placements.value) {
    if (placement.pieceId !== pieceId) remaining.push(placement);
  }
  const result = checkPlacement(
    level.value,
    remaining,
    pieceId,
    nextX,
    nextY,
    current.rotation,
  );
  if (!result.valid) {
    feedback.value = result.reason;
    return;
  }

  startLevelTimer();
  rememberHistory();
  replacePlacedPiece({
    pieceId,
    x: nextX,
    y: nextY,
    rotation: current.rotation,
  });
  activePieceId.value = null;
  selectedPlacedPiece.value = {
    pieceId,
    offsetX,
    offsetY,
    pivotX: destinationX,
    pivotY: destinationY,
  };
  if (complete.value) {
    stopLevelTimer();
    feedback.value = "目标达成！这一关拼好了。";
    return;
  }
  feedback.value =
    goalWarning.value ?? "拼块已移动，可以继续调整位置或旋转。";
}

// 点击棋盘时选中已放置拼块、移动选中拼块或放下托盘拼块。
function handleBoardClick(x: number, y: number): void {
  const cell = board.value[y]?.[x];
  if (!cell) return;
  if (cell.pieceId) {
    const placement = findPlacedPiece(cell.pieceId);
    if (!placement) return;
    activePieceId.value = null;
    selectedPlacedPiece.value = {
      pieceId: cell.pieceId,
      offsetX: x - placement.x,
      offsetY: y - placement.y,
      pivotX: x,
      pivotY: y,
    };
    feedback.value = "已选中棋盘拼块；点击空格移动，点旋转按钮调整方向。";
    return;
  }
  const selected = selectedPlacedPiece.value;
  if (selected) {
    movePlacedPieceAt(
      selected.pieceId,
      x,
      y,
      selected.offsetX,
      selected.offsetY,
    );
    return;
  }
  placePieceAt(activePieceId.value, x, y);
}

// 在棋盘拼块上按右键时，围绕当前格直接旋转拼块。
function handleBoardContextMenu(x: number, y: number): void {
  const pieceId = board.value[y]?.[x]?.pieceId;
  if (pieceId) rotatePlacedPiece(pieceId, x, y);
}

// 允许拖放事件落到棋盘格上。
function allowDrop(event: DragEvent): void {
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
}

// 使用指定格作为拖动图形热点，确保预览位置与棋盘落点一致。
function setPieceDragImage(
  event: DragEvent,
  pieceId: string,
  hotspotCell: GridCell = [0, 0],
): void {
  let shape: HTMLElement | null = null;
  const currentTarget = event.currentTarget;
  if (currentTarget instanceof HTMLElement)
    shape = currentTarget.querySelector<HTMLElement>(".piece-shape");
  if (!shape) {
    const cards = document.querySelectorAll<HTMLElement>(".piece-card");
    for (const card of cards) {
      if (card.dataset.pieceId !== pieceId) continue;
      shape = card.querySelector<HTMLElement>(".piece-shape");
      break;
    }
  }
  if (!shape || !event.dataTransfer) return;
  const shapeStyle = window.getComputedStyle(shape);
  const columnTracks = shapeStyle.gridTemplateColumns.trim().split(/\s+/);
  const rowTracks = shapeStyle.gridTemplateRows.trim().split(/\s+/);
  const cellWidth = Number.parseFloat(columnTracks[0] ?? "17px") || 17;
  const cellHeight = Number.parseFloat(rowTracks[0] ?? "17px") || 17;
  const columnGap = Number.parseFloat(shapeStyle.columnGap) || 0;
  const rowGap = Number.parseFloat(shapeStyle.rowGap) || 0;
  const paddingLeft = Number.parseFloat(shapeStyle.paddingLeft) || 0;
  const paddingTop = Number.parseFloat(shapeStyle.paddingTop) || 0;
  event.dataTransfer.setDragImage(
    shape,
    Math.round(
      paddingLeft + hotspotCell[0] * (cellWidth + columnGap) + cellWidth / 2,
    ),
    Math.round(
      paddingTop + hotspotCell[1] * (cellHeight + rowGap) + cellHeight / 2,
    ),
  );
}

// 开始拖动托盘拼块时只显示拼块图形，并保存拖放来源。
function handleDragStart(event: DragEvent, piece: PuzzlePiece): void {
  if (isPlaced(piece.id)) {
    event.preventDefault();
    return;
  }
  selectedPlacedPiece.value = null;
  activePieceId.value = piece.id;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData(
      "text/plain",
      JSON.stringify({ source: "tray", pieceId: piece.id } satisfies PieceDragPayload),
    );
    setPieceDragImage(event, piece.id);
  }
}

// 开始拖动棋盘拼块时记录被抓取格相对拼块左上角的偏移。
function handlePlacedDragStart(event: DragEvent, cell: BoardCell): void {
  const pieceId = cell.pieceId;
  if (!pieceId) {
    event.preventDefault();
    return;
  }
  const placement = findPlacedPiece(pieceId);
  if (!placement) {
    event.preventDefault();
    return;
  }
  const offsetX = cell.x - placement.x;
  const offsetY = cell.y - placement.y;
  activePieceId.value = null;
  selectedPlacedPiece.value = {
    pieceId,
    offsetX,
    offsetY,
    pivotX: cell.x,
    pivotY: cell.y,
  };
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData(
      "text/plain",
      JSON.stringify({
        source: "board",
        pieceId,
        offsetX,
        offsetY,
      } satisfies PieceDragPayload),
    );
    setPieceDragImage(event, pieceId, [offsetX, offsetY]);
  }
}

// 读取拖动内容后，将托盘拼块放下或移动棋盘拼块。
function handleDrop(x: number, y: number, event: DragEvent): void {
  const raw = event.dataTransfer?.getData("text/plain");
  if (!raw) {
    feedback.value = "没有识别到拖动的拼块。";
    return;
  }
  let payload: PieceDragPayload;
  try {
    const parsed = JSON.parse(raw) as Partial<PieceDragPayload>;
    if (
      typeof parsed.pieceId !== "string" ||
      (parsed.source !== "tray" && parsed.source !== "board")
    ) {
      feedback.value = "没有识别到拖动的拼块。";
      return;
    }
    payload = parsed as PieceDragPayload;
  } catch {
    feedback.value = "没有识别到拖动的拼块。";
    return;
  }
  if (payload.source === "tray") {
    placePieceAt(payload.pieceId, x, y);
    return;
  }
  if (typeof payload.offsetX !== "number" || typeof payload.offsetY !== "number") {
    feedback.value = "没有识别到拼块的抓取位置。";
    return;
  }
  movePlacedPieceAt(
    payload.pieceId,
    x,
    y,
    payload.offsetX,
    payload.offsetY,
  );
}

// 恢复上一次放置、移动或旋转之前的完整棋盘状态。
function undoPlacement(): void {
  const previous = history.value[history.value.length - 1];
  if (!previous) return;
  history.value = history.value.slice(0, -1);
  const restored: PlacedPiece[] = [];
  const restoredRotations = { ...rotations.value };
  for (const placement of previous) {
    restored.push({ ...placement });
    restoredRotations[placement.pieceId] = placement.rotation;
  }
  placements.value = restored;
  rotations.value = restoredRotations;
  selectedPlacedPiece.value = null;
  activePieceId.value = null;
  for (const piece of level.value.pieces) {
    if (!isPlaced(piece.id)) {
      activePieceId.value = piece.id;
      break;
    }
  }
  if (!complete.value) startLevelTimer();
  feedback.value = "已撤回上一步操作，可以继续调整。";
}

// 清空当前关卡的拼放结果、撤回记录和旋转状态。
function resetLevel(): void {
  resetLevelTimer();
  placements.value = [];
  history.value = [];
  selectedPlacedPiece.value = null;
  rotations.value = {};
  activePieceId.value = level.value.pieces[0]?.id ?? null;
  feedback.value = "棋盘已清空，重新开始吧。";
}

// 切换关卡后清空进度，并选中该关的第一块拼图。
function changeLevel(value: number | string): void {
  const nextIndex = Number(value);
  if (!Number.isInteger(nextIndex) || nextIndex < 0 || nextIndex >= levels.length)
    return;
  resetLevelTimer();
  levelIndex.value = nextIndex;
  placements.value = [];
  history.value = [];
  selectedPlacedPiece.value = null;
  rotations.value = {};
  activePieceId.value = levels[nextIndex]?.pieces[0]?.id ?? null;
  feedback.value = "拖动拼块到棋盘，或先选中拼块再点落点；右键可旋转。";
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

    <nav class="level-picker" aria-label="选择关卡">
      <strong>选择关卡</strong>
      <div class="level-picker-buttons">
        <el-button
          v-for="(item, index) in levels"
          :key="item.id"
          :type="index === levelIndex ? 'primary' : 'default'"
          :aria-label="'第 ' + (index + 1) + ' 关：' + item.title"
          :aria-pressed="index === levelIndex"
          :title="item.title"
          @click="changeLevel(index)"
        >
          {{ index + 1 }}
        </el-button>
      </div>
    </nav>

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
                  'is-selected':
                    !!cell.pieceId &&
                    selectedPlacedPiece?.pieceId === cell.pieceId,
                  'is-invalid': invalidCellKeys.has(cell.x + ',' + cell.y),
                },
                cell.color ? 'piece-' + cell.color : '',
              ]"
              :draggable="!!cell.pieceId"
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
                      : '，空格') +
                (selectedPlacedPiece?.pieceId === cell.pieceId
                  ? '，已选中，可拖动或右键旋转'
                  : '') +
                (invalidCellKeys.has(cell.x + ',' + cell.y)
                  ? '，不符合关卡目标'
                  : '')
              "
              @click="handleBoardClick(cell.x, cell.y)"
              @contextmenu.prevent="handleBoardContextMenu(cell.x, cell.y)"
              @dragstart="handlePlacedDragStart($event, cell)"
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
            <span>右键旋转；棋盘拼块可拖动，触屏点选后移动</span>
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
            :data-piece-id="piece.id"
            :disabled="isPlaced(piece.id) || complete"
            draggable="true"
            @click="selectPiece(piece)"
            @contextmenu.prevent="rotateTrayPiece(piece.id)"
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
            :disabled="!activePieceId && !selectedPlacedPiece"
            @click="rotateSelected"
          >
            旋转 90°
          </el-button>
          <el-button :disabled="history.length === 0" @click="undoPlacement">
            撤回
          </el-button>
          <el-button
            v-if="hintAvailable"
            type="warning"
            plain
            @click="revealAnswer"
          >
            查看答案
          </el-button>
        </div>
        <p v-if="goalWarning" class="polyomino-warning" role="alert">
          {{ goalWarning }}
        </p>
        <p class="polyomino-feedback" aria-live="polite">{{ feedback }}</p>
      </aside>
    </div>

    <el-dialog
      v-if="showAnswer"
      v-model="showAnswer"
      :title="'第 ' + (levelIndex + 1) + ' 关答案'"
      width="min(540px, 92vw)"
    >
      <p class="answer-description">
        彩色格显示各拼块的正确摆法。关闭后，你当前的布局会保留。
      </p>
      <div
        class="polyomino-board answer-board"
        :style="{
          gridTemplateColumns: 'repeat(' + level.size + ', minmax(0, 1fr))',
        }"
        role="img"
        aria-label="本关完整答案布局"
      >
        <template v-for="row in answerBoard" :key="'answer-row-' + row[0]?.y">
          <div
            v-for="cell in row"
            :key="'answer-' + cell.x + '-' + cell.y"
            class="board-cell"
            :class="[
              {
                'is-blocked': cell.blocked,
                'is-target': cell.target && !cell.pieceId,
                'is-occupied': !!cell.pieceId,
              },
              cell.color ? 'piece-' + cell.color : '',
            ]"
          >
            <span v-if="cell.blocked" class="blocked-mark">×</span>
            <span
              v-else-if="cell.target && !cell.pieceId"
              class="target-mark"
            ></span>
          </div>
        </template>
      </div>
      <div class="answer-legend" aria-label="拼块颜色图例">
        <span v-for="piece in level.pieces" :key="'answer-piece-' + piece.id">
          <i :class="'piece-' + piece.color"></i>{{ piece.name }}
        </span>
      </div>
    </el-dialog>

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
.level-picker {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 9px 12px;
  margin-bottom: 16px;
  border: 1px solid var(--app-border);
  border-radius: 12px;
  background: var(--app-card);
}
.level-picker > strong {
  color: var(--app-heading);
  font-size: 12px;
}
.level-picker-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.level-picker-buttons :deep(.el-button) {
  width: 34px;
  height: 34px;
  padding: 0;
  margin: 0;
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
.answer-board {
  margin-bottom: 12px;
}
.answer-board .board-cell:hover {
  transform: none;
}
.answer-description {
  margin: 0 0 12px;
  color: var(--app-muted);
  font-size: 13px;
  line-height: 1.5;
}
.answer-legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px 14px;
  color: var(--app-muted-strong);
  font-size: 12px;
}
.answer-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.answer-legend i {
  width: 12px;
  height: 12px;
  border: 1px solid #ffffffaa;
  border-radius: 3px;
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
  cursor: grab;
}
.board-cell.is-invalid {
  border: 2px solid #c94c45;
  box-shadow: inset 0 0 0 2px #ffffff55, 0 2px 6px #c94c4533;
}
.board-cell.is-selected {
  z-index: 2;
  outline: 3px solid #e5aa48;
  outline-offset: -3px;
  cursor: grabbing;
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
.polyomino-warning {
  margin: 10px 0 0;
  padding: 8px 10px;
  border: 1px solid #e2a49f;
  border-radius: 8px;
  background: #fff1ef;
  color: #a73b35;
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
