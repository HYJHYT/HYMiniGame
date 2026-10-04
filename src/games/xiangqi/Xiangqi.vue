<script setup lang="ts">
import { ref } from "vue";
import { ElRadioGroup, ElRadioButton } from "element-plus";
import NormalGame from "./NormalGame.vue";
import EndgameGame from "./endgames/EndgameGame.vue";
const mode = ref("normal");
</script>
<template>
  <el-radio-group v-model="mode" aria-label="中国象棋玩法" class="xiangqi-modes"
    ><el-radio-button value="normal">普通对战</el-radio-button
    ><el-radio-button value="endgame">残局闯关</el-radio-button></el-radio-group
  >
  <NormalGame v-if="mode === 'normal'" /><EndgameGame v-else />
</template>
<style scoped>
.xiangqi-modes {
  margin-bottom: 18px;
}
</style>
