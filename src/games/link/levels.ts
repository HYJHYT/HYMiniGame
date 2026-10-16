// 连连看关卡棋盘尺寸，格数递增且每种图案保持成组配对。
export interface LinkLevel {
  cols: number;
  rows: number;
}

// 逐步增加图块数量，最后三关使用完整棋盘挑战连续通关。
export const LINK_LEVELS: LinkLevel[] = [
  { cols: 4, rows: 4 },
  { cols: 4, rows: 6 },
  { cols: 4, rows: 8 },
  { cols: 6, rows: 6 },
  { cols: 8, rows: 6 },
  { cols: 8, rows: 6 },
  { cols: 8, rows: 6 },
  { cols: 8, rows: 6 },
];
