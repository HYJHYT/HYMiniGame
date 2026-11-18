import type { ToolName } from "../../shared/ai/contracts.ts";

export interface LegalAction {
  id: string;
  label: string;
}
export interface GameSnapshot {
  game: string;
  version: number;
  mode: string;
  turn: number;
  userSide: number;
  opponentSide: number | null;
  result: string | null;
  rules: string;
  canAct?: boolean;
  [key: string]: unknown;
}
export interface ToolResult {
  ok: boolean;
  data?: unknown;
  error?: { code: string; message: string };
}
export interface GameAdapter {
  snapshot(): GameSnapshot;
  legalActions(): LegalAction[];
  showHint(actionId: string, explanation: string): ToolResult;
  commit(actionId: string, side: number, version: number): ToolResult;
  clearHint(): void;
  fallback(version: number): ToolResult;
}
export type RunPurpose = "chat" | "hint" | "assist" | "opponent" | "event";
export interface ToolContext {
  adapter: GameAdapter;
  version: number;
  side: number;
  purpose: RunPurpose;
  consumed: boolean;
}

// 错误只描述当前游戏状态，不包含模型配置或密钥。
export function toolError(code: string, message: string): ToolResult {
  return { ok: false, error: { code, message } };
}

// 工具开放列表由应用控制，不接受模型自行扩展操作权限。
export function availableTools(
  purpose: RunPurpose,
  active: boolean,
): ToolName[] {
  if (!active) return [];
  const names: ToolName[] = ["get_game_state", "get_legal_actions"];
  if (purpose === "hint") names.push("show_hint");
  if (purpose === "assist") names.push("play_user_move");
  if (purpose === "opponent") names.push("play_opponent_move");
  return names;
}

// 在同一同步调用内检查权限和提交；重复工具调用不能跨回合执行。
export function executeGameTool(
  name: ToolName,
  args: unknown,
  ctx: ToolContext,
): ToolResult {
  const snapshot = ctx.adapter.snapshot();
  if (snapshot.version !== ctx.version)
    return toolError("STALE_STATE", "棋盘已经变化，请重新决策。");
  if (!availableTools(ctx.purpose, true).includes(name))
    return toolError("NOT_AUTHORIZED", "本次请求未开放这个工具。");
  if (name === "get_game_state" || name === "get_legal_actions") {
    if (
      !args ||
      typeof args !== "object" ||
      Array.isArray(args) ||
      Object.keys(args).length
    )
      return toolError("INVALID_ARGUMENTS", "读取工具不接受参数。");
    return {
      ok: true,
      data:
        name === "get_game_state"
          ? snapshot
          : {
              version: snapshot.version,
              turn: snapshot.turn,
              actions: ctx.adapter.legalActions(),
            },
    };
  }
  if (ctx.consumed)
    return toolError("ALREADY_APPLIED", "本次提示或操作已经完成。");
  if (snapshot.result) return toolError("GAME_OVER", "游戏已经结束。");
  if (snapshot.canAct === false)
    return toolError(
      "PHASE_NOT_PLAYABLE",
      "当前阶段需要玩家确认，不能执行棋步。",
    );
  if (snapshot.turn !== ctx.side)
    return toolError("NOT_YOUR_TURN", "当前不是这一方行棋。");
  // 动作编号必须来自当前合法列表，模型不能直接拼装棋盘数据。
  if (!args || typeof args !== "object" || Array.isArray(args))
    return toolError("INVALID_ARGUMENTS", "操作需要合法动作编号。");
  const data = args as Record<string, unknown>;
  if (
    typeof data.actionId !== "string" ||
    !data.actionId ||
    data.actionId.length > 100
  )
    return toolError("INVALID_ARGUMENTS", "操作需要合法动作编号。");
  if (name === "show_hint") {
    if (snapshot.mode !== "local" && ctx.side !== snapshot.userSide)
      return toolError("NOT_YOUR_TURN", "请等待对手完成后再请求提示。");
    if (
      Object.keys(data).some(
        (key) => !["actionId", "explanation"].includes(key),
      ) ||
      typeof data.explanation !== "string" ||
      !data.explanation.trim() ||
      data.explanation.length > 600
    )
      return toolError("INVALID_ARGUMENTS", "提示需要合法动作编号和简短说明。");
    const result = ctx.adapter.showHint(data.actionId, data.explanation);
    if (result.ok) ctx.consumed = true;
    return result;
  }
  if (Object.keys(data).some((key) => key !== "actionId"))
    return toolError("INVALID_ARGUMENTS", "走棋参数只能包含动作编号。");
  if (
    name === "play_opponent_move" &&
    (snapshot.mode !== "ai" || ctx.side !== snapshot.opponentSide)
  )
    return toolError("NOT_YOUR_TURN", "当前不是AI对手回合。");
  if (name === "play_user_move" && ctx.purpose !== "assist")
    return toolError("ASSIST_NOT_AUTHORIZED", "未获得本次代玩权限。");
  if (
    name === "play_user_move" &&
    snapshot.mode !== "local" &&
    ctx.side !== snapshot.userSide
  )
    return toolError("NOT_YOUR_TURN", "不能代替对手行棋。");
  const result = ctx.adapter.commit(data.actionId, ctx.side, ctx.version);
  if (result.ok) ctx.consumed = true;
  return result;
}
