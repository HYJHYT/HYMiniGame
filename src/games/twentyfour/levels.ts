// 24 点闯关题目按固定数字组合保存，出题时由求解器验证可解性。
export interface TwentyFourLevel {
  title: string;
  numbers: [number, number, number, number];
}

// 先练直接组合，再逐渐加入分数与不直观的运算顺序。
export const TWENTY_FOUR_LEVELS: TwentyFourLevel[] = [
  { title: "乘法热身", numbers: [1, 2, 3, 4] },
  { title: "两两成组", numbers: [2, 2, 2, 3] },
  { title: "大数快车", numbers: [1, 1, 4, 6] },
  { title: "合并小队", numbers: [1, 2, 2, 6] },
  { title: "三与八", numbers: [1, 1, 3, 8] },
  { title: "十二的伙伴", numbers: [1, 1, 2, 12] },
  { title: "双五之差", numbers: [2, 2, 5, 5] },
  { title: "五的魔法", numbers: [1, 5, 5, 5] },
  { title: "换个顺序", numbers: [1, 3, 4, 6] },
  { title: "分数钥匙", numbers: [3, 3, 8, 8] },
  { title: "四步巧算", numbers: [2, 3, 4, 6] },
  { title: "终极组合", numbers: [4, 4, 6, 8] },
];
