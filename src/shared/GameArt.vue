<script setup lang="ts">
defineProps<{ type: string }>();
</script>
<template>
  <div class="game-art" aria-hidden="true">
    <div v-if="type === 'chess'" class="art-royal">
      <span>♞</span><span>♔</span>
    </div>
    <div v-else-if="type === 'xiangqi'" class="art-xiangqi">
      <span>将</span><span>帅</span>
    </div>
    <div v-else-if="type === 'snake'" class="art-snake">
      <i v-for="n in 8" :key="n"></i><b>●</b>
    </div>
    <div v-else-if="type === 'memory'" class="art-cards">
      <span>✦</span><span>🍋</span><span>✦</span><span>🍋</span>
    </div>
    <div v-else-if="type === 'link'" class="art-link">
      <span>🍒</span><b>┄┄</b><span>🍒</span><span>🍋</span><b>┄┄</b
      ><span>🍋</span>
    </div>
    <div v-else-if="type === 'tic'" class="art-tic">
      <span
        v-for="(v, i) in ['×', '', '○', '', '×', '', '○', '', '×']"
        :key="i"
        >{{ v }}</span
      >
    </div>
    <div v-else-if="type === 'reversi'" class="art-reversi">
      <span v-for="n in 16" :key="n"
        ><i
          v-if="[6, 7, 10, 11].includes(n)"
          :class="{ light: [6, 11].includes(n) }"
        ></i
      ></span>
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

<style scoped>
.art-royal,
.art-xiangqi {
  display: flex;
  align-items: center;
  gap: 12px;
  transform: rotate(-9deg);
}
.art-royal {
  font-family: "Segoe UI Symbol", serif;
  font-size: 80px;
  color: #375d44;
}
.art-royal span:last-child {
  color: #fffcec;
  text-shadow: 1px 2px 2px #3a4e39;
}
.art-xiangqi span {
  display: grid;
  place-items: center;
  width: 63px;
  height: 63px;
  border: 3px solid currentColor;
  border-radius: 50%;
  background: #ffe5b7;
  color: #354639;
  font: 700 40px serif;
  box-shadow: 2px 4px 5px #73582930;
}
.art-xiangqi span:last-child {
  color: #ae4636;
  transform: translateY(20px);
}
.art-link {
  display: grid;
  grid-template-columns: 48px 28px 48px;
  align-items: center;
  gap: 8px 0;
  transform: rotate(-8deg);
}
.art-link span {
  display: grid;
  place-items: center;
  height: 48px;
  background: #fff9e7;
  border: 2px solid #fff;
  border-radius: 8px;
  font-size: 28px;
  box-shadow: 2px 3px 4px #80674418;
}
.art-link b {
  color: #b58a4d;
  text-align: center;
  font-size: 16px;
}
.art-reversi {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  width: 126px;
  height: 126px;
  padding: 5px;
  border-radius: 7px;
  background: #4f7355;
  transform: rotate(-9deg);
  box-shadow: 3px 6px 10px #304c3020;
}
.art-reversi span {
  display: grid;
  place-items: center;
  border: 1px solid #709274;
  background: #86a281;
}
.art-reversi i {
  width: 23px;
  height: 23px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 25%, #626359, #263b30);
  box-shadow: 1px 2px 3px #38472b55;
}
.art-reversi i.light {
  background: radial-gradient(circle at 35% 25%, #fff, #e7e5d9);
}
</style>
