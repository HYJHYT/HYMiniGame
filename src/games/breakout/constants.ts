export const WIDTH = 480,
  HEIGHT = 600,
  PADDLE_WIDTH = 88,
  PADDLE_Y = 550,
  RADIUS = 7;

// 将挡板中心限制在场地范围内，供不同弹球玩法复用。
export function clampPaddle(x: number, width = PADDLE_WIDTH): number {
  return Math.max(width / 2, Math.min(WIDTH - width / 2, x));
}
