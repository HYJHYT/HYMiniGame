// 在隐私模式或存储受限时提供默认值。
export function readRecord(key: string): number {
  try {
    return Number(localStorage.getItem("playroom:" + key)) || 0;
  } catch {
    return 0;
  }
}
// 保存本地纪录，存储失败不影响游戏。
export function saveRecord(key: string, value: number): void {
  try {
    localStorage.setItem("playroom:" + key, String(value));
  } catch {
    /* 浏览器禁止存储时继续游玩。 */
  }
}

// 读取本地 JSON 记录，数据损坏或浏览器禁用存储时返回默认值。
export function readJsonRecord<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem("playroom:" + key);
    return value === null ? fallback : (JSON.parse(value) as T);
  } catch {
    return fallback;
  }
}

// 保存本地 JSON 记录，存储失败时不影响当前游戏。
export function saveJsonRecord<T>(key: string, value: T): void {
  try {
    localStorage.setItem("playroom:" + key, JSON.stringify(value));
  } catch {
    /* 浏览器禁止存储或序列化失败时继续游玩。 */
  }
}
