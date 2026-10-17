<script setup lang="ts">
defineProps<{ type: string }>();
</script>
<template>
  <div class="game-art" aria-hidden="true">
    <div v-if="type === 'twentyfour'" class="art-merge">
      <span>6</span><span>×</span><span>4</span><span>24</span>
    </div>
    <div v-else-if="type === 'puzzle'" class="art-puzzle">
      <span>☀</span><span></span><span></span><span>✿</span>
    </div>
    <div v-else-if="type === 'polyomino'" class="art-polyomino">
      <div class="polyomino-art-piece art-piece-t">
        <i></i><i></i><i></i><i></i>
      </div>
      <div class="polyomino-art-piece art-piece-l">
        <i></i><i></i><i></i>
      </div>
      <div class="polyomino-art-piece art-piece-bar">
        <i></i><i></i>
      </div>
    </div>
    <div v-else-if="type === 'sudoku'" class="art-mines art-sudoku">
      <span
        v-for="(n, i) in ['1', '', '3', '', '5', '', '7', '', '9']"
        :key="i"
        >{{ n }}</span
      >
    </div>
    <div v-else-if="type === 'breakout'" class="art-breakout">
      <div><i v-for="n in 12" :key="n"></i></div>
      <b></b><span></span>
    </div>
    <div v-else-if="type === 'brick-tide'" class="art-brick-tide">
      <div class="tide-bricks"><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <b></b><span></span>
    </div>
    <div v-else-if="type === 'mines'" class="art-mines">
      <span
        v-for="(v, i) in ['1', '⚑', '', '2', '✹', '', '', '1', '']"
        :key="i"
        >{{ v }}</span
      >
    </div>
    <div v-else-if="type === '2048'" class="art-merge">
      <span>2</span><span>8</span><span>16</span><span>2048</span>
    </div>
    <div v-else-if="type === 'match3'" class="art-match3">
      <span>🍒</span><span>🍋</span><span>🍇</span>
      <span>🥝</span><span>🍊</span><span>🫐</span>
      <span>🍇</span><span>🍒</span><span>🍋</span>
    </div>
    <div v-else-if="type === 'bubble'" class="art-bubble">
      <span v-for="(color, i) in ['coral', 'gold', 'blue', 'mint', 'violet', 'coral', 'blue', 'gold', 'mint']" :key="i" :class="`bubble-art-${color}`"></span>
      <b></b>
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
    <div v-else-if="type === 'tower'" class="art-tower">
      <span>〰</span><i></i><i></i><i></i><i></i><i></i><i></i><b></b>
    </div>
    <div v-else-if="type === 'dino'" class="art-dino">
      <span class="dino-runner">🦖</span><i></i><i></i><b>···</b>
    </div>
    <div v-else-if="type === 'skyhop'" class="art-skyhop">
      <span>🐦</span><i></i><i></i><b>☀</b>
    </div>
    <div v-else-if="type === 'shaft'" class="art-shaft">
      <i></i><i></i><i></i><b>☺</b>
    </div>
    <div v-else-if="type === 'lightsout'" class="art-lightsout">
      <span v-for="n in 9" :key="n" :class="{ lit: [1, 3, 5, 8].includes(n) }"></span>
    </div>
    <div v-else-if="type === 'reaction'" class="art-reaction">
      <span>⚡</span><i></i>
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
    <div v-else-if="type === 'connect4'" class="art-connect4">
      <span v-for="n in 21" :key="n"
        ><i
          v-if="[5, 8, 9, 12, 14, 15, 16].includes(n)"
          :class="{ yellow: [5, 9, 14].includes(n) }"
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
.art-puzzle {
  display: grid;
  grid-template-columns: repeat(2, 58px);
  gap: 5px;
  transform: rotate(-8deg);
}
.art-match3 {
  display: grid;
  grid-template-columns: repeat(3, 42px);
  gap: 5px;
  transform: rotate(-8deg);
}
.art-match3 span {
  display: grid;
  place-items: center;
  height: 42px;
  border-radius: 11px;
  background: #fff8e9;
  box-shadow: 0 4px 8px #47533b22;
  font-size: 27px;
}
.art-bubble {
  position: relative;
  display: grid;
  grid-template-columns: repeat(5, 25px);
  gap: 3px;
  width: 137px;
  padding: 8px;
  transform: rotate(-8deg);
}
.art-bubble span {
  width: 25px;
  height: 25px;
  border: 2px solid #fff9;
  border-radius: 50%;
  box-shadow: 1px 3px 4px #34463035;
}
.bubble-art-coral { background: #dd7d81; }
.bubble-art-blue { background: #7797c1; }
.bubble-art-gold { background: #e3b75e; }
.bubble-art-mint { background: #75ad8d; }
.bubble-art-violet { background: #a087b7; }
.art-bubble b {
  position: absolute;
  left: 56px;
  bottom: -12px;
  width: 24px;
  height: 28px;
  border-radius: 15px 15px 4px 4px;
  background: #617c5e;
}
.art-puzzle span {
  height: 58px;
  border-radius: 5px;
  background: #a9c5aa;
  display: grid;
  place-items: center;
  font-size: 35px;
  color: #fff1be;
}
.art-puzzle span:nth-child(2) {
  background: #d6bd84;
  transform: translate(12px, -10px) rotate(10deg);
}
.art-puzzle span:nth-child(3) {
  background: #789b86;
}
.art-puzzle span:last-child {
  background: #a08baf;
}
.art-polyomino {
  position: relative;
  width: 155px;
  height: 130px;
  transform: rotate(-8deg);
}
.polyomino-art-piece {
  position: absolute;
  display: grid;
  gap: 3px;
  grid-template-columns: repeat(3, 20px);
  grid-template-rows: repeat(2, 20px);
}
.polyomino-art-piece i {
  border: 2px solid #fff8e9;
  border-radius: 4px;
  box-shadow: inset 1px 2px #ffffff70, 1px 3px 4px #39433322;
}
.art-piece-t {
  left: 18px;
  top: 22px;
}
.art-piece-t i {
  background: #a18aba;
}
.art-piece-t i:first-child {
  grid-column: 2;
}
.art-piece-t i:nth-child(2) {
  grid-column: 1;
  grid-row: 2;
}
.art-piece-t i:nth-child(3) {
  grid-column: 2;
  grid-row: 2;
}
.art-piece-t i:nth-child(4) {
  grid-column: 3;
  grid-row: 2;
}
.art-piece-l {
  left: 78px;
  top: 29px;
}
.art-piece-l i {
  background: #d5ad57;
}
.art-piece-l i:first-child {
  grid-column: 1;
}
.art-piece-l i:nth-child(2) {
  grid-column: 1;
  grid-row: 2;
}
.art-piece-l i:nth-child(3) {
  grid-column: 2;
  grid-row: 2;
}
.art-piece-bar {
  left: 49px;
  top: 79px;
  grid-template-columns: repeat(2, 20px);
  grid-template-rows: 20px;
}
.art-piece-bar i {
  background: #80a891;
}
.art-sudoku span {
  background: #f4f3dd;
  color: #5f7e4d;
}
.art-breakout {
  width: 140px;
  height: 130px;
  position: relative;
  transform: rotate(-8deg);
}
.art-breakout > div {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
}
.art-breakout i {
  height: 15px;
  background: #b9a077;
  border-radius: 3px;
}
.art-breakout i:nth-child(-n + 4) {
  background: #ab8eaf;
}
.art-breakout b {
  position: absolute;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: #fff9dd;
  top: 82px;
  left: 77px;
  box-shadow: 0 0 0 2px #b99c60;
}
.art-breakout > span {
  position: absolute;
  bottom: 0;
  left: 40px;
  width: 64px;
  height: 10px;
  background: #6d8e58;
  border-radius: 6px;
}
.art-brick-tide {
  position: relative;
  width: 150px;
  height: 135px;
  transform: rotate(-7deg);
}
.tide-bricks {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
  width: 122px;
  margin: 0 auto;
}
.tide-bricks i {
  height: 18px;
  border: 2px solid #fff8e9;
  border-radius: 4px;
  background: #708fc1;
  box-shadow: inset 0 2px #ffffff55;
}
.tide-bricks i:nth-child(2) {
  background: #d6a74c;
}
.tide-bricks i:nth-child(3) {
  background: #b97584;
}
.tide-bricks i:nth-child(4) {
  background: #72a56d;
}
.tide-bricks i:nth-child(5) {
  background: #4b999c;
}
.tide-bricks i:nth-child(6) {
  background: #ca8069;
}
.art-brick-tide b {
  position: absolute;
  top: 65px;
  left: 85px;
  width: 16px;
  height: 16px;
  border: 3px solid #fff8e9;
  border-radius: 50%;
  background: #b17a43;
  box-shadow: 0 2px 5px #4b453a55;
}
.art-brick-tide > span {
  position: absolute;
  bottom: 8px;
  left: 38px;
  width: 74px;
  height: 11px;
  border-radius: 7px;
  background: #547f51;
}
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
.art-tower {
  position: relative;
  width: 145px;
  height: 135px;
  transform: rotate(-7deg);
}
.art-tower i {
  position: absolute;
  width: 29px;
  height: 25px;
  border: 3px solid #f8f4e8;
  border-radius: 5px;
  background: #8e80aa;
  box-shadow: 1px 3px 4px #433a5225;
}
.art-tower i:nth-of-type(1) {
  left: 52px;
  top: 16px;
}
.art-tower i:nth-of-type(2) {
  left: 80px;
  top: 16px;
  background: #c5a65c;
}
.art-tower i:nth-of-type(3) {
  left: 46px;
  top: 40px;
  background: #c5a65c;
}
.art-tower i:nth-of-type(4) {
  left: 74px;
  top: 40px;
}
.art-tower i:nth-of-type(5) {
  left: 40px;
  top: 64px;
}
.art-tower i:nth-of-type(6) {
  left: 68px;
  top: 64px;
  background: #c5a65c;
}
.art-tower b {
  position: absolute;
  left: 18px;
  top: 94px;
  width: 108px;
  height: 11px;
  border-radius: 5px;
  background: #8b7049;
}
.art-tower span {
  position: absolute;
  right: 3px;
  top: 20px;
  color: #879875;
  font-size: 29px;
  transform: rotate(8deg);
}
.art-dino {
  position: relative;
  width: 150px;
  height: 112px;
  transform: rotate(-7deg);
}
.dino-runner {
  position: absolute;
  left: 24px;
  bottom: 22px;
  font-size: 52px;
  filter: drop-shadow(2px 4px 1px #435a3730);
}
.art-dino i {
  position: absolute;
  bottom: 22px;
  right: 30px;
  width: 11px;
  height: 35px;
  border-radius: 6px 6px 2px 2px;
  background: #668b5e;
}
.art-dino i::before,
.art-dino i::after {
  position: absolute;
  content: "";
  width: 9px;
  height: 4px;
  border-radius: 4px;
  background: #668b5e;
}
.art-dino i::before {
  top: 13px;
  left: -5px;
}
.art-dino i::after {
  top: 20px;
  right: -5px;
}
.art-dino i:nth-of-type(2) {
  right: 8px;
  height: 25px;
}
.art-dino b {
  position: absolute;
  right: 0;
  top: 17px;
  color: #ba9c5c;
  font-size: 17px;
  letter-spacing: 7px;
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
.art-connect4 {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  width: 140px;
  gap: 4px;
  padding: 7px;
  border-radius: 8px;
  background: #4f7355;
  transform: rotate(-8deg);
  box-shadow: 3px 6px 10px #304c3020;
}
.art-connect4 span {
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  border-radius: 50%;
  background: #e4e5d9;
  box-shadow: inset 0 2px 3px #213b3035;
}
.art-connect4 i {
  width: 78%;
  height: 78%;
  border-radius: 50%;
  background: #d74c43;
  box-shadow: inset 0 2px 3px #ffffff99, 1px 2px 3px #162f3040;
}
.art-connect4 i.yellow {
  background: #e5af3e;
}
.art-skyhop {
  position: relative;
  width: 150px;
  height: 130px;
  transform: rotate(-8deg);
}
.art-skyhop span {
  position: absolute;
  left: 20px;
  top: 33px;
  z-index: 1;
  font-size: 43px;
}
.art-skyhop i {
  position: absolute;
  right: 22px;
  width: 27px;
  height: 48px;
  border: 3px solid #fff8e9;
  border-radius: 7px;
  background: #769d73;
}
.art-skyhop i:first-of-type {
  top: 0;
}
.art-skyhop i:nth-of-type(2) {
  bottom: 0;
}
.art-skyhop b {
  position: absolute;
  right: 5px;
  top: 2px;
  color: #e6c777;
  font-size: 26px;
}
.art-shaft {
  position: relative;
  width: 126px;
  height: 132px;
  border-right: 5px solid #c3d0b7;
  border-left: 5px solid #c3d0b7;
  background: linear-gradient(180deg, #f5f4e5, #e5ecd9);
  transform: perspective(180px) rotateX(4deg) rotate(-5deg);
}
.art-shaft i {
  position: absolute;
  left: 18px;
  width: 80px;
  height: 10px;
  border-radius: 6px;
  background: #86a476;
  box-shadow: 0 3px #566e4d;
}
.art-shaft i:nth-child(1) {
  top: 23px;
  left: 32px;
  width: 66px;
}
.art-shaft i:nth-child(2) {
  top: 63px;
  left: 10px;
}
.art-shaft i:nth-child(3) {
  top: 103px;
  left: 37px;
  width: 65px;
  background: #c7a565;
}
.art-shaft b {
  position: absolute;
  top: 42px;
  left: 64px;
  color: #d3985b;
  font-size: 28px;
  text-shadow: 1px 2px #fff8e8;
}
.art-lightsout {
  display: grid;
  grid-template-columns: repeat(3, 30px);
  gap: 7px;
  padding: 10px;
  border: 2px solid #fff8e9;
  border-radius: 12px;
  background: #7e8c79;
  transform: rotate(-8deg);
  box-shadow: 3px 6px 10px #304c3020;
}
.art-lightsout span {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: #a8b19d;
}
.art-lightsout span.lit {
  background: #f1d88c;
  box-shadow: 0 0 12px #fff1ac;
}
.art-reaction {
  position: relative;
  display: grid;
  place-items: center;
  width: 120px;
  height: 120px;
  border: 8px solid #cbd8c1;
  border-radius: 50%;
  background: #83b785;
  transform: rotate(-8deg);
  box-shadow: 3px 6px 10px #304c3020;
}
.art-reaction span {
  color: #fff7d7;
  font-size: 56px;
  filter: drop-shadow(1px 2px 2px #34543b45);
}
.art-reaction i {
  position: absolute;
  right: -9px;
  bottom: 3px;
  width: 19px;
  height: 19px;
  border: 3px solid #fff8e9;
  border-radius: 50%;
  background: #efcd79;
}
</style>
