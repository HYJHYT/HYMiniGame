<script setup lang="ts">
import { computed, ref } from "vue";
import BattleMode from "../../shared/BattleMode.vue";
import { useBoardCompanion } from "../../ai/useBoardCompanion";
import AiBattleNote from "../../ai/components/AiBattleNote.vue";

import { useComputerTurn } from "../../shared/useComputerTurn";
import { chooseMove } from "./ai";
import {
  CELLS,
  PLAYER_ONE,
  PLAYER_ONE_HOME,
  PLAYER_TWO,
  PLAYER_TWO_HOME,
  createBoard,
  getMoveDestinations,
  getLegalMoves,
  movePiece,
  type Player,
} from "./engine";

interface BoardCellView {
  index: number;
  x: number;
  y: number;
  q: number;
  r: number;
  piece: number;
  home: number;
}

const board = ref(createBoard());
const player = ref<Player>(PLAYER_ONE);
const winner = ref<Player | null>(null);
const focusCell = ref<number | null>(null);
const lastMove = ref<number | null>(null);
const notice = ref("");
const mode = ref("computer");

// 在电脑回合或对局结束时锁定棋盘输入。
const computerTurn = computed(
  () =>
    mode.value === "computer" &&
    player.value === PLAYER_TWO &&
    winner.value === null,
);

// 提供电脑回合状态供公共调度器执行前复核。
function isComputerTurn(): boolean {
  return computerTurn.value;
}

const { schedule: scheduleComputer, cancel: cancelComputer } = useComputerTurn(
  isComputerTurn,
  computerMove,
);

// 汇总双方当前棋子数量。
const counts = computed(() => {
  let one = 0;
  let two = 0;
  for (const piece of board.value) {
    if (piece === PLAYER_ONE) one++;
    else if (piece === PLAYER_TWO) two++;
  }
  return { one, two };
});

// 生成当前选择棋子能够移动到的所有棋位。
const destinations = computed(() =>
  focusCell.value === null
    ? []
    : getMoveDestinations(board.value, focusCell.value),
);

// 将棋盘坐标转换为适配 SVG 的绘制信息。
const boardView = computed(() => {
  const cells: BoardCellView[] = [];
  for (let index = 0; index < CELLS.length; index++) {
    const cell = CELLS[index]!;
    cells.push({
      index,
      x: 300 + (cell.q + cell.r / 2) * 38,
      y: 290 + cell.r * 33,
      q: cell.q,
      r: cell.r,
      piece: board.value[index]!,
      home: PLAYER_ONE_HOME.includes(index)
        ? PLAYER_ONE
        : PLAYER_TWO_HOME.includes(index)
          ? PLAYER_TWO
          : 0,
    });
  }
  return cells;
});

// 显示对局结果、电脑思考状态或当前走棋方。
const status = computed(() => {
  if (winner.value !== null) {
    return playerName(winner.value) + "获胜！所有棋子都已抵达对侧营地。";
  }
  if (aiTurn.value) return "轮到 AI 绿色方…";
  if (computerTurn.value) return "电脑思考中…";
  return "轮到" + playerName(player.value) + "走棋";
});

// 将双方编号转换为界面显示名称。
function playerName(value: Player): string {
  return value === PLAYER_ONE ? "金色方" : "绿色方";
}

// 为每个棋位生成包含棋子与可走状态的读屏说明。
function cellLabel(index: number): string {
  const piece = board.value[index];
  const position = CELLS[index]!;
  let state = "空位";
  if (piece === PLAYER_ONE) state = playerName(PLAYER_ONE) + "棋子";
  else if (piece === PLAYER_TWO) state = playerName(PLAYER_TWO) + "棋子";
  else if (destinations.value.includes(index)) state = "可移动到此处";
  return "棋位 " + position.q + "，" + position.r + "，" + state;
}

// 应用合法走子并更新胜负、选择状态与电脑回合。
function applyMove(from: number, to: number): void {
  if (winner.value !== null) return;
  const result = movePiece(board.value, from, to, player.value);
  if (!result) return;
  board.value = result.board;
  lastMove.value = to;
  focusCell.value = null;
  winner.value = result.winner;
  player.value = result.nextPlayer;
  notice.value =
    result.winner !== null
      ? playerName(result.winner) + "完成了全部棋子的转移。"
      : playerName(result.nextPlayer) + "请走棋。";
  changed();
  scheduleComputer();
}

// 选择己方棋子或将已选棋子移动到合法目标位置。
function play(index: number): void {
  if (computerTurn.value || aiTurn.value || winner.value !== null) return;
  if (focusCell.value !== null && destinations.value.includes(index)) {
    applyMove(focusCell.value, index);
    return;
  }
  if (board.value[index] === player.value) {
    focusCell.value = focusCell.value === index ? null : index;
    return;
  }
  if (board.value[index] === 0) focusCell.value = null;
}

// 延迟后由电脑选择走法，并通过统一入口应用结果。
function computerMove(): void {
  if (!computerTurn.value) return;
  const move = chooseMove(board.value, player.value);
  if (move) applyMove(move.from, move.to);
}

// 重新开局并取消旧棋局等待中的电脑任务。
function reset(): void {
  cancelComputer();
  board.value = createBoard();
  player.value = PLAYER_ONE;
  winner.value = null;
  focusCell.value = null;
  lastMove.value = null;
  notice.value = "";
  changed();
}
// 连续跳跃的合法终点由引擎枚举，不让模型自行修改路径或棋盘。
const { aiTurn, hintTargets, hintText, changed } = useBoardCompanion({
  game: "checkers",
  rules:
    "双人中国跳棋，各10子。1金色、2绿色。单步相邻移动或连续跳跃，跳过任意棋子但不吃子。全部进入对侧营地获胜。棋位id是数组索引，q/r为轴坐标。",
  sides: ["金色方", "绿色方"],
  mode,
  turn: () => player.value,
  result: () =>
    winner.value === null ? null : `${playerName(winner.value)}获胜`,
  state: () => ({
    board: board.value,
    cells: CELLS,
    homes: [PLAYER_ONE_HOME, PLAYER_TWO_HOME],
    lastMove: lastMove.value,
  }),
  actions: () =>
    getLegalMoves(board.value, player.value).map((m) => ({
      id: `move:${m.from}:${m.to}`,
      label: `棋位 ${m.from} (${CELLS[m.from]!.q},${CELLS[m.from]!.r}) → ${m.to} (${CELLS[m.to]!.q},${CELLS[m.to]!.r})`,
      value: m,
      targets: [m.from, m.to],
    })),
  apply: (m) => applyMove(m.from, m.to),
  fallback: () => {
    const m = chooseMove(board.value, player.value);
    return m ? `move:${m.from}:${m.to}` : null;
  },
});
</script>

<template>
  <BattleMode v-model="mode" ai-enabled @change="reset" />
  <AiBattleNote :mode="mode" :ai-turn="aiTurn" side="绿色方" :hint="hintText" />
  <div class="game-status">
    <strong aria-live="polite">{{ status }}</strong>
    <el-button @click="reset">重新开始</el-button>
  </div>
  <div class="checkers-score" aria-label="双方棋子数量">
    <span :class="{ active: !winner && player === PLAYER_ONE }">
      <i class="checkers-piece gold"></i>
      {{ mode === "computer" ? "你 · 金色方" : "金色方" }}
      <b>{{ counts.one }}</b>
    </span>
    <span :class="{ active: !winner && player === PLAYER_TWO }">
      <i class="checkers-piece green"></i>
      {{
        mode === "ai"
          ? "AI · 绿色方"
          : mode === "computer"
            ? "电脑 · 绿色方"
            : "绿色方"
      }}
      <b>{{ counts.two }}</b>
    </span>
  </div>
  <div class="checkers-board">
    <svg
      viewBox="0 0 600 580"
      role="group"
      aria-label="中国跳棋棋盘"
      class="checkers-svg"
    >
      <rect
        x="4"
        y="4"
        width="592"
        height="572"
        rx="25"
        class="checkers-board-bg"
      />
      <g
        v-for="cell in boardView"
        :key="cell.index"
        class="checkers-cell"
        :class="{
          selected: focusCell === cell.index,
          'ai-hint': hintTargets.includes(cell.index),
          reachable: destinations.includes(cell.index),
          'home-one': cell.home === PLAYER_ONE,
          'home-two': cell.home === PLAYER_TWO,
          'last-move': lastMove === cell.index,
          'has-piece': cell.piece !== 0,
        }"
        role="button"
        :tabindex="winner === null && !computerTurn && !aiTurn ? 0 : -1"
        :aria-label="cellLabel(cell.index)"
        :aria-disabled="winner !== null || computerTurn || aiTurn"
        @click="play(cell.index)"
        @keydown.enter.stop.prevent="play(cell.index)"
        @keydown.space.stop.prevent="play(cell.index)"
      >
        <circle class="checkers-hole" :cx="cell.x" :cy="cell.y" r="14" />
        <circle
          v-if="destinations.includes(cell.index)"
          class="checkers-move-hint"
          :cx="cell.x"
          :cy="cell.y"
          r="4"
        />
        <circle
          v-if="cell.piece !== 0"
          class="checkers-piece"
          :class="cell.piece === PLAYER_ONE ? 'gold' : 'green'"
          :cx="cell.x"
          :cy="cell.y"
          r="10.5"
        />
        <circle
          v-if="cell.piece !== 0"
          class="checkers-piece-shine"
          :cx="cell.x - 3"
          :cy="cell.y - 3.5"
          r="2.3"
        />
      </g>
    </svg>
  </div>
  <p class="checkers-notice" role="status">
    {{
      notice || "点击己方棋子，再点击圆点位置；可单步移动或连续跳过任意棋子。"
    }}
  </p>
  <p class="game-note">
    双方各 10 枚棋子 · 单步或连续跳跃 ·
    {{
      mode === "ai"
        ? "你执金色，AI执绿色"
        : mode === "computer"
          ? "你执金色，电脑执绿色"
          : "本地双人"
    }}
  </p>
</template>

<style scoped>
.checkers-score {
  display: flex;
  justify-content: center;
  gap: 14px;
  margin-bottom: 16px;
}
.checkers-score > span {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 13px;
  border: 1px solid transparent;
  border-radius: 10px;
  font-size: 13px;
}
.checkers-score > .active {
  background: #edf2e5;
  border-color: #9eb490;
}
.checkers-score b {
  min-width: 18px;
  font-size: 17px;
}
.checkers-piece {
  display: block;
  border-radius: 50%;
  box-shadow:
    inset 0 2px 3px #ffffff99,
    1px 3px 4px #162f3040;
}
.checkers-score .checkers-piece {
  width: 21px;
  height: 21px;
}
.checkers-piece.gold {
  fill: #e5a64f;
  background: radial-gradient(circle at 32% 25%, #ffe3a1, #d28b35 78%);
  stroke: #b8772d;
}
.checkers-piece.green {
  fill: #5f8f70;
  background: radial-gradient(circle at 32% 25%, #a7d3a9, #477356 78%);
  stroke: #365e45;
}
.checkers-board {
  width: min(100%, 600px);
  margin: 0 auto;
  overflow: hidden;
  border-radius: 25px;
  background: linear-gradient(145deg, #eff0e4, #e4e9dc);
  box-shadow:
    0 7px 18px #274b3020,
    inset 0 1px 2px #ffffffaa;
}
.checkers-svg {
  display: block;
  width: 100%;
  height: auto;
  touch-action: manipulation;
}
.checkers-board-bg {
  fill: #e9ecdf;
  stroke: #d9dfd1;
  stroke-width: 2;
}
.checkers-cell {
  cursor: pointer;
  outline: none;
}
.checkers-hole {
  fill: #a9b9a2;
  stroke: #8da18a;
  stroke-width: 1.2;
  transition:
    fill 120ms ease,
    stroke 120ms ease;
}
.home-one .checkers-hole {
  fill: #ead8b9;
  stroke: #d6bc8e;
}
.home-two .checkers-hole {
  fill: #c8d9c8;
  stroke: #a4bea7;
}
.checkers-cell.reachable .checkers-hole,
.checkers-cell:not(.has-piece):hover .checkers-hole {
  fill: #c4d5af;
  stroke: #829c73;
}
.checkers-move-hint {
  fill: #69865e;
  pointer-events: none;
}
.checkers-cell.selected .checkers-hole,
.checkers-cell:focus-visible .checkers-hole {
  stroke: #d18b43;
  stroke-width: 3;
}
.checkers-piece {
  stroke-width: 1.2;
  pointer-events: none;
  transition:
    cx 150ms ease,
    cy 150ms ease;
}
.checkers-piece-shine {
  fill: #fff9e6a8;
  pointer-events: none;
}
.checkers-cell.last-move .checkers-piece {
  stroke: #fff3ca;
  stroke-width: 2.5;
}
.checkers-notice {
  min-height: 22px;
  margin: 15px 0 0;
  color: #607854;
  font-size: 12px;
  line-height: 1.8;
  text-align: center;
}
@media (max-width: 460px) {
  .checkers-score {
    gap: 5px;
  }
  .checkers-score > span {
    gap: 6px;
    padding: 8px;
    font-size: 12px;
  }
  .checkers-board {
    border-radius: 16px;
  }
}
</style>
