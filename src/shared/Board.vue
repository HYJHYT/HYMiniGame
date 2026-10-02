<script setup lang="ts">
defineProps<{
  cells: number[];
  size: number;
  disabled?: boolean;
  last?: number;
  marked?: number[];
}>();
defineEmits<{ play: [index: number] }>();
</script>
<template>
  <div
    class="stone-board"
    :style="{ '--size': size }"
    role="group"
    aria-label="棋盘"
  >
    <button
      v-for="(cell, i) in cells"
      :key="i"
      class="intersection"
      :class="{ last: i === last, marked: marked?.includes(i) }"
      :disabled="disabled"
      :aria-label="`${Math.floor(i / size) + 1} 行 ${(i % size) + 1} 列，${cell === 1 ? '黑棋' : cell === 2 ? '白棋' : '空位'}`"
      @click="$emit('play', i)"
    >
      <span
        v-if="cell"
        class="stone"
        :class="cell === 1 ? 'black' : 'white'"
      ></span
      ><span v-else class="ghost"></span>
    </button>
  </div>
</template>
