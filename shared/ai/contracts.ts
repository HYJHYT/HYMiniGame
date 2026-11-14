export type ProviderId = "deepseek" | "openai" | "qwen";
export type ToolName =
  | "get_game_state"
  | "get_legal_actions"
  | "show_hint"
  | "play_opponent_move"
  | "play_user_move";
export interface ConnectionOptions {
  provider: ProviderId;
  model: string;
  region: "beijing" | "singapore";
  workspace: string;
  toolsEnabled: boolean;
}
export interface ToolCall {
  id: string;
  type: "function";
  function: { name: ToolName; arguments: string };
}
export interface WireMessage {
  role: "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}
export interface ModelReply {
  message: WireMessage;
  usage?: { input: number; output: number };
}
export interface ChatRequest {
  config: ConnectionOptions;
  messages: WireMessage[];
  context: unknown;
  tools: ToolName[];
  forcedTool?: ToolName;
}
export interface ApiFailure {
  error: { code: string; message: string };
}
