<script setup lang="ts">
defineProps<{ type: string }>();
</script>
<template>
  <div class="game-art" aria-hidden="true">
    <div v-if="type === 'snake'" class="art-snake">
      <i v-for="n in 8" :key="n"></i><b>●</b>
    </div>
    <div v-else-if="type === 'memory'" class="art-cards">
      <span>✦</span><span>🍋</span><span>✦</span><span>🍋</span>
    </div>
    <div v-else-if="type === 'tic'" class="art-tic">
      <span
        v-for="(v, i) in ['×', '', '○', '', '×', '', '○', '', '×']"
        :key="i"
        >{{ v }}</span
      >
    </div>
    <div v-else class="art-grid">
      <span v-for="n in 25" :key="n"
        ><i
          v-if="
            (type === 'gomoku'
              ? [7, 12, 17, 22, 13, 18, 19]
              : [7, 8, 12, 14, 16, 18, 19]
            ).includes(n)
          "
          :class="{
            light: (type === 'gomoku'
              ? [13, 18, 19]
              : [8, 14, 18, 19]
            ).includes(n),
          }"
        ></i
      ></span>
    </div>
  </div>
</template>
