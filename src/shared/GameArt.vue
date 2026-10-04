<script setup lang="ts">
defineProps<{ type: string }>();
</script>
<template>
  <div class="game-art" aria-hidden="true">
    <div v-if="type === 'mines'" class="art-mines">
      <span
        v-for="(v, i) in ['1', '⚑', '', '2', '✹', '', '', '1', '']"
        :key="i"
        >{{ v }}</span
      >
    </div>
    <div v-else-if="type === '2048'" class="art-merge">
      <span>2</span><span>8</span><span>16</span><span>2048</span>
    </div>
    <div v-else-if="type === 'tetris'" class="art-blocks">
      <i
        v-for="n in 16"
        :key="n"
        :class="{
          lit: [2, 5, 6, 7, 11, 12, 15, 16].includes(n),
          gold: [11, 12, 15, 16].includes(n),
        }"
      ></i>
    </div>
    <div v-else-if="type === 'chess'" class="art-royal">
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
.art-mines {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  width: 120px;
  gap: 4px;
  transform: rotate(-9deg);
}
.art-mines span {
  height: 36px;
  display: grid;
  place-items: center;
  background: #9eb38b;
  border: 2px solid #d7e4c8;
  border-radius: 4px;
  color: #456744;
  font-size: 21px;
  font-weight: bold;
}
.art-merge {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7px;
  transform: rotate(-9deg);
}
.art-merge span {
  display: grid;
  place-items: center;
  width: 55px;
  height: 55px;
  background: #d8dfa4;
  border-radius: 7px;
  color: #57713f;
  font-size: 25px;
  font-weight: 800;
}
.art-merge span:last-child {
  background: #bd934c;
  color: white;
  font-size: 18px;
}
.art-blocks {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
  width: 126px;
  transform: rotate(-9deg);
}
.art-blocks i {
  height: 28px;
  border-radius: 4px;
}
.art-blocks .lit {
  background: #a18aba;
  box-shadow: inset 2px 2px #d1c2df;
}
.art-blocks .gold {
  background: #d5b766;
  box-shadow: inset 2px 2px #efdfac;
}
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
