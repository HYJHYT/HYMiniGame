import { onUnmounted } from "vue";

// 统一管理电脑回合的延迟执行和取消；重复回合由落子逻辑再次调度。
export function useComputerTurn(enabled: () => boolean, move: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  // 取消旧棋局的待执行任务。
  function cancel(): void {
    clearTimeout(timer);
    timer = undefined;
  }
  // 执行前重新检查回合，防止状态改变后误落子。
  function execute(): void {
    timer = undefined;
    if (enabled()) move();
  }
  // 始终只保留一个待执行回合。
  function schedule(): void {
    cancel();
    if (enabled()) timer = setTimeout(execute, 450);
  }
  onUnmounted(cancel);
  return { schedule, cancel };
}
