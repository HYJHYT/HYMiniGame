export interface Layout {
  width: number;
  height: number;
  size: number;
  x: number;
  y: number;
}
export interface Piece {
  id: number;
  x: number;
  y: number;
  locked: boolean;
}
// 根据容器宽度选取布局，窄屏碎片放在下方，宽屏摆在两侧。
export function layoutFor(n: number, compact: boolean): Layout {
  return compact
    ? {
        width: 600,
        height: 560 + Math.ceil((n * n) / (n === 3 ? 3 : 4)) * (480 / n + 12),
        size: 480,
        x: 60,
        y: 20,
      }
    : { width: 1000, height: n === 3 ? 840 : 660, size: 440, x: 280, y: 100 };
}
// 计算碎片在完整图片中的唯一正确坐标。
export function target(
  id: number,
  n: number,
  layout: Layout,
): { x: number; y: number } {
  const size = layout.size / n;
  return {
    x: layout.x + (id % n) * size,
    y: layout.y + Math.floor(id / n) * size,
  };
}
// 限制碎片始终留在可拖动区域内，放错位置仍保留。
export function move(
  piece: Piece,
  x: number,
  y: number,
  n: number,
  layout: Layout,
): Piece {
  if (piece.locked) return piece;
  const size = layout.size / n;
  return {
    ...piece,
    x: Math.max(0, Math.min(layout.width - size, x)),
    y: Math.max(0, Math.min(layout.height - size, y)),
  };
}
// 仅在正确位置附近吸附锁定，错误位置不回退、不交换。
export function settle(piece: Piece, n: number, layout: Layout): Piece {
  const goal = target(piece.id, n, layout),
    threshold = (layout.size / n) * 0.23;
  return Math.hypot(piece.x - goal.x, piece.y - goal.y) <= threshold
    ? { ...piece, ...goal, locked: true }
    : piece;
}
// 随机打乱碎片身份后分配不重叠的周边位置。
export function scatter(n: number, layout: Layout): Piece[] {
  const ids = Array.from({ length: n * n }, (_, i) => i);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const size = layout.size / n,
    compact = layout.width === 600;
  return ids.map((id, i) => {
    if (compact) {
      const cols = n === 3 ? 3 : 4,
        gap = 12;
      return {
        id,
        x:
          (layout.width - cols * size - (cols - 1) * gap) / 2 +
          (i % cols) * (size + gap),
        y: 540 + Math.floor(i / cols) * (size + gap),
        locked: false,
      };
    }
    const side = i % 2,
      slot = Math.floor(i / 2),
      cols = n === 3 ? 1 : 2;
    return {
      id,
      x: (side ? 740 : 20) + (slot % cols) * (size + 10),
      y: 20 + Math.floor(slot / cols) * (size + 12),
      locked: false,
    };
  });
}
// 屏幕方向变化时重新定位已完成块，其余块按比例留在工作区。
export function reflow(
  pieces: Piece[],
  n: number,
  from: Layout,
  to: Layout,
): Piece[] {
  return pieces.map((piece) =>
    piece.locked
      ? { ...piece, ...target(piece.id, n, to) }
      : move(
          piece,
          (piece.x / from.width) * to.width,
          (piece.y / from.height) * to.height,
          n,
          to,
        ),
  );
}
