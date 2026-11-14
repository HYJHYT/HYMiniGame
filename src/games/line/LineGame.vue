<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import Board from "../../shared/Board.vue";
import BattleMode from "../../shared/BattleMode.vue";
import { useComputerTurn } from "../../shared/useComputerTurn";
import { chooseTicMove } from "./ticAi";
import { chooseGomokuMove } from "./gomokuAi";
import { hasWon } from "./engine";
import { createGomokuAdapter } from "./gomokuCompanion";
import {
  toolError,
  type PlaceAction,
  type ToolResult,
} from "../../ai/gameAdapter";
import {
  registerGame,
  bumpGameVersion,
  announceResult,
  retryOpponent,
} from "../../ai/useCompanion";
import {
  contextVersion,
  ready,
  connection,
  panelOpen,
  settingsOpen,
} from "../../ai/session";
const props = defineProps<{ size: number; target: number }>();
const cells = ref<number[]>(Array(props.size ** 2).fill(0)),
  player = ref(1),
  result = ref(""),
  last = ref(-1);
const mode = ref("computer");
const supportsAi = computed(() => props.size === 15 && props.target === 5);
const hintIndex = ref<number | null>(null),
  hintText = ref("");
const aiTurn = computed(
  () => mode.value === "ai" && player.value === 2 && !result.value,
);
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
  fromAgent = false,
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
  hintIndex.value = null;
  hintText.value = "";
  cells.value[i] = player.value;
  last.value = i;
  if (hasWon(cells.value, props.size, i, props.target))
    result.value = `${label.value}获胜！`;
  else if (cells.value.every(Boolean)) result.value = "棋逢对手，本局平局";
  else player.value = 3 - player.value;
  if (supportsAi.value) bumpGameVersion(!fromAgent);
  schedule();
  if (result.value && supportsAi.value) announceResult(result.value);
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
  hintIndex.value = null;
  hintText.value = "";
  if (supportsAi.value) bumpGameVersion();
}

// 坐标转换前先逐轴检查，避免越界列被转换成另一行的合法索引。
function commitAction(
  action: PlaceAction,
  side: number,
  version: number,
): ToolResult {
  if (
    !Number.isInteger(action.row) ||
    !Number.isInteger(action.col) ||
    action.row < 1 ||
    action.col < 1 ||
    action.row > props.size ||
    action.col > props.size
  )
    return toolError("ILLEGAL_ACTION", "行列必须是棋盘范围内的整数。");
  return applyMove(
    (action.row - 1) * props.size + action.col - 1,
    side,
    version,
    true,
  );
}

// 只为五子棋注册适配器；共用组件中的井字棋保留原有行为。
const adapter = createGomokuAdapter({
  snapshot: () => ({
    game: "gomoku",
    version: contextVersion.value,
    mode: mode.value,
    size: props.size,
    board: Array.from({ length: props.size }, (_, row) =>
      cells.value.slice(row * props.size, (row + 1) * props.size),
    ),
    turn: player.value,
    userSide: mode.value === "local" ? player.value : 1,
    opponentSide: mode.value === "local" ? null : 2,
    result: result.value || null,
    rules:
      "15路自由五子棋；黑先白后，无禁手，连续五子或长连获胜。坐标行列均从1开始。",
    lastMove:
      last.value < 0
        ? null
        : {
            row: Math.floor(last.value / props.size) + 1,
            col: (last.value % props.size) + 1,
          },
  }),
  commit: commitAction,
  mark: (index, explanation) => {
    hintIndex.value = index;
    hintText.value = explanation;
  },
  fallback: (version) => {
    if (!aiTurn.value) return toolError("NOT_YOUR_TURN", "当前不是AI回合。");
    const index = chooseGomokuMove(cells.value, 2);
    return index === null
      ? toolError("ILLEGAL_ACTION", "没有可用的合法落点。")
      : applyMove(index, 2, version, true);
  },
});
let unregister: (() => void) | undefined;
onMounted(() => {
  if (supportsAi.value) unregister = registerGame(adapter);
});
onUnmounted(() => unregister?.());

// 选择模型对战但尚未连接时直接打开设置，不默默使用本地电脑冒充模型。
function changeMode(): void {
  reset();
  if (mode.value === "ai" && (!ready.value || !connection.value.toolsEnabled)) {
    panelOpen.value = true;
    settingsOpen.value = true;
  }
}
</script>
<template>
  <BattleMode v-model="mode" :ai-enabled="supportsAi" @change="changeMode" />
  <p v-if="mode === 'ai'" class="game-note">
    所选模型实际决定白棋走法。{{
      ready && connection.toolsEnabled
        ? `当前模型：${connection.model}`
        : "请在AI玩伴设置中启用游戏工具并测试连接。"
    }}
    <el-button v-if="aiTurn" text @click="retryOpponent"
      >重试 AI 回合</el-button
    >
  </p>
  <div class="game-status">
    <strong aria-live="polite">{{
      result ||
      (aiTurn
        ? "轮到 AI 白棋 · 在玩伴窗口中查看状态"
        : computerTurn
          ? "电脑思考中…"
          : `轮到 ${label} 落子`)
    }}</strong><el-button @click="reset">重新开始</el-button>
  </div>
  <div v-if="size === 3" class="tic-board">
    <button
      v-for="(cell, i) in cells"
      :key="i"
      :disabled="!!result || !!cell || !!computerTurn"
      :aria-label="`第 ${i + 1} 格 ${cell ? (cell === 1 ? 'X' : 'O') : '空位'}`"
      :class="{ 'o-cell': cell === 2 }"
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
    :marked="hintIndex === null ? [] : [hintIndex]"
    @play="play"
  />
  <p v-if="hintText" class="game-note" role="status">
    提示：{{ hintText }}（仅高亮，未自动落子）
  </p>
  <p class="game-note">
    {{ size === 3 ? "三点一线，即刻获胜" : "黑棋先手 · 自由五子棋 · 无禁手" }} ·
    {{
      mode === "ai"
        ? "你执黑，所选模型执白"
        : mode === "computer"
          ? size === 3
            ? "你执 X，电脑执 O"
            : "你执黑，电脑执白"
          : "本地双人"
    }}
  </p>
</template>
