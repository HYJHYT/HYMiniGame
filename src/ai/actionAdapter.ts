import {
  toolError,
  type GameAdapter,
  type GameSnapshot,
  type LegalAction,
} from "./gameAdapter.ts";

export interface BoundAction<T> extends LegalAction {
  value: T;
  targets: (number | string)[];
}
export interface ActionBindings<T> {
  snapshot(): GameSnapshot;
  actions(): BoundAction<T>[];
  apply(value: T): boolean | void;
  mark(action: BoundAction<T> | null, explanation: string): void;
  fallback?(): string | null;
}

// 每款游戏只提供规则引擎生成的动作；通用层负责编号、回合及过期校验。
export function createActionAdapter<T>(
  bindings: ActionBindings<T>,
): GameAdapter {
  const active = () => {
    const state = bindings.snapshot();
    return !state.result && state.canAct !== false;
  };
  const adapter: GameAdapter = {
    snapshot: bindings.snapshot,
    legalActions: () =>
      active()
        ? bindings.actions().map(({ id, label }) => ({ id, label }))
        : [],
    clearHint: () => bindings.mark(null, ""),
    showHint(actionId, explanation) {
      const action =
        active() && bindings.actions().find((item) => item.id === actionId);
      if (!action)
        return toolError("ILLEGAL_ACTION", "建议动作已失效或不合法。");
      bindings.mark(action, explanation);
      return {
        ok: true,
        data: {
          actionId,
          description: action.label,
          explanation,
          message: "建议已显示，尚未执行。",
        },
      };
    },
    commit(actionId, side, version) {
      const state = bindings.snapshot();
      if (state.version !== version)
        return toolError("STALE_STATE", "棋盘已经变化。");
      if (!active())
        return toolError("PHASE_NOT_PLAYABLE", "当前阶段不能行棋。");
      if (side !== state.turn)
        return toolError("NOT_YOUR_TURN", "当前不是这一方行棋。");
      const action = bindings.actions().find((item) => item.id === actionId);
      if (!action)
        return toolError("ILLEGAL_ACTION", "该动作不在当前合法列表中。");
      if (bindings.apply(action.value) === false)
        return toolError("ILLEGAL_ACTION", "规则引擎拒绝了该动作。");
      const next = bindings.snapshot();
      if (next.version === version)
        return toolError(
          "ACTION_NOT_APPLIED",
          "游戏没有完成该动作，请重新获取局面。",
        );
      return {
        ok: true,
        data: {
          actionId,
          description: action.label,
          side,
          version: next.version,
          nextTurn: next.turn,
          result: next.result,
        },
      };
    },
    fallback(version) {
      const state = bindings.snapshot();
      if (state.mode !== "ai" || state.turn !== state.opponentSide)
        return toolError("NOT_YOUR_TURN", "当前不是AI回合。");
      const id = bindings.fallback
        ? bindings.fallback()
        : adapter.legalActions()[0]?.id;
      return id
        ? adapter.commit(id, state.turn, version)
        : toolError("ILLEGAL_ACTION", "当前没有合法动作。");
    },
  };
  return adapter;
}
