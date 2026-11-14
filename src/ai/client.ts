import type {
  ChatRequest,
  ConnectionOptions,
  ModelReply,
} from "../../shared/ai/contracts.ts";

export class AiClientError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

// 密钥仅放认证头；错误不回显请求体或供应商原文。
async function request<T>(
  path: string,
  data: unknown,
  key: string,
  signal: AbortSignal,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/ai/${path}`, {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(data),
    });
  } catch {
    if (signal.aborted) throw new AiClientError("ABORTED", "请求已停止。");
    throw new AiClientError(
      "NETWORK_ERROR",
      "无法连接AI服务，请确认后端已启动。",
    );
  }
  let body;
  try {
    body = await response.json();
  } catch {
    throw new AiClientError(
      "BAD_RESPONSE",
      "AI服务响应异常，请确认后端和代理配置。",
    );
  }
  if (!response.ok)
    throw new AiClientError(
      body.error?.code ?? "SERVER_ERROR",
      body.error?.message ?? "AI请求失败。",
    );
  return body as T;
}

// 浏览器负责工具执行，后端每次只完成一轮模型请求。
export function requestChat(
  input: ChatRequest,
  key: string,
  signal: AbortSignal,
) {
  return request<ModelReply>("chat", input, key, signal);
}

// 开启工具时同时验证模型能返回一次工具调用，不执行游戏操作。
export function testConnection(
  config: ConnectionOptions,
  key: string,
  signal: AbortSignal,
) {
  return request<{ ok: true; toolsSupported: boolean }>(
    "test",
    { config },
    key,
    signal,
  );
}
