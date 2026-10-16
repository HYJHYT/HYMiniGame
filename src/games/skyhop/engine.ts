export const WIDTH = 360;
export const HEIGHT = 520;
export const FLOOR = 474;
export const BIRD_X = 82;
export const BIRD_RADIUS = 13;
export const GATE_WIDTH = 62;
export const GATE_GAP = 148;

export interface Gate {
  x: number;
  gapCenter: number;
}

export interface GameState {
  birdY: number;
  velocity: number;
  gates: Gate[];
  score: number;
  status: "ready" | "playing" | "over";
}

// 按随机数生成落在安全高度范围内的水管间隙。
function createGate(x: number, random: () => number): Gate {
  const margin = 48;
  const halfGap = GATE_GAP / 2;
  const range = FLOOR - margin * 2 - GATE_GAP;
  return { x, gapCenter: margin + halfGap + random() * range };
}

// 创建等待起飞的首局，并生成第一道随机水管。
export function createGame(random: () => number = Math.random): GameState {
  return {
    birdY: HEIGHT * 0.45,
    velocity: 0,
    gates: [createGate(WIDTH - 52, random)],
    score: 0,
    status: "ready",
  };
}

// 点击或按键时让小鸟起飞或向上拍翅。
export function flap(state: GameState): GameState {
  if (state.status === "over") return state;
  return {
    ...state,
    velocity: -360,
    status: "playing",
  };
}

// 检查小鸟圆形碰撞范围是否进入水管或间隙外。
function hitsGate(birdY: number, gate: Gate): boolean {
  if (gate.x > BIRD_X + BIRD_RADIUS || gate.x + GATE_WIDTH < BIRD_X - BIRD_RADIUS)
    return false;
  const gapTop = gate.gapCenter - GATE_GAP / 2;
  const gapBottom = gate.gapCenter + GATE_GAP / 2;
  return birdY - BIRD_RADIUS < gapTop || birdY + BIRD_RADIUS > gapBottom;
}

// 推进一步重力、障碍、计分和碰撞，帧时间过长时限制最大步长。
export function advance(
  state: GameState,
  seconds: number,
  random: () => number = Math.random,
): GameState {
  if (state.status !== "playing" || !Number.isFinite(seconds) || seconds <= 0)
    return state;

  const dt = Math.min(seconds, 0.05);
  const speed = 185 + Math.min(state.score * 7, 105);
  const birdY = state.birdY + state.velocity * dt + 520 * dt * dt / 2;
  const velocity = state.velocity + 520 * dt;
  // 复制水管并按当前速度统一左移。
  const gates = state.gates.map((gate) => ({ ...gate, x: gate.x - speed * dt }));
  let score = state.score;

  for (const gate of gates) {
    if (gate.x + GATE_WIDTH < BIRD_X && gate.x + GATE_WIDTH >= BIRD_X - speed * dt)
      score++;
  }

  const lastGate = gates[gates.length - 1];
  if (lastGate && lastGate.x < WIDTH - 130)
    gates.push(createGate(lastGate.x + 228, random));
  while (gates.length && gates[0]!.x + GATE_WIDTH < -8) gates.shift();

  let gateCollision = false;
  for (const gate of gates) {
    if (hitsGate(birdY, gate)) gateCollision = true;
  }
  const crashed =
    birdY - BIRD_RADIUS < 0 ||
    birdY + BIRD_RADIUS >= FLOOR ||
    gateCollision;
  return {
    birdY,
    velocity,
    gates,
    score,
    status: crashed ? "over" : "playing",
  };
}
