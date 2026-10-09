import { ref, watch } from "vue";

type Appearance = "light" | "dark";

const STORAGE_KEY = "playroom-appearance";

// 读取已保存的外观设置，存储不可用时回退到浅色模式。
function readAppearance(): Appearance {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

// 同步更新文档主题属性与 Element Plus 深色主题标记。
function applyAppearance(appearance: Appearance): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = appearance;
  document.documentElement.classList.toggle("dark", appearance === "dark");
}

// 应用主题并保存设置，存储不可用时仍保留当前会话的外观。
function persistAppearance(appearance: Appearance): void {
  applyAppearance(appearance);
  try {
    window.localStorage.setItem(STORAGE_KEY, appearance);
  } catch {
    // 浏览器禁用本地存储时，主题仍可在当前页面正常切换。
  }
}

// 提供可复用的主题状态与切换方法。
export function useAppearance() {
  const appearance = ref<Appearance>(readAppearance());
  applyAppearance(appearance.value);
  watch(appearance, persistAppearance);

  // 在浅色与深色模式之间切换。
  function toggleAppearance(): void {
    appearance.value = appearance.value === "light" ? "dark" : "light";
  }

  return { appearance, toggleAppearance };
}
