<script setup lang="ts">
import { ref, computed, onUnmounted } from "vue";
import { readRecord, saveRecord } from "../../shared/storage";
const symbols = ["🍋", "🍒", "🥑", "🍇", "🍊", "🥝", "🍓", "🫐"];
const cards = ref<string[]>([]),
  open = ref<number[]>([]),
  matched = ref<number[]>([]),
  moves = ref(0),
  best = ref(readRecord("memory")),
  locked = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
// 计算是否已找齐所有配对。
const done = computed(() => matched.value.length === 16);
// 使用 Fisher–Yates 洗牌并重置本局。
function reset() {
  clearTimeout(timer);
  cards.value = [...symbols, ...symbols];
  for (let i = cards.value.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards.value[i], cards.value[j]] = [cards.value[j]!, cards.value[i]!];
  }
  open.value = [];
  matched.value = [];
  moves.value = 0;
  locked.value = false;
}
// 翻牌后检查配对，不匹配时留出观察时间。
function flip(i: number) {
  if (locked.value || open.value.includes(i) || matched.value.includes(i))
    return;
  open.value.push(i);
  if (open.value.length !== 2) return;
  moves.value++;
  if (cards.value[open.value[0]!] === cards.value[open.value[1]!]) {
    matched.value.push(...open.value);
    open.value = [];
    if (done.value && (!best.value || moves.value < best.value)) {
      best.value = moves.value;
      saveRecord("memory", best.value);
    }
  } else {
    locked.value = true;
    timer = setTimeout(() => {
      /* 延迟收起不匹配的卡牌。 */ open.value = [];
      locked.value = false;
    }, 850);
  }
}
// 离开页面时清理翻牌定时器。
onUnmounted(() => {
  clearTimeout(timer);
});
reset();
</script>
<template>
  <div class="game-status">
    <strong aria-live="polite">{{
      done
        ? `全部配对成功！用了 ${moves} 步`
        : `${moves} 步 · 已配对 ${matched.length / 2} / 8`
    }}</strong
    ><el-button @click="reset">重新开始</el-button>
  </div>
  <div class="memory-board">
    <button
      v-for="(card, i) in cards"
      :key="i"
      :class="{
        revealed: open.includes(i) || matched.includes(i),
        matched: matched.includes(i),
      }"
      :disabled="locked || matched.includes(i) || open.includes(i)"
      :aria-label="
        open.includes(i) || matched.includes(i) ? card : `翻开第 ${i + 1} 张牌`
      "
      @click="flip(i)"
    >
      {{ open.includes(i) || matched.includes(i) ? card : "✦" }}
    </button>
  </div>
  <p class="game-note">最佳纪录：{{ best ? `${best} 步` : "等你来创造" }}</p>
</template>
