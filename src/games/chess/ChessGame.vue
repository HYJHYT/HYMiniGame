<script setup lang="ts">
import { ref, shallowRef, computed } from "vue";
import BattleMode from "../../shared/BattleMode.vue";
import { useBoardCompanion } from "../../ai/useBoardCompanion";
import AiBattleNote from "../../ai/components/AiBattleNote.vue";

import { useWorkerTurn } from "../../shared/useWorkerTurn";
import type { ChessChoice } from "./ai";
import {
  Chess,
  GLYPHS,
  NAMES,
  square,
  status,
  type Square,
  type PieceSymbol,
} from "./engine";
const game = shallowRef(new Chess()),
  version = ref(0),
  selected = ref<Square | null>(null),
  last = ref<Square[]>([]),
  promotion = ref<{ from: Square; to: Square } | null>(null);
const choices: PieceSymbol[] = ["q", "r", "b", "n"];
const mode = ref("computer");
// 黑方由电脑控制，终局立即解除搜索资格。
const computerTurn = computed(() => {
  version.value;
  return (
    mode.value === "computer" &&
    game.value.turn() === "b" &&
    !game.value.isGameOver()
  );
});
// 读取当前回合供异步结果验证。
function enabled(): boolean {
  return computerTurn.value;
}
// 传递完整对局历史，保留重复局面信息。
function payload(): string {
  return game.value.pgn();
}
// 使用构建工具管理独立 Worker 入口。
function worker(): Worker {
  return new Worker(new URL("./ai.worker.ts", import.meta.url), {
    type: "module",
  });
}
// 后台结果再次匹配当前合法着，杜绝过期或异常结果误落子。
function applyComputer(choice: ChessChoice): void {
  const legal = game.value
    .moves({ verbose: true })
    .find(
      (m) =>
        m.from === choice.from &&
        m.to === choice.to &&
        m.promotion === choice.promotion,
    );
  if (legal) move(legal.from, legal.to, legal.promotion);
  else fallback();
}
// 搜索不可用时保持对局可继续，选取当前第一步合法着。
function fallback(): void {
  if (!enabled()) return;
  const legal = game.value.moves({ verbose: true })[0];
  if (legal) move(legal.from, legal.to, legal.promotion);
}
const { request, cancel, notice } = useWorkerTurn(
  enabled,
  payload,
  worker,
  applyComputer,
  fallback,
);
// 规则库实例原地更新，版本号用于刷新派生的棋盘及状态。
const board = computed(() => {
  version.value;
  return game.value.board().flat();
});
// 提供带升变信息的合法着列表，不自行复制易位和吃过路兵规则。
const moves = computed(() => {
  version.value;
  return selected.value
    ? game.value.moves({ square: selected.value, verbose: true })
    : [];
});
// 汇总当前局面提示。
const message = computed(() => {
  version.value;
  return status(game.value);
});
// 终局后锁定棋盘。
const done = computed(() => {
  version.value;
  return game.value.isGameOver();
});
// 执行规则库已经验证的着法，完成后清除选择及待升变状态。
function move(from: Square, to: Square, promote?: PieceSymbol): void {
  game.value.move({ from, to, promotion: promote });
  last.value = [from, to];
  selected.value = null;
  promotion.value = null;
  version.value++;
  changed();
  request();
}
// 选择己方棋子，合法升变着先等待玩家选后、车、象或马。
function select(index: number): void {
  if (done.value || promotion.value || computerTurn.value || aiTurn.value)
    return;
  const target = square(index),
    piece = game.value.get(target);
  if (piece?.color === game.value.turn()) {
    selected.value = selected.value === target ? null : target;
    return;
  }
  const candidate = moves.value.find((item) => item.to === target);
  if (!candidate || !selected.value) return;
  if (candidate.promotion) {
    promotion.value = { from: selected.value, to: target };
    changed();
  } else move(selected.value, target);
}
// 玩家明确选择升变棋子后才完成该步。
function promote(kind: PieceSymbol): void {
  if (promotion.value) move(promotion.value.from, promotion.value.to, kind);
}
// 重新开始同时取消尚未完成的升变选择。
function reset(): void {
  cancel();
  notice.value = "";
  game.value = new Chess();
  version.value++;
  selected.value = null;
  last.value = [];
  promotion.value = null;
  changed();
}
// 为方格提供坐标和棋子名称。
function label(index: number): string {
  const p = board.value[index];
  return `${square(index)}，${p ? (p.color === "w" ? "白" : "黑") + NAMES[p.type] : "空位"}`;
}
// UCI式动作编号包含升变棋种，易位与吃过路兵完全复用chess.js合法着。
const { aiTurn, hintTargets, hintText, changed } = useBoardCompanion({
  game: "chess",
  rules:
    "标准国际象棋，1白先手、2黑。支持易位、吃过路兵、升变为后车象马；将死判负，逼和、子力不足、三次重复和五十回合自动和棋。坐标a1至h8。",
  sides: ["白方", "黑方"],
  mode,
  turn: () => {
    version.value;
    return game.value.turn() === "w" ? 1 : 2;
  },
  result: () => (done.value ? message.value : null),
  canAct: () => !promotion.value,
  state: () => {
    version.value;
    return {
      fen: game.value.fen(),
      pgn: game.value.pgn(),
      board: game.value.board(),
      lastMove: last.value,
    };
  },
  actions: () =>
    game.value.moves({ verbose: true }).map((m) => ({
      id: `${m.from}${m.to}${m.promotion ?? ""}`,
      label: `${m.from} → ${m.to}${m.promotion ? ` 升变为${NAMES[m.promotion]}` : ""} (${m.san})`,
      value: m,
      targets: [m.from, m.to],
    })),
  apply: (m) => move(m.from, m.to, m.promotion),
});
</script>
<template>
  <BattleMode v-model="mode" ai-enabled @change="reset" />
  <AiBattleNote :mode="mode" :ai-turn="aiTurn" side="黑方" :hint="hintText" />
  <div class="game-status">
    <strong aria-live="polite">{{
      promotion
        ? "请选择兵升变的棋子"
        : aiTurn
          ? "轮到 AI 黑方…"
          : computerTurn
            ? "电脑思考中…"
            : message
    }}</strong><el-button @click="reset">重新开始</el-button>
  </div>
  <div
    v-if="promotion"
    class="promotion"
    role="group"
    aria-label="选择升变棋子"
  >
    <el-button v-for="kind in choices" :key="kind" @click="promote(kind)"
      >升变为{{ NAMES[kind] }}</el-button
    >
  </div>
  <div class="chess-board" role="group" aria-label="国际象棋棋盘">
    <button
      v-for="(piece, i) in board"
      :key="i"
      :disabled="done || !!promotion || computerTurn || aiTurn"
      :aria-label="label(i)"
      :aria-pressed="selected === square(i)"
      :class="{
        'ai-hint': hintTargets.includes(square(i)),
        dark: (Math.floor(i / 8) + (i % 8)) % 2 === 1,
        selected: selected === square(i),
        legal: moves.some((move) => move.to === square(i)),
        last: last.includes(square(i)),
      }"
      @click="select(i)"
    >
      <span
        v-if="piece"
        class="chess-piece"
        :class="piece.color === 'w' ? 'white-piece' : 'black-piece'"
        >{{ GLYPHS[piece.color][piece.type] }}</span><i
        v-else-if="moves.some((move) => move.to === square(i))"
      ></i
      ><small v-if="i % 8 === 0" class="rank">{{ 8 - Math.floor(i / 8) }}</small
      ><small v-if="i >= 56" class="file">{{ "abcdefgh"[i % 8] }}</small>
    </button>
  </div>
  <p class="game-note">
    白方先行 ·
    {{
      mode === "ai"
        ? "你执白，AI执黑"
        : mode === "computer"
          ? "你执白，电脑执黑 · 休闲难度"
          : "本地双人"
    }}
    · 点击棋子查看合法落点<br />支持易位、吃过路兵与升变；三次重复和五十回合自动判和
  </p>
  <p v-if="notice" class="game-note" role="status">{{ notice }}</p>
</template>
<style scoped>
.chess-board {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  max-width: 480px;
  aspect-ratio: 1;
  margin: auto;
  border: 7px solid #52654a;
  border-radius: 8px;
  overflow: hidden;
}
.chess-board button {
  position: relative;
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  background: #edf0db;
}
.chess-board .dark {
  background: #879d72;
}
.chess-piece {
  font-family: "Segoe UI Symbol", "Arial Unicode MS", serif;
  font-size: clamp(29px, 4vw, 49px);
  line-height: 1;
  z-index: 1;
}
.white-piece {
  color: #fffefa;
  text-shadow:
    1px 1px 1px #22372b,
    -1px -1px 1px #22372b;
}
.black-piece {
  color: #243c30;
}
.chess-board .selected {
  background: #d9b969;
}
.chess-board .last {
  box-shadow: inset 0 0 0 3px #d4b34c99;
}
.chess-board .legal {
  outline: 3px solid #376247;
  outline-offset: -3px;
}
.chess-board i {
  width: 22%;
  height: 22%;
  background: #294d3d55;
  border-radius: 50%;
}
.chess-board small {
  position: absolute;
  font: 9px sans-serif;
  color: #314932;
}
.rank {
  top: 2px;
  left: 3px;
}
.file {
  bottom: 1px;
  right: 3px;
}
.promotion {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
.promotion .el-button {
  margin: 0;
}
</style>
