import type { ToolName } from "../../shared/ai/contracts.ts";

export interface PlaceAction {
  row: number;
  col: number;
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
}
// 棋盘细节留在游戏专属快照中，通用会话只读取公共字段。
export interface GomokuSnapshot extends GameSnapshot {
  size: number;
  board: number[][];
  lastMove: PlaceAction | null;
}
export interface ToolResult {
  ok: boolean;
  data?: unknown;
  error?: { code: string; message: string };
}
export interface GameAdapter {
  snapshot(): GameSnapshot;
  legalActions(): PlaceAction[];
  showHint(action: PlaceAction, explanation: string): ToolResult;
  commit(action: PlaceAction, side: number, version: number): ToolResult;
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

// 严格限定行列参数；坐标使用玩家可见的1起始编号。
function parseAction(value: unknown): PlaceAction | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const a = value as Record<string, unknown>;
  if (Object.keys(a).some((k) => !["row", "col"].includes(k))) return null;
  return Number.isInteger(a.row) && Number.isInteger(a.col)
    ? { row: a.row as number, col: a.col as number }
    : null;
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
  if (name === "show_hint") {
    const data = args as { action?: unknown; explanation?: unknown } | null;
    const action = parseAction(data?.action);
    if (
      !data ||
      Object.keys(data).some(
        (key) => !["action", "explanation"].includes(key),
      ) ||
      !action ||
      typeof data.explanation !== "string" ||
      !data.explanation.trim() ||
      data.explanation.length > 600
    )
      return toolError("INVALID_ARGUMENTS", "提示需要合法坐标和简短说明。");
    const result = ctx.adapter.showHint(action, data.explanation);
    if (result.ok) ctx.consumed = true;
    return result;
  }
  const action = parseAction(args);
  if (!action)
    return toolError("INVALID_ARGUMENTS", "落子参数只能包含整数行列。");
  if (
    name === "play_opponent_move" &&
    (snapshot.mode !== "ai" || ctx.side !== snapshot.opponentSide)
  )
    return toolError("NOT_YOUR_TURN", "当前不是AI对手回合。");
  if (name === "play_user_move" && ctx.purpose !== "assist")
    return toolError("ASSIST_NOT_AUTHORIZED", "未获得本次代玩权限。");
  const result = ctx.adapter.commit(action, ctx.side, ctx.version);
  if (result.ok) ctx.consumed = true;
  return result;
}
