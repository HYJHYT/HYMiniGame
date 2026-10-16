export interface BubbleLevel {
  pattern: string[];
  target: number;
  shots: number;
}

// 关卡图由分组色块构成，目标逐步提高可消除泡泡数并增加出手限制。
export const BUBBLE_LEVELS: BubbleLevel[] = [
  { pattern: ["RRR...GGG."], target: 4, shots: 7 },
  { pattern: ["RRR...GGG.", "BBB...YYY."], target: 8, shots: 8 },
  { pattern: ["RRR...GGG.", "BBB...YYY.", "RRR...GGG."], target: 12, shots: 9 },
  { pattern: ["RRR...GGG.", "BBB...YYY.", "VVV...GGG."], target: 14, shots: 10 },
  { pattern: ["RRR...GGG.", "BBB...YYY.", "VVV...GGG.", "RRR...GGG."], target: 18, shots: 11 },
  { pattern: ["RRR...GGG.", "BBB...YYY.", "VVV...GGG.", "RRR...GGG."], target: 22, shots: 12 },
  { pattern: ["RRR...GGG.", "BBB...YYY.", "VVV...GGG.", "RRR...GGG.", "BBB...YYY."], target: 26, shots: 13 },
  { pattern: ["RRR...GGG.", "BBB...YYY.", "VVV...GGG.", "RRR...GGG.", "BBB...YYY."], target: 30, shots: 14 },
  { pattern: ["RRR...GGG.", "BBB...YYY.", "VVV...GGG.", "RRR...GGG.", "BBB...YYY.", "VVV...GGG."], target: 34, shots: 15 },
  { pattern: ["RRR...GGG.", "BBB...YYY.", "VVV...GGG.", "RRR...GGG.", "BBB...YYY.", "VVV...GGG."], target: 38, shots: 16 },
  { pattern: ["RRR...GGG.", "BBB...YYY.", "VVV...GGG.", "RRR...GGG.", "BBB...YYY.", "VVV...GGG.", "RRR...GGG."], target: 42, shots: 17 },
  { pattern: ["RRR...GGG.", "BBB...YYY.", "VVV...GGG.", "RRR...GGG.", "BBB...YYY.", "VVV...GGG.", "RRR...GGG."], target: 48, shots: 18 },
];
