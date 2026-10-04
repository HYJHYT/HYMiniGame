<script setup lang="ts">
import { name, type Board } from "./engine";
const props = withDefaults(
  defineProps<{
    board: Board;
    selected?: number;
    last?: number[];
    moves?: number[];
    hint?: number[];
    disabled?: boolean;
  }>(),
  {
    selected: -1,
    last: () => [],
    moves: () => [],
    hint: () => [],
    disabled: false,
  },
);
const emit = defineEmits<{ select: [index: number] }>();
// 统一提供棋盘位置、棋子名称与可落点的读屏说明。
function label(index: number): string {
  const p = props.board[index];
  return `${Math.floor(index / 9) + 1} 行 ${(index % 9) + 1} 列，${p ? (p.side === "red" ? "红" : "黑") + name(p) : "空位"}${props.moves.includes(index) ? "，可落子" : ""}`;
}
</script>
<template>
  <div class="xiangqi-board" role="group" aria-label="中国象棋棋盘">
    <svg viewBox="0 0 9 10" aria-hidden="true">
      <path v-for="y in 10" :key="`h${y}`" :d="`M .5 ${y - 0.5} H 8.5`" />
      <path
        v-for="x in 9"
        :key="`v${x}`"
        :d="
          x === 1 || x === 9
            ? `M ${x - 0.5} .5 V 9.5`
            : `M ${x - 0.5} .5 V 4.5 M ${x - 0.5} 5.5 V 9.5`
        "
      />
      <path
        d="M 3.5 .5 L 5.5 2.5 M 5.5 .5 L 3.5 2.5 M 3.5 7.5 L 5.5 9.5 M 5.5 7.5 L 3.5 9.5"
      />
      <text x="2.5" y="5.15">楚 河</text>
      <text x="6.5" y="5.15">汉 界</text>
    </svg>
    <button
      v-for="(piece, i) in board"
      :key="i"
      :disabled="disabled"
      :aria-label="label(i)"
      :aria-pressed="selected === i"
      :class="{
        selected: selected === i,
        legal: moves.includes(i),
        last: last.includes(i),
        hint: hint.includes(i),
      }"
      @click="emit('select', i)"
    >
      <span v-if="piece" class="xq-piece" :class="piece.side">{{
        name(piece)
      }}</span
      ><i v-else-if="moves.includes(i)"></i>
    </button>
  </div>
</template>
<style scoped>
.xiangqi-board {
  position: relative;
  display: grid;
  grid-template-columns: repeat(9, minmax(0, 1fr));
  aspect-ratio: 9/10;
  max-width: 460px;
  margin: auto;
  background: #ecd5ad;
  border-radius: 10px;
  overflow: hidden;
}
.xiangqi-board svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.xiangqi-board path {
  fill: none;
  stroke: #98764c;
  stroke-width: 0.025;
}
.xiangqi-board text {
  fill: #9b7547;
  font-size: 0.42px;
  text-anchor: middle;
  font-family: serif;
}
.xiangqi-board button {
  position: relative;
  z-index: 1;
  min-width: 0;
  padding: 0;
  display: grid;
  place-items: center;
  border: 0;
  background: transparent;
  aspect-ratio: 1;
}
.xq-piece {
  display: grid;
  place-items: center;
  width: 82%;
  height: 82%;
  background: radial-gradient(circle at 30% 20%, #fff2d0, #e7bb77);
  border: 2px solid currentColor;
  border-radius: 50%;
  font: 700 clamp(20px, 3vw, 31px)/1 serif;
  box-shadow: 1px 2px 3px #674b4340;
}
.xq-piece.red {
  color: #ac3d2e;
}
.xq-piece.black {
  color: #303d36;
}
.xiangqi-board .selected {
  background: #edb25680;
}
.xiangqi-board .legal .xq-piece {
  outline: 3px solid #759855;
  outline-offset: 1px;
}
.xiangqi-board .last {
  box-shadow: inset 0 0 0 2px #ae935a60;
}
.xiangqi-board i {
  width: 22%;
  height: 22%;
  border-radius: 50%;
  background: #55774499;
}
.xiangqi-board .hint {
  background: #bfd89c99;
}
</style>
