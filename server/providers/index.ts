import type { ChatRequest } from "../../shared/ai/contracts.ts";
import { providerBaseURL } from "../../shared/ai/providers.ts";
import { compatibleChat } from "./openaiCompatible.ts";

// 供应商注册表集中处理参数差异，游戏代码不感知协议。
const adapters = {
  openai: (input: ChatRequest, key: string, signal: AbortSignal) =>
    compatibleChat(
      input,
      key,
      providerBaseURL(input.config),
      /^gpt-5(?:[.-]|$)/.test(input.config.model)
        ? { reasoning_effort: "low" }
        : {},
      signal,
    ),
  deepseek: (input: ChatRequest, key: string, signal: AbortSignal) =>
    compatibleChat(
      input,
      key,
      providerBaseURL(input.config),
      { thinking: { type: "disabled" } },
      signal,
    ),
  qwen: (input: ChatRequest, key: string, signal: AbortSignal) =>
    compatibleChat(
      input,
      key,
      providerBaseURL(input.config),
      { enable_thinking: false },
      signal,
    ),
};

// 密钥只在当前调用中传递，不写入全局状态。
export function chat(input: ChatRequest, key: string, signal: AbortSignal) {
  return adapters[input.config.provider](input, key, signal);
}
