<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { ElRadioGroup, ElRadioButton } from "element-plus";
import { layoutFor, scatter, reflow, type Piece } from "./engine";
import { pickImage } from "./imagePool";
import { useDrag } from "./useDrag";
const n = ref(3),
  compact = ref(false),
  layout = ref(layoutFor(3, false)),
  pieces = ref<Piece[]>([]);
const host = ref<HTMLElement>(),
  stage = ref<HTMLElement>(),
  url = ref("");
const phase = ref<"loading" | "preview" | "playing" | "won" | "error">(
    "loading",
  ),
  showOriginal = ref(false),
  seconds = ref(0);
let request = 0,
  start = 0,
  observer: ResizeObserver | undefined,
  timer: ReturnType<typeof setInterval> | undefined;
// 完成进度只计算已吸附的碎片。
const progress = computed(() => pieces.value.filter((p) => p.locked).length);
const drag = useDrag(
  stage,
  pieces,
  n,
  layout,
  () => phase.value === "playing" && !showOriginal.value,
);
// 异步换图使用请求编号，过期结果与卸载后的结果均不更新界面。
async function newPicture(): Promise<void> {
  const current = ++request;
  drag.cancel();
  phase.value = "loading";
  showOriginal.value = false;
  pieces.value = [];
  seconds.value = 0;
  const chosen = await pickImage(url.value);
  if (current !== request) return;
  if (!chosen) {
    phase.value = "error";
    return;
  }
  url.value = chosen;
  phase.value = "preview";
}
// 切换分块数量保留当前图片，但重新回到原图预览。
function changeSize(): void {
  drag.cancel();
  layout.value = layoutFor(n.value, compact.value);
  pieces.value = [];
  seconds.value = 0;
  showOriginal.value = false;
  if (url.value && phase.value !== "loading" && phase.value !== "error")
    phase.value = "preview";
}
// 看完完整原图后才打散并开始计时。
function begin(): void {
  if (phase.value !== "preview") return;
  pieces.value = scatter(n.value, layout.value);
  seconds.value = 0;
  start = performance.now();
  phase.value = "playing";
}
// 查看原图前结束拖动，避免被遮挡的碎片继续跟随指针。
function toggleOriginal(): void {
  drag.cancel();
  showOriginal.value = !showOriginal.value;
}
// 百分比定位允许画布随容器等比缩放。
function pieceStyle(piece: Piece): Record<string, string | number> {
  const board = layout.value,
    size = board.size / n.value;
  return {
    left: `${(piece.x / board.width) * 100}%`,
    top: `${(piece.y / board.height) * 100}%`,
    width: `${(size / board.width) * 100}%`,
    height: `${(size / board.height) * 100}%`,
    zIndex: piece.locked ? 1 : drag.top.value === piece.id ? 4 : 2,
  };
}
// 预览和分块采用相同的正方形中心裁切，不压缩原图比例。
function viewBox(id: number): string {
  return `${(id % n.value) * 100} ${Math.floor(id / n.value) * 100} 100 100`;
}
// 最后一块放好后记录最终用时并结束操作。
watch(progress, (count) => {
  if (phase.value === "playing" && count === n.value * n.value) {
    seconds.value = Math.floor((performance.now() - start) / 1000);
    phase.value = "won";
    drag.cancel();
  }
});
// 监听真实容器宽度，横竖屏变化时保持进度与已放置位置。
onMounted(() => {
  observer = new ResizeObserver((entries) => {
    const nextCompact = entries[0].contentRect.width < 560;
    if (nextCompact === compact.value) return;
    drag.cancel();
    compact.value = nextCompact;
    const next = layoutFor(n.value, nextCompact);
    pieces.value = reflow(pieces.value, n.value, layout.value, next);
    layout.value = next;
  });
  if (host.value) observer.observe(host.value);
  timer = setInterval(() => {
    if (phase.value === "playing")
      seconds.value = Math.floor((performance.now() - start) / 1000);
  }, 200);
  void newPicture();
});
// 退出后终止输入、尺寸监听及计时，忽略尚未完成的图片加载。
onUnmounted(() => {
  request++;
  drag.cancel();
  observer?.disconnect();
  clearInterval(timer);
});
</script>
<template>
  <div ref="host" class="puzzle-game">
    <div class="game-status">
      <strong aria-live="polite">{{
        phase === "won"
          ? `拼图完成！用时 ${seconds} 秒`
          : phase === "playing"
            ? `${progress} / ${n * n} 块 · ${seconds} 秒`
            : "拼图 · 先看看原图"
      }}</strong
      ><el-button :disabled="phase === 'loading'" @click="newPicture"
        >换一张</el-button
      >
    </div>
    <div class="puzzle-tools">
      <el-radio-group
        v-model="n"
        aria-label="拼图难度"
        :disabled="phase === 'loading'"
        @change="changeSize"
        ><el-radio-button :value="3">3 × 3</el-radio-button
        ><el-radio-button :value="4">4 × 4</el-radio-button></el-radio-group
      ><el-button
        v-if="phase === 'playing' || phase === 'won'"
        @click="toggleOriginal"
        >{{ showOriginal ? "收起原图" : "查看原图" }}</el-button
      >
    </div>
    <p v-if="phase === 'loading'" class="game-note" role="status">
      正在选取图片…
    </p>
    <div v-else-if="phase === 'error'" class="game-note" role="alert">
      没有可用图片。请在拼图模块的 images
      目录中添加图片，或检查文件是否损坏。<br /><el-button @click="newPicture"
        >重新加载</el-button
      >
    </div>
    <div v-else-if="phase === 'preview'" class="puzzle-preview">
      <img :src="url" alt="本局拼图完整原图" draggable="false" />
      <p class="game-note">记住画面，准备好后再开始。</p>
      <el-button type="primary" @click="begin">开始拼图</el-button>
    </div>
    <template v-else>
      <div
        ref="stage"
        class="puzzle-stage"
        :style="{ aspectRatio: `${layout.width}/${layout.height}` }"
        role="group"
        aria-label="拖拽拼图工作区"
      >
        <div
          class="puzzle-target"
          :style="{
            left: `${(layout.x / layout.width) * 100}%`,
            top: `${(layout.y / layout.height) * 100}%`,
            width: `${(layout.size / layout.width) * 100}%`,
            height: `${(layout.size / layout.height) * 100}%`,
            gridTemplateColumns: `repeat(${n},1fr)`,
          }"
        >
          <span v-for="i in n * n" :key="i"></span>
        </div>
        <button
          v-for="piece in pieces"
          :key="piece.id"
          class="puzzle-piece"
          :class="{
            locked: piece.locked,
            dragging: drag.active.value === piece.id,
          }"
          :style="pieceStyle(piece)"
          :data-piece="piece.id"
          :aria-label="`碎片 ${piece.id + 1}${piece.locked ? '，已拼好' : '，可拖动'}`"
          :disabled="piece.locked || phase === 'won' || showOriginal"
          @pointerdown="drag.down($event, piece.id)"
          @pointermove="drag.motion"
          @pointerup="drag.up"
          @pointercancel="drag.cancel"
          @lostpointercapture="drag.cancel"
          @keydown="drag.key($event, piece.id)"
        >
          <svg :viewBox="viewBox(piece.id)" aria-hidden="true">
            <image
              :href="url"
              x="0"
              y="0"
              :width="n * 100"
              :height="n * 100"
              preserveAspectRatio="xMidYMid slice"
            />
          </svg>
        </button>
        <div v-if="showOriginal" class="puzzle-original">
          <img :src="url" alt="本局拼图参考原图" draggable="false" /><el-button
            @click="toggleOriginal"
            >收起原图</el-button
          >
        </div>
      </div>
      <div class="game-actions">
        <el-button @click="changeSize">重新拼这张</el-button>
      </div>
    </template>
    <p class="game-note">
      把碎片拖到拼图区，放对后自动吸附。放错保留位置，可继续拖动。<br />图片居中裁成正方形
      · 切换难度重新开始<br />键盘：Tab 选择碎片，方向键移动，Shift
      加速，回车放置。
    </p>
  </div>
</template>
<style scoped>
.puzzle-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.puzzle-preview {
  text-align: center;
  margin: 22px auto;
}
.puzzle-preview img {
  display: block;
  width: min(100%, 420px);
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: 10px;
  margin: auto;
}
.puzzle-stage {
  position: relative;
  width: 100%;
  margin-top: 20px;
  background: #eff1e5;
  border-radius: 12px;
  isolation: isolate;
  overflow: hidden;
}
.puzzle-target {
  position: absolute;
  display: grid;
  grid-auto-rows: 1fr;
  background: #dce4cf;
  outline: 2px solid #9aac89;
}
.puzzle-target span {
  border: 1px dashed #a9b99a;
}
.puzzle-piece {
  position: absolute;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: grab;
  touch-action: none;
  user-select: none;
  box-shadow: 0 2px 5px #33462c44;
  outline: 1px solid #fff9;
}
.puzzle-piece svg {
  width: 100%;
  height: 100%;
  display: block;
  pointer-events: none;
}
.puzzle-piece.dragging {
  cursor: grabbing;
  box-shadow: 0 5px 12px #33462c66;
  outline: 2px solid #648d52;
}
.puzzle-piece.locked {
  box-shadow: none;
  outline: 0;
  cursor: default;
  opacity: 1;
}
.puzzle-piece:focus-visible {
  outline: 3px solid #547e43;
  outline-offset: 1px;
}
.puzzle-original {
  position: absolute;
  inset: 0;
  z-index: 6;
  background: #f2f3e7ed;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 16px;
  padding: 18px;
}
.puzzle-original img {
  width: min(100%, 420px);
  max-height: 80%;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: 8px;
}
</style>
