<script setup lang="ts">
import { ElRadioGroup, ElRadioButton } from "element-plus";
defineProps<{ aiEnabled?: boolean }>();
const mode = defineModel<string>({ required: true });
const emit = defineEmits<{ change: [] }>();
// 模式更新后通知游戏重置棋盘并取消旧任务。
function change(): void {
  emit("change");
}
</script>
<template>
  <div class="battle-mode">
    <el-radio-group v-model="mode" aria-label="对战模式" @change="change">
      <el-radio-button value="computer">人机对战</el-radio-button>
      <el-radio-button value="local">双人对战</el-radio-button>
      <el-radio-button v-if="aiEnabled" value="ai">AI 对战</el-radio-button>
    </el-radio-group>
    <span>切换模式将重新开局</span>
  </div>
</template>
<style scoped>
.battle-mode {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 22px;
}
.battle-mode > span {
  color: #829078;
  font-size: 11px;
}
</style>
