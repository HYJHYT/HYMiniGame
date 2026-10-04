import { ref, type Ref } from "vue";
import { move, settle, type Layout, type Piece } from "./engine";
// 封装指针捕获与坐标转换，使鼠标和触屏使用相同的拖动规则。
export function useDrag(
  stage: Ref<HTMLElement | undefined>,
  pieces: Ref<Piece[]>,
  n: Ref<number>,
  layout: Ref<Layout>,
  enabled: () => boolean,
) {
  const active = ref(-1),
    top = ref(-1);
  let drag: {
    pointer: number;
    offsetX: number;
    offsetY: number;
    element: HTMLElement;
  } | null = null;
  // 将屏幕坐标映射到布局坐标，兼容页面滚动和容器缩放。
  function point(event: PointerEvent): { x: number; y: number } {
    const rect = stage.value!.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * layout.value.width,
      y: ((event.clientY - rect.top) / rect.height) * layout.value.height,
    };
  }
  // 一次只捕获一个主指针，正确碎片不再允许移动。
  function down(event: PointerEvent, id: number): void {
    if (
      !enabled() ||
      drag ||
      !event.isPrimary ||
      event.button !== 0 ||
      !stage.value
    )
      return;
    const piece = pieces.value.find((p) => p.id === id);
    if (!piece || piece.locked) return;
    event.preventDefault();
    const pos = point(event),
      element = event.currentTarget as HTMLElement;
    element.focus({ preventScroll: true });
    element.setPointerCapture(event.pointerId);
    drag = {
      pointer: event.pointerId,
      offsetX: pos.x - piece.x,
      offsetY: pos.y - piece.y,
      element,
    };
    active.value = id;
    top.value = id;
  }
  // 拖动只改变位置，不在经过正确格子时提前吸附。
  function motion(event: PointerEvent): void {
    if (!drag || event.pointerId !== drag.pointer || !stage.value) return;
    const pos = point(event);
    pieces.value = pieces.value.map((p) =>
      p.id === active.value
        ? move(
            p,
            pos.x - drag!.offsetX,
            pos.y - drag!.offsetY,
            n.value,
            layout.value,
          )
        : p,
    );
  }
  // 取消或重开只结束捕获，不把碎片移回起点。
  function cancel(): void {
    const previous = drag;
    drag = null;
    active.value = -1;
    if (previous?.element.hasPointerCapture(previous.pointer))
      previous.element.releasePointerCapture(previous.pointer);
  }
  // 松手后按最终位置决定是否锁定，错误碎片保留当前位置。
  function up(event: PointerEvent): void {
    if (!drag || event.pointerId !== drag.pointer) return;
    motion(event);
    const id = active.value;
    cancel();
    pieces.value = pieces.value.map((p) =>
      p.id === id ? settle(p, n.value, layout.value) : p,
    );
  }
  // 键盘提供等效移动，回车尝试放置，便于无需鼠标时游玩。
  function key(event: KeyboardEvent, id: number): void {
    if (!enabled() || drag) return;
    const steps: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (!steps[event.key] && event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    top.value = id;
    pieces.value = pieces.value.map((p) => {
      if (p.id !== id || p.locked) return p;
      if (!steps[event.key]) return settle(p, n.value, layout.value);
      const [x, y] = steps[event.key],
        step = event.shiftKey ? 20 : 5;
      return move(p, p.x + x * step, p.y + y * step, n.value, layout.value);
    });
  }
  return { active, top, down, motion, up, cancel, key };
}
