<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { readRecord, saveRecord } from "../../shared/storage";
import {
  averageReaction,
  createGame,
  recordReaction,
  registerFalseStart,
  ROUNDS,
  showSignal,
  waitForSignal,
} from "./engine";

const game = ref(createGame());
const best = ref(readRecord("reaction"));
const lastFalseStart = ref(false);
const isRecord = ref(false);
let signalTimer: ReturnType<typeof setTimeout> | undefined;

// 计算当前已完成轮次的平均反应时间。
const average = computed(() => averageReaction(game.value.results));

// 清理等待中的信号，供误触、重开和卸载时复用。
function clearSignalTimer(): void {
  if (signalTimer !== undefined) clearTimeout(signalTimer);
  signalTimer = undefined;
}

// 在一至三秒的随机延迟后显示绿色反应信号。
function beginRound(): void {
  clearSignalTimer();
  lastFalseStart.value = false;
  game.value = waitForSignal(game.value);
  const delay = 1000 + Math.random() * 2000;
  // 延迟显示信号并采用单调计时起点。
  signalTimer = setTimeout(() => {
    game.value = showSignal(game.value, performance.now());
    signalTimer = undefined;
  }, delay);
}

// 按当前阶段处理开始、抢按或有效反应。
function act(): void {
  if (game.value.phase === "complete") return;
  if (game.value.phase === "ready") {
    beginRound();
    return;
  }
  if (game.value.phase === "waiting") {
    clearSignalTimer();
    game.value = registerFalseStart(game.value);
    lastFalseStart.value = true;
    return;
  }
  game.value = recordReaction(game.value, performance.now());
  if (game.value.phase === "complete") {
    const result = averageReaction(game.value.results);
    if (!best.value || result < best.value) {
      best.value = result;
      saveRecord("reaction", best.value);
      isRecord.value = true;
    }
  }
}

// 重开五轮测试并清除未出现的信号。
function reset(): void {
  clearSignalTimer();
  game.value = createGame();
  lastFalseStart.value = false;
  isRecord.value = false;
}

// 使用空格或回车操作主测试区，跳过按钮上的快捷键。
function keydown(event: KeyboardEvent): void {
  if ((event.target as HTMLElement)?.closest("button,input,textarea,select")) return;
  if (!["Space", "Enter"].includes(event.code) || event.repeat) return;
  event.preventDefault();
  act();
}

// 注册键盘操作监听。
onMounted(() => {
  window.addEventListener("keydown", keydown);
});

// 卸载时取消信号计时器并移除键盘监听。
onUnmounted(() => {
  clearSignalTimer();
  window.removeEventListener("keydown", keydown);
});
</script>

<template>
  <div class="game-status">
    <strong aria-live="polite">
      {{ game.phase === "complete" ? `平均 ${average} ms` : `第 ${game.round} / ${ROUNDS} 轮` }}
    </strong>
    <span class="muted">最佳 {{ best ? `${best} ms` : "—" }}</span>
    <el-button @click="reset">重新测试</el-button>
  </div>
  <div class="reaction-panel">
    <div
      class="reaction-target"
      :class="`phase-${game.phase}`"
      role="button"
      tabindex="0"
      :aria-label="game.phase === 'signal' ? '信号出现，立即点击' : '点击或按空格开始反应测试'"
      @click="act"
    >
      <template v-if="game.phase === 'ready'">
        <span class="target-icon">✦</span>
        <strong>{{ game.results.length ? "继续下一轮" : "开始测试" }}</strong>
        <small>准备好后点击这里</small>
      </template>
      <template v-else-if="game.phase === 'waiting'">
        <span class="target-icon">…</span>
        <strong>等绿色信号</strong>
        <small>先别点哦</small>
      </template>
      <template v-else-if="game.phase === 'signal'">
        <span class="target-icon">⚡</span>
        <strong>现在！</strong>
        <small>快点一下</small>
      </template>
      <template v-else>
        <span class="target-icon">🏁</span>
        <strong>测试完成</strong>
        <small>平均 {{ average }} 毫秒</small>
      </template>
    </div>
    <p v-if="lastFalseStart" class="reaction-hint" role="status">抢跑啦！等信号变绿后再点击。</p>
    <p v-else-if="game.phase === 'complete'" class="reaction-hint" role="status">
      {{ isRecord ? "新纪录！" : "再来一轮，试试能不能更快。" }}
    </p>
    <div class="reaction-results" aria-label="每轮反应时间">
      <span v-for="(result, index) in game.results" :key="index">{{ index + 1 }} · {{ result }} ms</span>
      <span v-for="placeholder in ROUNDS - game.results.length" :key="`empty-${placeholder}`" class="empty">{{ game.results.length + placeholder }} · —</span>
    </div>
  </div>
  <p class="game-note">等圆盘变绿后尽快点击 · 共五轮，抢跑会重试当前轮 · 也可按空格键</p>
</template>

<style scoped>
.reaction-panel {
  width: min(100%, 440px);
  margin: 10px auto 0;
  text-align: center;
}
.reaction-target {
  display: flex;
  min-height: 300px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  border: 8px solid #dce5d5;
  border-radius: 28px;
  background: #f0eee1;
  color: #50624c;
  cursor: pointer;
  user-select: none;
  transition: background 160ms ease, border-color 160ms ease, color 160ms ease;
  touch-action: manipulation;
}
.reaction-target:focus-visible {
  outline: 3px solid #557e51;
  outline-offset: 4px;
}
.reaction-target.phase-waiting {
  border-color: #e4cb91;
  background: #f5ebc9;
  color: #796643;
}
.reaction-target.phase-signal {
  border-color: #7bb180;
  background: #8bc28f;
  color: #fffdf0;
  box-shadow: 0 8px 24px #629b6640;
}
.reaction-target.phase-complete {
  border-color: #c3b6d5;
  background: #eee7f5;
  color: #675777;
}
.target-icon {
  font-size: 62px;
  line-height: 1;
}
.reaction-target strong {
  font-size: 24px;
}
.reaction-target small {
  opacity: 0.8;
  font-size: 14px;
}
.reaction-hint {
  min-height: 22px;
  margin: 14px 0 8px;
  color: #786948;
  font-weight: 600;
}
.reaction-results {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 14px;
}
.reaction-results span {
  padding: 6px 10px;
  border-radius: 999px;
  background: #edf0e3;
  color: #5b7253;
  font-size: 12px;
}
.reaction-results .empty {
  color: #9ba18f;
  background: #f3f1e8;
}
</style>
