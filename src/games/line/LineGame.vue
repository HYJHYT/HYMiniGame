<script setup lang="ts">
import { ref, computed } from "vue";
import Board from "../../shared/Board.vue";
import BattleMode from "../../shared/BattleMode.vue";
import { useComputerTurn } from "../../shared/useComputerTurn";
import { chooseTicMove } from "./ticAi";
import { chooseGomokuMove } from "./gomokuAi";
import { hasWon } from "./engine";
import { toolError, type ToolResult } from "../../ai/gameAdapter";
import { contextVersion } from "../../ai/session";
import { useBoardCompanion, cellAction } from "../../ai/useBoardCompanion";
import AiBattleNote from "../../ai/components/AiBattleNote.vue";
const props = defineProps<{ size: number; target: number }>();
const cells = ref<number[]>(Array(props.size ** 2).fill(0)),
  player = ref(1),
  result = ref(""),
  last = ref(-1);
const mode = ref("computer");
const opponentTurn = computed(() => computerTurn.value || aiTurn.value);
// 电脑固定后手，胜负确定后立即停止电脑回合。
const computerTurn = computed(
  () => mode.value === "computer" && player.value === 2 && !result.value,
);
// 读取当前回合供公共调度器执行前再次检查。
function isComputerTurn(): boolean {
  return !!computerTurn.value;
}
const { schedule, cancel } = useComputerTurn(isComputerTurn, computerMove);
// 根据棋盘选择独立策略，再通过正常落子入口应用结果。
function computerMove(): void {
  const index =
    props.size === 3
      ? chooseTicMove(cells.value, player.value)
      : chooseGomokuMove(cells.value, player.value);
  if (index !== null) applyMove(index);
}
// 根据游戏类型显示棋子名称。
const label = computed(() =>
  props.size === 3
    ? player.value === 1
      ? "X"
      : "O"
    : player.value === 1
      ? "黑棋"
      : "白棋",
);
// 落子后判断胜负与平局。
function applyMove(
  i: number,
  side = player.value,
  expectedVersion = contextVersion.value,
): ToolResult {
  if (expectedVersion !== contextVersion.value)
    return toolError("STALE_STATE", "棋盘已经变化。");
  if (result.value) return toolError("GAME_OVER", "游戏已经结束。");
  if (side !== player.value)
    return toolError("NOT_YOUR_TURN", "当前不是这一方行棋。");
  if (
    !Number.isInteger(i) ||
    i < 0 ||
    i >= cells.value.length ||
    cells.value[i] !== 0
  )
    return toolError("ILLEGAL_ACTION", "落点越界或已有棋子。");
  cells.value[i] = player.value;
  last.value = i;
  if (hasWon(cells.value, props.size, i, props.target))
    result.value = `${label.value}获胜！`;
  else if (cells.value.every(Boolean)) result.value = "棋逢对手，本局平局";
  else player.value = 3 - player.value;
  changed();
  schedule();

  return {
    ok: true,
    data: {
      row: Math.floor(i / props.size) + 1,
      col: (i % props.size) + 1,
      side,
      version: contextVersion.value,
      nextTurn: result.value ? null : player.value,
      result: result.value || null,
    },
  };
}
// 电脑回合禁止玩家操作。
function play(i: number): void {
  if (!opponentTurn.value) applyMove(i);
}
// 重置棋局和当前玩家。
function reset() {
  cancel();
  cells.value = Array(props.size ** 2).fill(0);
  player.value = 1;
  result.value = "";
  last.value = -1;
  changed();
}

// 五子棋与井字棋共享行棋入口，只通过合法动作表向模型暴露落点。
const { aiTurn, hintTargets, hintText, changed } = useBoardCompanion({
  game: props.size === 3 ? "tic" : "gomoku",
  rules:
    props.size === 3
      ? "3×3井字棋，1为X先手、2为O；三子一线获胜，棋盘满则平局。"
      : "15路自由五子棋，黑先白后，无禁手，五子或长连获胜。",
  sides: props.size === 3 ? ["X", "O"] : ["黑棋", "白棋"],
  mode,
  turn: () => player.value,
  result: () => result.value || null,
  state: () => ({
    size: props.size,
    board: Array.from({ length: props.size }, (_, r) =>
      cells.value.slice(r * props.size, (r + 1) * props.size),
    ),
    lastMove: last.value,
  }),
  actions: () =>
    cells.value.flatMap((cell, i) => (cell ? [] : [cellAction(i, props.size)])),
  apply: (index) => applyMove(index).ok,
  fallback: () => {
    const index =
      props.size === 3
        ? chooseTicMove(cells.value, 2)
        : chooseGomokuMove(cells.value, 2);
    return index === null ? null : cellAction(index, props.size).id;
  },
});
</script>
<template>
  <BattleMode v-model="mode" ai-enabled @change="reset" />
  <AiBattleNote
    :mode="mode"
    :ai-turn="aiTurn"
    :side="size === 3 ? 'O' : '白棋'"
    :hint="hintText"
  />
  <div class="game-status">
    <strong aria-live="polite">{{
      result ||
      (aiTurn
        ? "轮到 AI · 在玩伴窗口中查看状态"
        : computerTurn
          ? "电脑思考中…"
          : `轮到 ${label} 落子`)
    }}</strong><el-button @click="reset">重新开始</el-button>
  </div>
  <div v-if="size === 3" class="tic-board">
    <button
      v-for="(cell, i) in cells"
      :key="i"
      :disabled="!!result || !!cell || !!opponentTurn"
      :aria-label="`第 ${i + 1} 格 ${cell ? (cell === 1 ? 'X' : 'O') : '空位'}`"
      :class="{ 'o-cell': cell === 2, 'ai-hint': hintTargets.includes(i) }"
      @click="play(i)"
    >
      {{ cell ? (cell === 1 ? "×" : "○") : "" }}
    </button>
  </div>
  <Board
    v-else
    :cells="cells"
    :size="size"
    :last="last"
    :disabled="!!result || !!opponentTurn"
    :marked="hintTargets.map(Number)"
    @play="play"
  />
  <p class="game-note">
    {{ size === 3 ? "三点一线，即刻获胜" : "黑棋先手 · 自由五子棋 · 无禁手" }} ·
    {{
      mode === "ai"
        ? size === 3
          ? "你执 X，所选模型执 O"
          : "你执黑，所选模型执白"
        : mode === "computer"
          ? size === 3
            ? "你执 X，电脑执 O"
            : "你执黑，电脑执白"
          : "本地双人"
    }}
  </p>
</template>
