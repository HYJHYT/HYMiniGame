import { computed, onMounted, onUnmounted, ref, watch, type Ref } from "vue";
import { createActionAdapter, type BoundAction } from "./actionAdapter";
import { announceResult, bumpGameVersion, registerGame } from "./useCompanion";
import {
  connection,
  contextVersion,
  panelOpen,
  ready,
  settingsOpen,
} from "./session";

interface BoardBindings<T> {
  game: string;
  rules: string;
  sides: [string, string];
  mode: Ref<string>;
  turn(): number;
  result(): string | null;
  state(): Record<string, unknown>;
  canAct?(): boolean;
  actions(): BoundAction<T>[];
  apply(value: T): boolean | void;
  fallback?(): string | null;
}

// 组件只在完整状态变更后通知一次；模型自己的提交不取消收尾聊天。
export function useBoardCompanion<T>(bindings: BoardBindings<T>) {
  const hintTargets = ref<(number | string)[]>([]);
  const hintText = ref("");
  let applying = false;
  let lastResult: string | null = null;
  const canAct = () => !bindings.result() && bindings.canAct?.() !== false;
  const aiTurn = computed(
    () => bindings.mode.value === "ai" && bindings.turn() === 2 && canAct(),
  );
  const adapter = createActionAdapter({
    snapshot: () => ({
      ...bindings.state(),
      game: bindings.game,
      version: contextVersion.value,
      mode: bindings.mode.value,
      turn: bindings.turn(),
      userSide: bindings.mode.value === "local" ? bindings.turn() : 1,
      opponentSide: bindings.mode.value === "local" ? null : 2,
      sides: { 1: bindings.sides[0], 2: bindings.sides[1] },
      result: bindings.result(),
      rules: bindings.rules,
      canAct: canAct(),
    }),
    actions: bindings.actions,
    apply: (value) => {
      applying = true;
      try {
        return bindings.apply(value);
      } finally {
        applying = false;
      }
    },
    mark: (action, explanation) => {
      hintTargets.value = action?.targets ?? [];
      hintText.value = action ? `${action.label}：${explanation}` : "";
    },
    fallback: bindings.fallback,
  });
  function changed(): void {
    adapter.clearHint();
    bumpGameVersion(!applying);
    const result = bindings.result();
    if (result && result !== lastResult) announceResult(result);
    lastResult = result;
  }
  // 切换到模型对战时引导完成连接，未连接时不会伪装成模型落子。
  watch(bindings.mode, (mode) => {
    if (mode === "ai" && (!ready.value || !connection.value.toolsEnabled)) {
      panelOpen.value = true;
      settingsOpen.value = true;
    }
  });
  let unregister: (() => void) | undefined;
  onMounted(() => {
    unregister = registerGame(adapter);
  });
  onUnmounted(() => unregister?.());
  return { aiTurn, hintTargets, hintText, changed };
}

// 方格类游戏统一使用玩家可见的一起始行列描述。
export function cellAction(index: number, size: number): BoundAction<number> {
  const row = Math.floor(index / size) + 1,
    col = (index % size) + 1;
  return {
    id: `place:${row}:${col}`,
    label: `${row} 行 ${col} 列`,
    value: index,
    targets: [index],
  };
}
