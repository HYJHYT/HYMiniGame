<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { PROVIDERS } from "../../../shared/ai/providers.ts";
import * as state from "../session";
import {
  retryOpponent,
  sendMessage,
  stopReply,
  testCurrentConnection,
} from "../useCompanion";

const {
  panelOpen,
  settingsOpen,
  selectedProvider,
  connection,
  keys,
  entries,
  busy,
  testing,
  connectionStatus,
  ready,
  activeGameName,
  gameAdapter,
} = state;
const text = ref("");
const revealKey = ref(false);
const messagesElement = ref<HTMLElement>();
const x = ref(Math.max(12, window.innerWidth - 414));
const y = ref(Math.max(16, window.innerHeight - 680));
const panel = ref<HTMLElement>();
let drag: {
  id: number;
  x: number;
  y: number;
  left: number;
  top: number;
} | null = null;
const presets = computed(
  () => PROVIDERS.find((p) => p.id === selectedProvider.value)!.models,
);
const gameState = computed(() => {
  state.contextVersion.value;
  return gameAdapter.value?.snapshot();
});
const canHelp = computed(
  () =>
    !!gameState.value &&
    !gameState.value.result &&
    gameState.value.canAct !== false &&
    (gameState.value.mode === "local" ||
      gameState.value.turn === gameState.value.userSide),
);

// 窗口始终限制在视口内，缩放或旋转屏幕后也能找到关闭入口。
function constrain(): void {
  const width = panel.value?.offsetWidth ?? 390,
    height = panel.value?.offsetHeight ?? 640;
  x.value = Math.max(12, Math.min(x.value, window.innerWidth - width - 12));
  y.value = Math.max(12, Math.min(y.value, window.innerHeight - height - 12));
}

// 仅标题空白区域启动拖动，按钮和表单保留正常交互。
function startDrag(event: PointerEvent): void {
  if ((event.target as HTMLElement).closest("button")) return;
  const header = event.currentTarget as HTMLElement;
  header.setPointerCapture(event.pointerId);
  drag = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    left: x.value,
    top: y.value,
  };
}

// 指针捕获让鼠标移出标题栏后仍能稳定拖动。
function moveDrag(event: PointerEvent): void {
  if (!drag || drag.id !== event.pointerId) return;
  x.value = drag.left + event.clientX - drag.x;
  y.value = drag.top + event.clientY - drag.y;
  constrain();
}

// 消息发出后清空输入，所有权限仍由陪玩调度器判断。
function submit(): void {
  if (!text.value.trim()) return;
  const value = text.value;
  text.value = "";
  void sendMessage(value);
}

// 清除仅影响当前供应商，其他供应商密钥仍保留在当前页面内存。
function clearKey(): void {
  keys[selectedProvider.value] = "";
  revealKey.value = false;
}

watch(
  () => entries.value.length,
  async () => {
    await nextTick();
    messagesElement.value?.scrollTo({
      top: messagesElement.value.scrollHeight,
      behavior: "smooth",
    });
  },
);
watch(panelOpen, async (opened) => {
  if (opened) {
    await nextTick();
    constrain();
  }
});
onMounted(() => window.addEventListener("resize", constrain));
onUnmounted(() => window.removeEventListener("resize", constrain));
</script>

<template>
  <button
    v-if="!panelOpen"
    class="companion-launcher"
    @click="panelOpen = true"
    aria-label="打开AI玩伴"
  >
    <span aria-hidden="true">✳</span> AI 玩伴
    <i v-if="busy" class="busy-dot"></i>
  </button>
  <section
    v-else
    ref="panel"
    class="companion-window"
    :style="{ left: `${x}px`, top: `${y}px` }"
    role="dialog"
    aria-modal="false"
    aria-label="AI玩伴"
  >
    <header
      class="companion-header"
      @pointerdown="startDrag"
      @pointermove="moveDrag"
      @pointerup="drag = null"
      @pointercancel="drag = null"
    >
      <div>
        <strong>✳ AI 玩伴</strong
        ><small>{{
          busy
            ? "正在思考…"
            : ready
              ? "已连接 · 随时聊聊"
              : "连接你的模型，开始陪玩"
        }}</small>
      </div>
      <div class="header-actions">
        <button
          @click="settingsOpen = !settingsOpen"
          :aria-pressed="settingsOpen"
          aria-label="模型设置"
        >
          ⚙</button
        ><button @click="panelOpen = false" aria-label="收起AI玩伴">—</button>
      </div>
    </header>
    <div class="companion-context">
      {{ activeGameName || "游戏大厅" }}
      <span>{{ gameAdapter ? "· 已接入游戏工具" : "· 自由聊天" }}</span>
    </div>

    <form
      v-if="settingsOpen"
      class="companion-settings"
      @submit.prevent="testCurrentConnection"
    >
      <h3>连接模型</h3>
      <label
        >模型商<select v-model="selectedProvider" aria-label="模型商">
          <option
            v-for="provider in PROVIDERS"
            :key="provider.id"
            :value="provider.id"
          >
            {{ provider.name }}
          </option>
        </select></label
      >
      <label
        >API Key
        <div class="key-field">
          <input
            v-model="keys[selectedProvider]"
            aria-label="API Key"
            :type="revealKey ? 'text' : 'password'"
            autocomplete="off"
            spellcheck="false"
            placeholder="输入当前模型商的 API Key"
          /><button
            type="button"
            @click="revealKey = !revealKey"
            :aria-label="revealKey ? '隐藏密钥' : '显示密钥'"
          >
            {{ revealKey ? "隐藏" : "显示" }}
          </button>
        </div></label
      >
      <label
        >模型名称<input
          v-model.trim="connection.model"
          aria-label="模型名称"
          list="companion-models"
          placeholder="选择或输入模型 ID"
          spellcheck="false" /><datalist id="companion-models">
          <option
            v-for="model in presets"
            :key="model"
            :value="model"
          /></datalist
      ></label>
      <template v-if="selectedProvider === 'qwen'"
        ><label
          >服务地域<select v-model="connection.region">
            <option value="beijing">中国内地（北京）</option>
            <option value="singapore">国际（新加坡）</option>
          </select></label
        ><label
          >工作空间域名（可选）<input
            v-model.trim="connection.workspace"
            placeholder="llm-xxx.cn-beijing.maas.aliyuncs.com"
            spellcheck="false" /></label
      ></template>
      <label class="check-label"
        ><input
          type="checkbox"
          v-model="connection.toolsEnabled"
        />启用游戏工具（模型须支持 Function Calling）</label
      >
      <p class="privacy-note">
        Key
        仅留在当前页面内存，刷新后清除。请求会经过本站后端转发至模型商，费用由你的模型账号承担。连接测试可能产生少量费用。
      </p>
      <p class="connection-status" role="status">{{ connectionStatus }}</p>
      <div class="settings-actions">
        <button class="primary" type="submit" :disabled="testing">
          {{ testing ? "测试中…" : "测试连接并使用" }}</button><button
          type="button"
          @click="clearKey"
        >
          清除 Key</button
        ><button type="button" @click="settingsOpen = false">返回聊天</button>
      </div>
    </form>

    <template v-else>
      <div
        ref="messagesElement"
        class="companion-messages"
        role="log"
        aria-label="聊天记录"
        aria-live="polite"
      >
        <div
          v-for="(entry, index) in entries"
          :key="index"
          class="chat-entry"
          :class="entry.role"
        >
          <small v-if="entry.role !== 'notice'">{{
            entry.role === "user" ? "你" : "AI 玩伴"
          }}</small>
          <p>{{ entry.text }}</p>
        </div>
        <div v-if="busy" class="thinking" role="status">
          AI 正在思考，可以继续输入…
        </div>
      </div>
      <div v-if="gameAdapter" class="companion-shortcuts">
        <button
          :disabled="busy || !canHelp"
          @click="sendMessage('给我一个提示', 'hint')"
        >
          给个提示</button
        ><button
          :disabled="busy || !canHelp"
          @click="sendMessage('帮我下一步', 'assist')"
        >
          帮我下一步</button
        ><button
          v-if="
            gameState?.mode === 'ai' &&
            gameState.turn === gameState.opponentSide &&
            gameState.canAct !== false &&
            !gameState.result
          "
          :disabled="busy"
          @click="retryOpponent"
        >
          重试 AI 回合
        </button>
      </div>
      <p v-else-if="activeGameName" class="support-note">
        这款游戏暂未接入操作能力，可以继续聊天。
      </p>
      <form class="companion-composer" @submit.prevent="submit">
        <textarea
          v-model="text"
          maxlength="2000"
          rows="2"
          aria-label="发送给AI玩伴的消息"
          placeholder="聊聊这一局，或说“帮我下一步”…"
          @keydown.enter.exact.prevent="submit"
        ></textarea>
        <div>
          <span>{{
            ready
              ? `${connection.model} · ${connection.toolsEnabled ? "工具已启用" : "仅聊天"}`
              : "请先在设置中测试连接"
          }}</span><button v-if="busy" type="button" @click="stopReply">
            停止</button
          ><button class="primary" type="submit" :disabled="!text.trim()">
            发送
          </button>
        </div>
      </form>
    </template>
  </section>
</template>

<style scoped>
.companion-launcher {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 1000;
  border: 1px solid var(--app-border);
  border-radius: 28px;
  padding: 14px 20px;
  background: var(--app-brand);
  color: var(--app-surface);
  box-shadow: 0 8px 28px #0002;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 10px;
}
.companion-launcher span {
  font-size: 23px;
}
.busy-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #d5ee9b;
}
.companion-window {
  position: fixed;
  width: min(390px, calc(100vw - 24px));
  height: min(650px, calc(100dvh - 24px));
  z-index: 1100;
  display: flex;
  flex-direction: column;
  background: var(--app-surface);
  color: var(--app-text);
  border: 1px solid var(--app-border);
  border-radius: 20px;
  box-shadow: 0 16px 64px #0003;
  overflow: hidden;
  font-size: 13px;
}
.companion-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 17px 18px;
  background: var(--app-soft-surface);
  cursor: move;
  touch-action: none;
  user-select: none;
}
.companion-header strong {
  font-size: 17px;
}
.companion-header small {
  display: block;
  margin-top: 5px;
  color: var(--app-muted);
  font-size: 11px;
}
.header-actions {
  display: flex;
  gap: 5px;
}
.header-actions button {
  font-size: 18px;
  padding: 6px 10px;
  border: 0;
  background: transparent;
  color: var(--app-text);
}
.companion-context {
  padding: 10px 18px;
  border-bottom: 1px solid var(--app-border);
  font-size: 12px;
}
.companion-context span {
  color: var(--app-muted);
}
.companion-messages {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 16px;
  overscroll-behavior: contain;
}
.chat-entry {
  margin-bottom: 14px;
  max-width: 94%;
}
.chat-entry small {
  font-size: 10px;
  color: var(--app-muted);
  margin-left: 3px;
}
.chat-entry p {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.7;
  margin: 5px 0 0;
  padding: 10px 13px;
  border-radius: 13px;
  background: var(--app-subtle-surface);
}
.chat-entry.user {
  margin-left: auto;
}
.chat-entry.user p {
  background: var(--app-soft-surface);
  border: 1px solid var(--app-border);
}
.chat-entry.notice {
  max-width: 100%;
}
.chat-entry.notice p {
  font-size: 11px;
  text-align: center;
  color: var(--app-muted);
  padding: 5px;
  background: transparent;
}
.thinking {
  color: var(--app-muted);
  padding: 6px;
  font-size: 12px;
}
.companion-settings {
  padding: 0 18px 18px;
  overflow: auto;
  flex: 1;
  min-height: 0;
}
.companion-settings h3 {
  font-size: 16px;
  margin: 16px 0;
}
.companion-settings label {
  display: block;
  font-size: 12px;
  margin-bottom: 13px;
}
.companion-settings input:not([type="checkbox"]),
.companion-settings select {
  width: 100%;
  margin-top: 6px;
  padding: 10px;
  border: 1px solid var(--app-border);
  border-radius: 9px;
  background: var(--app-card);
  color: var(--app-text);
  font: inherit;
}
.key-field {
  display: flex;
  align-items: center;
  gap: 5px;
}
.key-field input {
  min-width: 0;
}
.key-field button {
  flex-shrink: 0;
}
.companion-settings .check-label {
  display: flex;
  align-items: center;
  gap: 6px;
}
.privacy-note,
.connection-status {
  font-size: 11px;
  line-height: 1.7;
  color: var(--app-muted);
}
.connection-status {
  color: var(--app-text);
  padding: 9px;
  border-radius: 8px;
  background: var(--app-subtle-surface);
}
.companion-window button {
  border: 1px solid var(--app-border);
  border-radius: 8px;
  background: var(--app-card);
  color: var(--app-text);
  padding: 7px 10px;
  font: inherit;
}
.companion-window button.primary {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: white;
}
.companion-window button:disabled {
  opacity: 0.45;
}
.settings-actions {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
}
.companion-shortcuts {
  padding: 6px 14px;
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
}
.companion-shortcuts button {
  font-size: 11px;
}
.support-note {
  font-size: 11px;
  color: var(--app-muted);
  margin: 5px 16px;
}
.companion-composer {
  padding: 12px;
  border-top: 1px solid var(--app-border);
}
.companion-composer textarea {
  width: 100%;
  resize: none;
  border: 1px solid var(--app-border);
  border-radius: 9px;
  background: var(--app-card);
  color: var(--app-text);
  padding: 10px;
  font: inherit;
  line-height: 1.5;
}
.companion-composer > div {
  display: flex;
  gap: 7px;
  align-items: center;
  margin-top: 8px;
}
.companion-composer span {
  flex: 1;
  min-width: 0;
  font-size: 10px;
  color: var(--app-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
@media (max-width: 600px) {
  .companion-launcher {
    right: 16px;
    bottom: 16px;
    padding: 11px 16px;
  }
  .companion-window {
    height: min(610px, calc(100dvh - 24px));
  }
}
</style>
