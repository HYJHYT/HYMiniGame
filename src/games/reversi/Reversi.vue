<script setup lang="ts">
import { computed, ref } from "vue";
import BattleMode from "../../shared/BattleMode.vue";
import { useBoardCompanion, cellAction } from "../../ai/useBoardCompanion";
import AiBattleNote from "../../ai/components/AiBattleNote.vue";

import { useComputerTurn } from "../../shared/useComputerTurn";
import { chooseMove } from "./ai";
import {
  SIZE,
  createBoard,
  legalMoves,
  countStones,
  playMove,
  type Player,
} from "./engine";

const board = ref(createBoard());
const player = ref<Player>(1);
const last = ref(-1);
const finished = ref(false);
const notice = ref("");
const mode = ref("computer");
// 电脑执白；电脑回合立即锁定玩家输入，不依赖计时器是否已经启动。
const computerTurn = computed(
  () => mode.value === "computer" && player.value === 2 && !finished.value,
);
// 读取电脑回合状态供公共调度器核对。
function isComputerTurn(): boolean {
  return computerTurn.value;
}
const { schedule: scheduleComputer, cancel: cancelComputer } = useComputerTurn(
  isComputerTurn,
  computerMove,
);
// 计算当前可落子位置，终局后清空提示。
const moves = computed(() =>
  finished.value ? [] : legalMoves(board.value, player.value),
);
// 从棋盘派生实时比分，避免维护重复计数状态。
const counts = computed(() => countStones(board.value));
// 统一显示玩家名称。
function playerName(value: Player): string {
  return value === 1 ? "黑棋" : "白棋";
}
// 生成当前回合或终局结果。
const status = computed(() => {
  if (aiTurn.value) return "轮到 AI 白棋…";
  if (computerTurn.value) return "电脑思考中…";
  if (!finished.value) return `轮到${playerName(player.value)}落子`;
  const { black, white } = counts.value;
  return black === white
    ? `本局平局！${black} : ${white}`
    : `${black > white ? "黑棋" : "白棋"}获胜！${black} : ${white}`;
});
// 为格子提供行列、棋色与可落子信息，方便读屏操作。
function cellLabel(index: number): string {
  const value = board.value[index];
  const label = value
    ? playerName(value as Player)
    : moves.value.includes(index)
      ? "可落子"
      : "空位";
  return `${Math.floor(index / SIZE) + 1} 行 ${(index % SIZE) + 1} 列，${label}`;
}
// 应用合法落子，并报告翻子与自动跳过的回合。
function applyMove(index: number): void {
  if (finished.value) return;
  const move = playMove(board.value, index, player.value);
  if (!move) return;
  board.value = move.board;
  player.value = move.nextPlayer;
  last.value = index;
  finished.value = move.finished;
  notice.value = move.finished
    ? "双方均无合法落点，对局结束。"
    : move.passed
      ? `${playerName(move.passed)}无合法落点，自动跳过；${playerName(move.nextPlayer)}继续。`
      : `本手翻转 ${move.flipped} 颗棋子。`;
  changed();
  scheduleComputer();
}
// 玩家只能在自己的回合点击落子。
function play(index: number): void {
  if (computerTurn.value || aiTurn.value) return;
  applyMove(index);
}
// 延迟结束后重新核对回合，通过统一入口落子并自动衔接连续电脑回合。
function computerMove(): void {
  if (!computerTurn.value) return;
  const index = chooseMove(board.value, player.value);
  if (index !== null) applyMove(index);
}
// 恢复开局与所有显示状态。
function reset(): void {
  cancelComputer();
  board.value = createBoard();
  player.value = 1;
  last.value = -1;
  finished.value = false;
  notice.value = "";
  changed();
}
// 自动跳过无着方由原规则引擎负责，下一方可仍是AI。
const { aiTurn, hintTargets, hintText, changed } = useBoardCompanion({
  game: "reversi",
  rules:
    "8×8黑白棋，1黑先手、2白；夹住翻子，无合法着自动跳过，双方无着按子数判胜。",
  sides: ["黑棋", "白棋"],
  mode,
  turn: () => player.value,
  result: () =>
    !finished.value
      ? null
      : counts.value.black === counts.value.white
        ? "平局"
        : `${counts.value.black > counts.value.white ? "黑棋" : "白棋"}获胜`,
  state: () => ({
    size: SIZE,
    board: board.value,
    counts: counts.value,
    lastMove: last.value,
  }),
  actions: () =>
    legalMoves(board.value, player.value).map((i) => cellAction(i, SIZE)),
  apply: applyMove,
  fallback: () => {
    const i = chooseMove(board.value, player.value);
    return i === null ? null : cellAction(i, SIZE).id;
  },
});
</script>

<template>
  <BattleMode v-model="mode" ai-enabled @change="reset" />
  <AiBattleNote :mode="mode" :ai-turn="aiTurn" side="白棋" :hint="hintText" />
  <div class="game-status">
    <strong aria-live="polite">{{ status }}</strong>
    <el-button @click="reset">重新开始</el-button>
  </div>
  <div class="reversi-score" aria-label="双方棋子数量">
    <span :class="{ active: !finished && player === 1 }"
      ><i class="disc black"></i
      >{{ mode === "computer" ? "你 · 黑棋" : "黑棋" }}
      <b>{{ counts.black }}</b></span
    >
    <span :class="{ active: !finished && player === 2 }"
      ><i class="disc white"></i
      >{{
        mode === "ai"
          ? "AI · 白棋"
          : mode === "computer"
            ? "电脑 · 白棋"
            : "白棋"
      }}
      <b>{{ counts.white }}</b></span
    >
  </div>
  <div class="reversi-board" role="group" aria-label="黑白棋棋盘">
    <button
      v-for="(cell, index) in board"
      :key="index"
      :class="{
        legal: moves.includes(index),
        last: last === index,
        'ai-hint': hintTargets.includes(index),
      }"
      :aria-label="cellLabel(index)"
      :disabled="computerTurn || aiTurn || !moves.includes(index)"
      @click="play(index)"
    >
      <span
        v-if="cell"
        class="disc"
        :class="cell === 1 ? 'black' : 'white'"
      ></span>
      <span v-else-if="moves.includes(index)" class="move-hint"></span>
    </button>
  </div>
  <p class="reversi-notice" role="status">
    {{ notice || "点击圆点提示的位置，夹住对手棋子即可翻转。" }}
  </p>
  <p class="game-note">
    黑棋先手 · 棋多者胜 ·
    {{
      mode === "ai"
        ? "你执黑，AI执白"
        : mode === "computer"
          ? "你执黑，电脑执白"
          : "本地双人"
    }}
  </p>
</template>

<style scoped>
.reversi-score {
  display: flex;
  justify-content: center;
  gap: 14px;
  margin-bottom: 18px;
}
.reversi-score > span {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 13px;
  border: 1px solid transparent;
  border-radius: 10px;
  font-size: 13px;
}
.reversi-score > .active {
  background: #edf2e5;
  border-color: #9eb490;
}
.reversi-score b {
  min-width: 20px;
  font-size: 18px;
}
.disc {
  display: block;
  width: 77%;
  height: 77%;
  border-radius: 50%;
  box-shadow: 1px 3px 4px #162f3055;
  position: relative;
}
.black {
  background: radial-gradient(circle at 32% 25%, #62655f, #202c25 75%);
}
.white {
  background: radial-gradient(circle at 32% 25%, #fff, #e0e2d9 85%);
}
.reversi-score .disc {
  width: 22px;
  height: 22px;
}
.reversi-board {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  max-width: 480px;
  aspect-ratio: 1;
  margin: auto;
  padding: 7px;
  background: #345c43;
  border-radius: 9px;
  box-shadow: 0 5px 16px #244b3018;
}
.reversi-board button {
  display: grid;
  place-items: center;
  padding: 0;
  min-width: 0;
  aspect-ratio: 1;
  border: 1px solid #446c51;
  background: #638568;
}
.reversi-board button.legal:hover {
  background: #819e75;
}
.reversi-board button:focus-visible {
  outline-offset: -3px;
  z-index: 1;
}
.move-hint {
  width: 20%;
  height: 20%;
  border-radius: 50%;
  background: #d4e6bca6;
}
.last .disc::after {
  content: "";
  position: absolute;
  top: 41%;
  left: 41%;
  width: 18%;
  height: 18%;
  border-radius: 50%;
  background: #d69d69;
}
.reversi-notice {
  min-height: 22px;
  text-align: center;
  font-size: 12px;
  line-height: 1.8;
  color: #607854;
  margin: 18px 0 0;
}
</style>
