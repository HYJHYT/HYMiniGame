import type { PuzzleLevel } from "./types";

// 关卡以拼块坐标和明确目标描述，方便独立扩充题目。
export const levels: PuzzleLevel[] = [
  {
    id: "step",
    title: "小小台阶",
    description: "把三块拼图铺成一段台阶，浅色格子都要填满。",
    mode: "pattern",
    size: 5,
    blockedCells: [],
    targetCells: [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
    ],
    pieces: [
      {
        id: "square",
        name: "方块",
        color: "coral",
        cells: [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ],
      },
      {
        id: "corner",
        name: "拐角",
        color: "gold",
        cells: [
          [0, 0],
          [0, 1],
          [1, 1],
        ],
      },
      {
        id: "bar",
        name: "短条",
        color: "mint",
        cells: [
          [0, 0],
          [1, 0],
        ],
      },
    ],
  },
  {
    id: "zigzag",
    title: "折线花园",
    description: "拼出折线形状，角落的禁放格不能被覆盖。",
    mode: "pattern",
    size: 5,
    blockedCells: [
      [0, 4],
      [4, 4],
    ],
    targetCells: [
      [2, 0],
      [1, 1],
      [2, 1],
      [3, 1],
      [1, 2],
      [3, 2],
      [4, 2],
      [1, 3],
      [2, 3],
    ],
    pieces: [
      {
        id: "tee",
        name: "T 形",
        color: "lavender",
        cells: [
          [1, 0],
          [0, 1],
          [1, 1],
          [2, 1],
        ],
      },
      {
        id: "corner",
        name: "拐角",
        color: "coral",
        cells: [
          [0, 0],
          [0, 1],
          [1, 1],
        ],
      },
      {
        id: "bar",
        name: "短条",
        color: "blue",
        cells: [
          [0, 0],
          [1, 0],
        ],
      },
    ],
  },
  {
    id: "row-column",
    title: "行列对账",
    description: "每行、每列都要刚好达到标出的数量，再放完所有拼块。",
    mode: "counts",
    size: 5,
    blockedCells: [
      [2, 3],
      [3, 4],
    ],
    rowTargets: [2, 5, 0, 2, 0],
    columnTargets: [2, 3, 1, 2, 1],
    pieces: [
      {
        id: "tee",
        name: "T 形",
        color: "gold",
        cells: [
          [1, 0],
          [0, 1],
          [1, 1],
          [2, 1],
        ],
      },
      {
        id: "corner",
        name: "拐角",
        color: "coral",
        cells: [
          [0, 0],
          [0, 1],
          [1, 1],
        ],
      },
      {
        id: "bar",
        name: "短条",
        color: "mint",
        cells: [
          [0, 0],
          [1, 0],
        ],
      },
    ],
  },
  {
    id: "column-signs",
    title: "列阵信号",
    description: "按行列计数完成拼放，竖条需要旋转后才能放入。",
    mode: "counts",
    size: 5,
    blockedCells: [
      [0, 4],
      [2, 4],
    ],
    rowTargets: [3, 5, 1, 1, 0],
    columnTargets: [2, 2, 2, 1, 3],
    pieces: [
      {
        id: "square",
        name: "方块",
        color: "coral",
        cells: [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ],
      },
      {
        id: "corner",
        name: "拐角",
        color: "lavender",
        cells: [
          [0, 0],
          [0, 1],
          [1, 1],
        ],
      },
      {
        id: "bar",
        name: "长条",
        color: "blue",
        cells: [
          [0, 0],
          [1, 0],
          [2, 0],
        ],
      },
    ],
  },
];
