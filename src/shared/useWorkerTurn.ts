import { onUnmounted, ref } from "vue";
// 后台搜索统一管理：取消即终止线程，旧消息使用序号隔离，异常时执行合法兜底着。
export function useWorkerTurn<Q, M>(
  enabled: () => boolean,
  payload: () => Q,
  create: () => Worker,
  apply: (move: M) => void,
  fallback: () => void,
) {
  let worker: Worker | null = null,
    timer: ReturnType<typeof setTimeout> | undefined,
    sequence = 0;
  const notice = ref("");
  // 同时清理线程、超时监视及旧结果资格。
  function cancel(): void {
    sequence++;
    worker?.terminate();
    worker = null;
    clearTimeout(timer);
  }
  // 仅当前棋局仍在电脑回合时执行兜底，不允许旧棋局改变新棋局。
  function fail(id: number): void {
    if (id !== sequence) return;
    cancel();
    if (enabled()) {
      notice.value = "电脑搜索未完成，已使用快速合法走法。";
      fallback();
    }
  }
  // 发起单次搜索，给线程启动和消息传递预留额外时间。
  function request(): void {
    cancel();
    if (!enabled()) return;
    notice.value = "";
    const id = sequence;
    try {
      worker = create();
      // 返回结果必须属于当前搜索且棋局仍允许电脑操作。
      worker.onmessage = (event: MessageEvent<M | null>) => {
        if (id !== sequence || !enabled()) return;
        if (event.data === null) {
          fail(id);
          return;
        }
        cancel();
        apply(event.data);
      };
      // 模块加载或搜索异常时保持游戏可继续。
      worker.onerror = () => fail(id);
      timer = setTimeout(() => fail(id), 2500);
      worker.postMessage(payload());
    } catch {
      fail(id);
    }
  }
  onUnmounted(cancel);
  return { request, cancel, notice };
}
