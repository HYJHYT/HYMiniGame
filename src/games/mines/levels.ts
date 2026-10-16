// 单个扫雷关卡的棋盘边长和地雷数量。
export interface MineLevel {
  size: number;
  mineCount: number;
}

// 逐步扩大棋盘并增加雷数，保留足够宽松的首击安全区。
export const MINE_LEVELS: MineLevel[] = [
  { size: 6, mineCount: 5 },
  { size: 6, mineCount: 7 },
  { size: 7, mineCount: 8 },
  { size: 7, mineCount: 10 },
  { size: 8, mineCount: 11 },
  { size: 8, mineCount: 13 },
  { size: 9, mineCount: 10 },
  { size: 9, mineCount: 12 },
  { size: 9, mineCount: 14 },
  { size: 9, mineCount: 16 },
  { size: 9, mineCount: 18 },
  { size: 9, mineCount: 20 },
];
