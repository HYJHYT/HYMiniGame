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
