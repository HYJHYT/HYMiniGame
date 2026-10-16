import { readRecord, saveRecord } from "./storage";

// 读取指定游戏已解锁的最高关卡，并将进度限制在有效范围内。
export function readUnlockedLevel(gameId: string, totalLevels: number): number {
  if (!Number.isInteger(totalLevels) || totalLevels < 1) return 1;
  const stored = readRecord(`level-progress-${gameId}`);
  return Math.min(totalLevels, Math.max(1, Math.floor(stored || 1)));
}

// 通关后解锁下一关，并返回保存后的最高解锁关卡。
export function unlockNextLevel(
  gameId: string,
  completedLevel: number,
  totalLevels: number,
): number {
  const unlocked = readUnlockedLevel(gameId, totalLevels);
  if (!Number.isInteger(completedLevel) || completedLevel < 1) return unlocked;
  const nextUnlocked = Math.min(
    totalLevels,
    Math.max(unlocked, completedLevel + 1),
  );
  saveRecord(`level-progress-${gameId}`, nextUnlocked);
  return nextUnlocked;
}
