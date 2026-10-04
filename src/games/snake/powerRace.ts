import { equal, foodFor, type Point } from "./engine";
import {
  createRace,
  stepRace,
  type RaceConfig,
  type RaceState,
} from "./raceEngine";
import { createRaceClock, type RaceClock } from "./raceClock";
import { chooseRaceDirection } from "./raceAi";
export interface Effect {
  boostUntil: number;
  freezeUntil: number;
  immuneUntil: number;
}
export interface PowerItem extends Point {
  kind: "speed" | "freeze";
  expiresAt: number;
}
export interface PowerRace {
  race: RaceState;
  clock: RaceClock;
  effects: Record<string, Effect>;
  item: PowerItem | null;
  nextSpawn: number;
  time: number;
  notice: string;
}
export const POWER_RULES = {
  speed: 1.3,
  boostMs: 3000,
  freezeMs: 1000,
  immuneMs: 2000,
  lifetimeMs: 8000,
  minSpawnMs: 6000,
  maxSpawnMs: 10000,
};
// 生成道具刷新间隔，使用对局时间而非墙钟时间。
function delay(): number {
  return (
    POWER_RULES.minSpawnMs +
    Math.random() * (POWER_RULES.maxSpawnMs - POWER_RULES.minSpawnMs)
  );
}
// 创建独立道具对局；经典模式不调用此模块。
export function createPowerRace(config: RaceConfig): PowerRace {
  const effects: Record<string, Effect> = {};
  for (const snake of config.snakes)
    effects[snake.id] = { boostUntil: 0, freezeUntil: 0, immuneUntil: 0 };
  return {
    race: createRace(config),
    clock: createRaceClock(config),
    effects,
    item: null,
    nextSpawn: delay(),
    time: 0,
    notice: "抢到就生效：⚡ 加速，❄ 冰冻其他蛇",
  };
}
// 改速时按比例保留本步剩余进度，冻结期间从解冻时刻起计算。
function setIntervalFor(
  state: PowerRace,
  id: string,
  interval: number,
  now: number,
): void {
  const base = Math.max(now, state.effects[id].freezeUntil),
    remaining = Math.max(0, state.clock.next[id] - base);
  state.clock.next[id] =
    base + (remaining * interval) / state.clock.interval[id];
  state.clock.interval[id] = interval;
}
// 生效前已统一判定碰撞；死蛇不能使用道具，冰冻与免冻不会叠加。
export function activate(
  state: PowerRace,
  id: string,
  kind: PowerItem["kind"],
  now: number,
  config: RaceConfig,
): void {
  const owner = state.race.snakes.find((s) => s.id === id && s.alive);
  if (!owner) return;
  if (kind === "speed") {
    state.effects[id].boostUntil = now + POWER_RULES.boostMs;
    setIntervalFor(
      state,
      id,
      (owner.computer ? config.computerTickMs : config.tickMs) /
        POWER_RULES.speed,
      now,
    );
    state.notice = `${owner.name}拾取 ⚡，加速 30%，持续 3 秒`;
  } else {
    for (const snake of state.race.snakes) {
      if (!snake.alive || snake.id === id) continue;
      const effect = state.effects[snake.id];
      if (effect.immuneUntil > now) continue;
      effect.freezeUntil = now + POWER_RULES.freezeMs;
      effect.immuneUntil = effect.freezeUntil + POWER_RULES.immuneMs;
      state.clock.next[snake.id] += POWER_RULES.freezeMs;
    }
    state.notice = `${owner.name}拾取 ❄，其他可被冻结的蛇停止 1 秒`;
  }
}
// 排除食物、障碍和所有存活蛇身，场上最多保留一件道具。
function spawn(state: PowerRace, config: RaceConfig, now: number): void {
  if (state.item) {
    state.nextSpawn = state.item.expiresAt;
    return;
  }
  const occupied = [...config.obstacles];
  for (const snake of state.race.snakes)
    if (snake.alive) occupied.push(...snake.body);
  if (state.race.food) occupied.push(state.race.food);
  const point = foodFor(occupied, config.size);
  if (point)
    state.item = {
      ...point,
      kind: Math.random() < 0.5 ? "speed" : "freeze",
      expiresAt: now + POWER_RULES.lifetimeMs,
    };
  state.nextSpawn = now + delay();
}
// 按移动、效果到期、道具刷新时间统一推进；同一时刻先到期，再移动，最后拾取。
export function advancePower(
  state: PowerRace,
  config: RaceConfig,
  until: number,
  playerDirection: Point,
): void {
  while (!state.race.result) {
    let time = Math.min(state.nextSpawn, state.item?.expiresAt ?? Infinity);
    for (const snake of state.race.snakes)
      if (snake.alive) {
        const effect = state.effects[snake.id];
        time = Math.min(time, state.clock.next[snake.id]);
        if (effect.boostUntil > state.time)
          time = Math.min(time, effect.boostUntil);
        if (effect.freezeUntil > state.time)
          time = Math.min(time, effect.freezeUntil);
      }
    if (time > until + 1e-7) break;
    state.time = time;
    for (const snake of state.race.snakes)
      if (snake.alive) {
        const effect = state.effects[snake.id];
        if (effect.boostUntil && effect.boostUntil <= time + 1e-7) {
          effect.boostUntil = 0;
          setIntervalFor(
            state,
            snake.id,
            snake.computer ? config.computerTickMs : config.tickMs,
            time,
          );
        }
      }
    if (state.item && state.item.expiresAt <= time + 1e-7) state.item = null;
    if (state.nextSpawn <= time + 1e-7) spawn(state, config, time);
    const moving = new Set<string>(),
      directions: Record<string, Point> = {};
    for (const snake of state.race.snakes)
      if (snake.alive && state.clock.next[snake.id] <= time + 1e-7) {
        moving.add(snake.id);
        state.clock.next[snake.id] += state.clock.interval[snake.id];
        directions[snake.id] = snake.computer
          ? chooseRaceDirection(state.race, snake, config, state.item)
          : playerDirection;
      }
    if (moving.size) {
      state.race = stepRace(state.race, config, directions, moving);
      if (state.item) {
        const owner = state.race.snakes.find(
          (s) => s.alive && moving.has(s.id) && equal(s.body[0], state.item!),
        );
        if (owner) {
          activate(state, owner.id, state.item.kind, time, config);
          state.item = null;
        }
      }
      // 食物重生也必须避开道具，防止两者重叠。
      if (state.item && state.race.food && equal(state.item, state.race.food)) {
        const occupied = [...config.obstacles, state.item];
        for (const snake of state.race.snakes)
          if (snake.alive) occupied.push(...snake.body);
        state.race.food = foodFor(occupied, config.size);
      }
      for (const snake of state.race.snakes)
        if (!snake.alive)
          state.effects[snake.id] = {
            boostUntil: 0,
            freezeUntil: 0,
            immuneUntil: 0,
          };
    }
  }
  state.time = until;
}
