import type { ToolName } from "./contracts.ts";

const empty = {
  type: "object",
  properties: {},
  required: [],
  additionalProperties: false,
};
const action = {
  type: "object",
  properties: {
    row: {
      type: "integer",
      minimum: 1,
      maximum: 15,
      description: "行号，从1开始",
    },
    col: {
      type: "integer",
      minimum: 1,
      maximum: 15,
      description: "列号，从1开始",
    },
  },
  required: ["row", "col"],
  additionalProperties: false,
};
// 模型工具声明与执行端使用同一名称；参数仍需在浏览器执行前再次校验。
export const TOOL_DEFINITIONS: Record<
  ToolName,
  {
    type: "function";
    function: { name: ToolName; description: string; parameters: object };
  }
> = {
  get_game_state: {
    type: "function",
    function: {
      name: "get_game_state",
      description: "读取当前游戏、规则、完整棋盘、回合和结果；坐标从1开始。",
      parameters: empty,
    },
  },
  get_legal_actions: {
    type: "function",
    function: {
      name: "get_legal_actions",
      description: "读取当前回合的所有合法落点；合法不代表最优。",
      parameters: empty,
    },
  },
  show_hint: {
    type: "function",
    function: {
      name: "show_hint",
      description: "应用户要求展示一条建议，只高亮，不落子。",
      parameters: {
        type: "object",
        properties: { action, explanation: { type: "string", maxLength: 600 } },
        required: ["action", "explanation"],
        additionalProperties: false,
      },
    },
  },
  play_opponent_move: {
    type: "function",
    function: {
      name: "play_opponent_move",
      description: "AI对战中代表白方执行一步；仅在白方回合允许。",
      parameters: action,
    },
  },
  play_user_move: {
    type: "function",
    function: {
      name: "play_user_move",
      description: "用户明确授权后代表用户走一步；一次授权仅允许一步。",
      parameters: action,
    },
  },
};
