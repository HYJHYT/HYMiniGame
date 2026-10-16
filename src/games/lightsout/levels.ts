// 单个熄灯关卡的棋盘尺寸和固定随机种子。
export interface LightsLevel {
  size: number;
  seed: number;
}

// 每关使用固定种子，重开时会得到相同且保证有解的局面。
export const LIGHTS_LEVELS: LightsLevel[] = [
  { size: 5, seed: 5101 },
  { size: 5, seed: 5102 },
  { size: 5, seed: 5103 },
  { size: 5, seed: 5104 },
  { size: 5, seed: 5105 },
  { size: 6, seed: 6101 },
  { size: 6, seed: 6102 },
  { size: 6, seed: 6103 },
  { size: 6, seed: 6104 },
  { size: 6, seed: 6105 },
  { size: 7, seed: 7101 },
  { size: 7, seed: 7102 },
  { size: 7, seed: 7103 },
  { size: 7, seed: 7104 },
  { size: 7, seed: 7105 },
];

// 建立可复现的线性同余随机数生成器供固定关卡使用。
export function createLevelRandom(seed: number): () => number {
  let state = seed >>> 0;
  // 依次生成 [0, 1) 区间内的确定性随机数。
  function nextRandom(): number {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  return nextRandom;
}
