<script setup lang="ts">
import { ref } from "vue";
import { ElRadioGroup, ElRadioButton } from "element-plus";
import SoloSnake from "./SoloSnake.vue";
import SnakeRace from "./SnakeRace.vue";
const mode = ref("race");
</script>
<template>
  <div class="snake-mode">
    <el-radio-group v-model="mode" aria-label="贪吃蛇模式">
      <el-radio-button value="race">经典闯关</el-radio-button>
      <el-radio-button value="power">道具闯关</el-radio-button>
      <el-radio-button value="solo">单人模式</el-radio-button> </el-radio-group
    ><span>切换模式将重新开局</span>
  </div>
  <SnakeRace
    v-if="mode !== 'solo'"
    :key="mode"
    :power="mode === 'power'"
  /><SoloSnake v-else />
</template>
<style scoped>
.snake-mode {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 20px;
}
.snake-mode > span {
  color: #829078;
  font-size: 11px;
}
</style>
