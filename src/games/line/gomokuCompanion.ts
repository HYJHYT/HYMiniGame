import type {
  GameAdapter,
  GomokuSnapshot,
  PlaceAction,
  ToolResult,
} from "../../ai/gameAdapter";
import { toolError } from "../../ai/gameAdapter.ts";

interface Bindings {
  snapshot(): GomokuSnapshot;
  commit(action: PlaceAction, side: number, version: number): ToolResult;
  mark(index: number | null, explanation: string): void;
  fallback(version: number): ToolResult;
}

// 适配器只通过显式回调访问游戏，不持有Vue组件或模型服务。
export function createGomokuAdapter(bindings: Bindings): GameAdapter {
  return {
    snapshot: bindings.snapshot,
    commit: bindings.commit,
    fallback: bindings.fallback,
    clearHint: () => bindings.mark(null, ""),
    legalActions() {
      const state = bindings.snapshot();
      if (state.result) return [];
      return state.board.flatMap((row, r) =>
        row.flatMap((cell, c) => (cell ? [] : [{ row: r + 1, col: c + 1 }])),
      );
    },
    showHint(action, explanation) {
      const state = bindings.snapshot();
      if (state.result) return toolError("GAME_OVER", "本局已结束。");
      if (
        !Number.isInteger(action.row) ||
        !Number.isInteger(action.col) ||
        action.row < 1 ||
        action.row > state.size ||
        action.col < 1 ||
        action.col > state.size ||
        state.board[action.row - 1]?.[action.col - 1] !== 0
      )
        return toolError("ILLEGAL_ACTION", "提示位置不合法或已有棋子。");
      bindings.mark(
        (action.row - 1) * state.size + action.col - 1,
        explanation,
      );
      return {
        ok: true,
        data: { action, explanation, message: "已高亮建议位置，尚未落子。" },
      };
    },
  };
}
