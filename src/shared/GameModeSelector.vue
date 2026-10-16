<script setup lang="ts">
// 统一定义自由练习与关卡闯关模式的选择值。
export type GameMode = "free" | "levels";

// 接收当前模式，并通过 v-model 通知游戏页面选择结果。
defineProps<{ modelValue: GameMode }>();
defineEmits<{ "update:modelValue": [value: GameMode] }>();
</script>

<template>
  <div class="game-mode-selector" role="group" aria-label="游戏模式">
    <button
      type="button"
      :aria-pressed="modelValue === 'free'"
      @click="$emit('update:modelValue', 'free')"
    >
      自由练习
    </button>
    <button
      type="button"
      :aria-pressed="modelValue === 'levels'"
      @click="$emit('update:modelValue', 'levels')"
    >
      关卡闯关
    </button>
  </div>
</template>

<style scoped>
.game-mode-selector {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-bottom: 16px;
}
.game-mode-selector button {
  padding: 7px 14px;
  border: 1px solid #d4ddc9;
  border-radius: 999px;
  background: #f6f7ef;
  color: #627456;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.game-mode-selector button[aria-pressed="true"] {
  border-color: #658357;
  background: #658357;
  color: #fff;
}
</style>
