<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { HEIGHT, PADDLE_WIDTH, PADDLE_Y, WIDTH } from "../breakout/constants";
import { readRecord, saveRecord } from "../../shared/storage";
import {
  advance,
  ballRadius,
  CAMPAIGN_LEVELS,
  chooseUpgrade,
  createGame,
  launch,
  MAX_BALLS,
  movePaddle,
  splitChance,
  UPGRADE_LIMITS,
} from "./engine";
import type { Brick, ExpeditionState, HitDirection, UpgradeType } from "./types";

const game = ref<ExpeditionState>(createGame());
const paused = ref(false);
const bestScore = ref(readRecord("brick-tide-best-score"));
const bestLevel = ref(readRecord("brick-tide-best-level"));
const held = new Set<string>();
const brickColors: Record<number, string> = {
  1: "#b584a1",
  2: "#58a9ad",
  3: "#718fc4",
  4: "#78a96c",
  5: "#d5a94f",
};
const directionGlyphs: Record<HitDirection, string> = {
  up: "↑",
  down: "↓",
  left: "←",
  right: "→",
};
const upgrades = [
  {
    id: "big" as const,
    title: "大球",
    icon: "◉",
    description: "增大小球直径，更容易碰到砖块。",
  },
  {
    id: "fast" as const,
    title: "疾速球",
    icon: "➤",
    description: "提升小球速度，缩短反应时间。",
  },
  {
    id: "split" as const,
    title: "分裂球",
    icon: "✣",
    description: `小球每次反弹都有概率分裂，最多同时 ${MAX_BALLS} 球。`,
  },
];

let frameId = 0;
let lastFrame = 0;

// 更新当前状态，并分别保存砖潮远征的最高分和最高关卡。
function apply(next: ExpeditionState): void {
  game.value = next;
  if (next.score > bestScore.value) {
    bestScore.value = next.score;
    saveRecord("brick-tide-best-score", bestScore.value);
  }
  if (next.level > bestLevel.value) {
    bestLevel.value = next.level;
    saveRecord("brick-tide-best-level", bestLevel.value);
  }
}

// 将屏幕上的指针坐标换算为场地内的挡板位置。
function pointer(event: PointerEvent): void {
  if (!event.isPrimary || paused.value) return;
  const rect = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
  apply(
    movePaddle(game.value, ((event.clientX - rect.left) / rect.width) * WIDTH),
  );
}

// 捕获鼠标或手指拖动，让挡板控制不中断。
function pointerDown(event: PointerEvent): void {
  if (!event.isPrimary || event.button !== 0) return;
  (event.currentTarget as SVGSVGElement).setPointerCapture(event.pointerId);
  pointer(event);
}

// 开始当前关卡或从暂停状态继续。
function start(): void {
  if (paused.value) {
    paused.value = false;
    lastFrame = performance.now();
  } else apply(launch(game.value));
}

// 重新从第一关开始，并保留本地最高纪录。
function reset(): void {
  game.value = createGame();
  paused.value = false;
  held.clear();
  lastFrame = performance.now();
}

// 选择本关通关奖励并进入下一关。
function selectUpgrade(type: UpgradeType): void {
  paused.value = false;
  apply(chooseUpgrade(game.value, type));
  lastFrame = performance.now();
}

// 暂停或恢复当前进行中的关卡。
function togglePause(): void {
  if (game.value.status !== "playing") return;
  paused.value = !paused.value;
  held.clear();
  lastFrame = performance.now();
}

// 处理方向键、A/D、空格发射和 P 暂停。
function keydown(event: KeyboardEvent): void {
  if ((event.target as HTMLElement)?.closest("input,textarea,select,button")) return;
  const left = event.code === "ArrowLeft" || event.code === "KeyA";
  const right = event.code === "ArrowRight" || event.code === "KeyD";
  if (left || right || event.code === "Space" || event.code === "KeyP")
    event.preventDefault();
  if (left || right) held.add(event.code);
  else if (event.code === "Space" && !event.repeat) {
    if (game.value.status === "ready" || paused.value) start();
  } else if (event.code === "KeyP" && !event.repeat) togglePause();
}

// 松开方向键时停止对应方向的挡板移动。
function keyup(event: KeyboardEvent): void {
  held.delete(event.code);
}

// 页面失焦或进入后台时暂停，避免关卡继续下移。
function hide(): void {
  held.clear();
  if (game.value.status === "playing") paused.value = true;
}

// 根据当前阶段生成关卡标题。
const levelLabel = computed(() =>
  game.value.level <= CAMPAIGN_LEVELS
    ? `第 ${game.value.level} / ${CAMPAIGN_LEVELS} 关`
    : `无尽 · 第 ${game.value.level - CAMPAIGN_LEVELS} 波`,
);

// 将最高进度转换成战役关卡或无尽波次文案。
const bestLevelLabel = computed(() => {
  if (bestLevel.value <= 0) return "暂无";
  return bestLevel.value <= CAMPAIGN_LEVELS
    ? `第 ${bestLevel.value} 关`
    : `无尽第 ${bestLevel.value - CAMPAIGN_LEVELS} 波`;
});

// 达到单项强化上限时禁用该选项，避免选择无效奖励。
function upgradeAvailable(type: UpgradeType): boolean {
  return game.value.upgrades[type] < UPGRADE_LIMITS[type];
}

// 按砖块耐久等级返回颜色，五种颜色中四种专用于硬砖。
function brickColor(brick: Brick): string {
  return brickColors[Math.min(5, Math.max(1, brick.maxHp))] ?? brickColors[1];
}

// 汇总耐久、方向和特殊属性标记，放在砖块中央便于识别。
function brickLabel(brick: Brick): string {
  const markers: string[] = [];
  if (brick.maxHp > 1) markers.push(String(brick.hp));
  if (brick.requiredSide) markers.push(directionGlyphs[brick.requiredSide]);
  if (brick.consumesBall) markers.push("吞");
  if (brick.explosive) markers.push("✹");
  return markers.join(" ");
}

// 返回遮罩层在准备、暂停、通关选择和失败时的标题。
function overlayTitle(): string {
  if (game.value.status === "upgrade") return "关卡完成，选择强化";
  if (game.value.status === "lost") return "砖潮越过底线";
  if (paused.value) return "暂时歇一歇";
  if (game.value.level > CAMPAIGN_LEVELS) return "无尽模式准备就绪";
  return `准备好迎接第 ${game.value.level} 关了吗？`;
}

// 返回遮罩层对应的简短玩法说明。
function overlayMessage(): string {
  if (game.value.status === "upgrade")
    return game.value.level === CAMPAIGN_LEVELS
      ? "这是最后一次关卡强化；选择后进入无尽模式。"
      : "选一项强化带入下一关，生命会在新关开始时恢复。";
  if (game.value.status === "lost")
    return "砖块每行触底会扣一格生命；漏接小球不会扣血。再开一趟远征吧。";
  if (paused.value) return "准备好后继续接住下落的砖潮。";
  if (game.value.level > CAMPAIGN_LEVELS)
    return "强化不再增加，砖块会持续变快、变硬。";
  return "拖动挡板反弹小球，打碎本关砖阵。";
}

// 按实际帧间隔移动挡板并推进物理模拟。
function frame(now: number): void {
  const delta = lastFrame ? Math.min(Math.max(now - lastFrame, 0), 50) : 16;
  lastFrame = now;
  if (!paused.value) {
    const direction =
      Number(held.has("ArrowRight") || held.has("KeyD")) -
      Number(held.has("ArrowLeft") || held.has("KeyA"));
    if (direction)
      apply(
        movePaddle(
          game.value,
          game.value.paddle + direction * 420 * (delta / 1000),
        ),
      );
    apply(advance(game.value, delta / 1000));
  }
  frameId = requestAnimationFrame(frame);
}

// 挂载时启动动画及全局输入监听。
onMounted(() => {
  lastFrame = performance.now();
  frameId = requestAnimationFrame(frame);
  window.addEventListener("keydown", keydown);
  window.addEventListener("keyup", keyup);
  window.addEventListener("blur", hide);
  document.addEventListener("visibilitychange", hide);
});

// 离开游戏时停止动画并移除全局输入监听。
onUnmounted(() => {
  cancelAnimationFrame(frameId);
  window.removeEventListener("keydown", keydown);
  window.removeEventListener("keyup", keyup);
  window.removeEventListener("blur", hide);
  document.removeEventListener("visibilitychange", hide);
});
</script>

<template>
  <div class="game-status">
    <strong>
      {{ levelLabel }}
      <span class="muted">/ 最高 {{ bestLevelLabel }}</span>
    </strong>
    <span class="expedition-score">
      得分 {{ game.score }} <span class="muted">/ 纪录 {{ bestScore }}</span>
    </span>
    <el-button @click="reset">重新开始</el-button>
  </div>

  <div class="expedition-stats">
    <span>生命 {{ "♥".repeat(game.lives) || "—" }}</span>
    <span>砖块 {{ game.bricks.length }}</span>
    <span>大球 +{{ game.upgrades.big }}</span>
    <span>速度 +{{ game.upgrades.fast }}</span>
    <span>分裂 {{ Math.round(splitChance(game.upgrades) * 100) }}%</span>
  </div>

  <div class="expedition-stage">
    <svg
      class="expedition-board"
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      role="img"
      aria-label="砖潮远征场地，可左右拖动控制挡板"
      @pointerdown="pointerDown"
      @pointermove="pointer"
    >
      <defs>
        <pattern
          id="brick-tide-grid"
          width="24"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke="#dce5d2"
            stroke-width="0.6"
          />
        </pattern>
      </defs>
      <rect :width="WIDTH" :height="HEIGHT" fill="url(#brick-tide-grid)" />
      <line
        x1="0"
        :x2="WIDTH"
        :y1="HEIGHT - 2"
        :y2="HEIGHT - 2"
        stroke="#d47d65"
        stroke-width="3"
        stroke-dasharray="8 7"
      />
      <g v-for="brick in game.bricks" :key="brick.id">
        <rect
          :x="brick.x"
          :y="brick.y"
          :width="brick.width"
          :height="brick.height"
          :fill="brickColor(brick)"
          :stroke="brick.explosive ? '#7a4b4d' : '#fff9e5'"
          :stroke-width="brick.explosive ? 2 : 1"
          rx="4"
        />
        <text
          v-if="brickLabel(brick)"
          :x="brick.x + brick.width / 2"
          :y="brick.y + brick.height / 2 + 3"
          text-anchor="middle"
          class="brick-label"
        >
          {{ brickLabel(brick) }}
        </text>
      </g>
      <rect
        :x="game.paddle - PADDLE_WIDTH / 2"
        :y="PADDLE_Y"
        :width="PADDLE_WIDTH"
        height="12"
        rx="6"
        fill="#547f51"
      />
      <circle
        v-for="ball in game.balls"
        :key="ball.id"
        :cx="ball.x"
        :cy="ball.y"
        :r="ballRadius(game.upgrades)"
        fill="#b17a43"
        stroke="#fff8de"
        stroke-width="2"
      />
    </svg>

    <div
      v-if="paused || game.status !== 'playing'"
      class="expedition-overlay"
      aria-live="polite"
    >
      <strong>{{ overlayTitle() }}</strong>
      <p>{{ overlayMessage() }}</p>
      <div v-if="game.status === 'upgrade'" class="upgrade-choices">
        <button
          v-for="upgrade in upgrades"
          :key="upgrade.id"
          class="upgrade-card"
          :disabled="!upgradeAvailable(upgrade.id)"
          :class="{ capped: !upgradeAvailable(upgrade.id) }"
          @click="selectUpgrade(upgrade.id)"
        >
          <span class="upgrade-icon">{{ upgrade.icon }}</span>
          <strong>{{ upgrade.title }}</strong>
          <small>{{ upgrade.description }}</small>
        </button>
      </div>
      <el-button
        v-else-if="game.status === 'ready' || paused || game.status === 'lost'"
        type="primary"
        @click="paused || game.status === 'ready' ? start() : reset()"
      >
        {{
          paused
            ? "继续游戏"
            : game.status === "lost"
              ? "再来一趟"
              : game.level > CAMPAIGN_LEVELS
                ? "进入无尽"
                : "开始本关"
        }}
      </el-button>
    </div>
  </div>

  <div class="game-actions">
    <el-button
      v-if="game.status === 'playing'"
      @click="togglePause"
      >{{ paused ? "继续" : "暂停" }}</el-button
    >
  </div>
  <p class="game-note">
    ← → / A D 或拖动挡板 · 空格开始 · P 暂停<br />
    彩色砖块标出耐久；箭头指出可命中侧；吞球砖会和球一起消失；爆裂砖打碎时伤害四邻砖。
  </p>
</template>

<style scoped>
.expedition-score {
  margin-left: auto;
}
.expedition-stats {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin: -7px 0 14px;
  color: #7c896c;
  font-size: 12px;
}
.expedition-stage {
  position: relative;
  max-width: 480px;
  margin: auto;
  border: 4px solid #cbd7bb;
  border-radius: 12px;
  overflow: hidden;
  background: #f0f4e7;
}
.expedition-board {
  display: block;
  width: 100%;
  touch-action: none;
  user-select: none;
}
.brick-label {
  fill: #fffdf2;
  font-size: 8px;
  font-weight: 800;
  paint-order: stroke;
  stroke: #334a3a55;
  stroke-width: 1.6px;
  stroke-linejoin: round;
}
.expedition-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 20px;
  background: #f0f4e7e8;
  text-align: center;
}
.expedition-overlay > strong {
  font-size: 23px;
}
.expedition-overlay > p {
  max-width: 360px;
  margin: 0;
  color: #75846d;
  font-size: 13px;
  line-height: 1.7;
}
.upgrade-choices {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
  width: 100%;
  max-width: 420px;
}
.upgrade-card {
  display: flex;
  min-height: 142px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 10px 8px;
  border: 1px solid #d7dfca;
  border-radius: 12px;
  background: #fffdf6;
  color: #405e45;
  box-shadow: 0 3px 10px #30463112;
  transition: transform 0.15s, box-shadow 0.15s;
}
.upgrade-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 7px 14px #30463120;
}
.upgrade-card.capped {
  cursor: default;
  opacity: 0.5;
}
.upgrade-card.capped:hover {
  transform: none;
  box-shadow: 0 3px 10px #30463112;
}
.upgrade-icon {
  color: #b17a43;
  font-size: 27px;
}
.upgrade-card small {
  color: #85917e;
  font-size: 10px;
  line-height: 1.5;
}
.game-actions {
  min-height: 21px;
}
.game-note {
  max-width: 520px;
  margin: 13px auto 0;
  text-align: center;
  color: #8a9780;
  font-size: 11px;
  line-height: 1.8;
}
@media (max-width: 460px) {
  .expedition-stats {
    justify-content: center;
    font-size: 10px;
  }
  .expedition-overlay {
    gap: 11px;
    padding: 12px;
  }
  .expedition-overlay > strong {
    font-size: 19px;
  }
  .expedition-overlay > p {
    font-size: 11px;
  }
  .upgrade-choices {
    gap: 5px;
  }
  .upgrade-card {
    min-height: 128px;
    padding: 8px 5px;
    font-size: 12px;
  }
  .upgrade-card small {
    font-size: 9px;
  }
}
</style>
