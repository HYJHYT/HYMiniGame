import { computed, reactive, ref, shallowRef } from "vue";
import type {
  ConnectionOptions,
  ProviderId,
  WireMessage,
} from "../../shared/ai/contracts.ts";
import { defaultConnection } from "../../shared/ai/providers.ts";
import type { GameAdapter } from "./gameAdapter";

export interface ChatEntry {
  role: "user" | "assistant" | "notice";
  text: string;
}
const preferenceKey = "playroom:ai-preferences-v1";

// 读取普通偏好时逐字段过滤，旧存储中的密钥不会被恢复。
function loadPreferences(): Partial<Record<ProviderId, ConnectionOptions>> {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) ?? "{}");
    const result: Partial<Record<ProviderId, ConnectionOptions>> = {};
    for (const provider of ["deepseek", "openai", "qwen"] as const) {
      const item = saved[provider];
      if (item && typeof item.model === "string")
        result[provider] = {
          provider,
          model: item.model.slice(0, 160),
          region: item.region === "singapore" ? "singapore" : "beijing",
          workspace:
            typeof item.workspace === "string"
              ? item.workspace.slice(0, 180)
              : "",
          toolsEnabled: item.toolsEnabled !== false,
        };
    }
    return result;
  } catch {
    return {};
  }
}

const saved = loadPreferences();
export const connections = reactive<Record<ProviderId, ConnectionOptions>>({
  deepseek: saved.deepseek ?? defaultConnection("deepseek"),
  openai: saved.openai ?? defaultConnection("openai"),
  qwen: saved.qwen ?? defaultConnection("qwen"),
});
// 密钥仅在模块内存中存放，不做持久化，也不进入聊天和上下文。
export const keys = reactive<Record<ProviderId, string>>({
  deepseek: "",
  openai: "",
  qwen: "",
});
export const selectedProvider = ref<ProviderId>("deepseek");
export const connection = computed(() => connections[selectedProvider.value]);
export const currentKey = computed(() => keys[selectedProvider.value]);
export const panelOpen = ref(false);
export const settingsOpen = ref(false);
export const busy = ref(false);
export const testing = ref(false);
export const connectionStatus = ref("尚未测试连接");
export const testedSignature = ref("");
export const gameAdapter = shallowRef<GameAdapter | null>(null);
export const activeGameName = ref("");
export const contextVersion = ref(0);
export const entries = ref<ChatEntry[]>([
  {
    role: "assistant",
    text: "你好，我是 AI 玩伴。可以陪你聊天，也可以在棋类游戏中和你对战、给提示，或应你要求代走一步。先在设置中连接模型吧。",
  },
]);
export const history: WireMessage[] = [];

// 指纹只用于内存比较，不写入存储或日志。
export function configSignature(): string {
  return JSON.stringify(connection.value) + currentKey.value;
}
export const ready = computed(
  () =>
    !!currentKey.value.trim() && testedSignature.value === configSignature(),
);

// 只持久化明确列出的普通字段，避免未来扩展时误写密钥。
export function savePreferences(): void {
  try {
    const prefs = Object.fromEntries(
      Object.entries(connections).map(([id, c]) => [
        id,
        {
          provider: c.provider,
          model: c.model,
          region: c.region,
          workspace: c.workspace,
          toolsEnabled: c.toolsEnabled,
        },
      ]),
    );
    localStorage.setItem(preferenceKey, JSON.stringify(prefs));
  } catch {
    /* 存储受限不影响当前页面使用。 */
  }
}

// 显示记录限制总量，避免长时间游戏造成无界内存增长。
export function addEntry(role: ChatEntry["role"], text: string): void {
  entries.value.push({ role, text });
  if (entries.value.length > 160)
    entries.value.splice(0, entries.value.length - 160);
}
