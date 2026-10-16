<script setup lang="ts">
// 声明关卡总数、当前关卡和已经解锁的最高关卡。
defineProps<{ total: number; unlocked: number; current: number }>();

// 将玩家选择的已解锁关卡通知对应游戏页面。
defineEmits<{ select: [level: number] }>();
</script>

<template>
  <div class="game-level-picker" role="group" aria-label="选择关卡">
    <button
      v-for="level in total"
      :key="level"
      type="button"
      :disabled="level > unlocked"
      :aria-current="level === current ? 'step' : undefined"
      :aria-label="level > unlocked ? `第 ${level} 关，未解锁` : `第 ${level} 关`"
      @click="$emit('select', level)"
    >
      <span aria-hidden="true">{{ level > unlocked ? "🔒" : level < unlocked ? "✓" : level }}</span>
    </button>
  </div>
</template>

<style scoped>
.game-level-picker {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 7px;
  margin: 0 auto 16px;
}
.game-level-picker button {
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid #d8dfce;
  border-radius: 10px;
  background: #f6f7ef;
  color: #627456;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.game-level-picker button[aria-current="step"] {
  border-color: #658357;
  background: #e3edd8;
  color: #345a39;
  font-weight: 700;
}
.game-level-picker button:disabled {
  cursor: not-allowed;
  opacity: 0.48;
}
</style>
