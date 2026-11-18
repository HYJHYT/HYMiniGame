import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import type {
  ChatRequest,
  ConnectionOptions,
  ToolName,
  WireMessage,
} from "../shared/ai/contracts.ts";
import { providerBaseURL } from "../shared/ai/providers.ts";
import { TOOL_DEFINITIONS } from "../shared/ai/tools.ts";
import { chat } from "./providers/index.ts";
import { ProviderError } from "./providers/openaiCompatible.ts";

// 所有响应禁止缓存；服务端从不记录认证头、请求体或供应商原始回复。
function send(res: ServerResponse, status: number, data: unknown): void {
  if (res.destroyed) return;
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(data));
}

// 请求体有明确字节上限，防止无界读入内存。
async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    // 中国跳棋等游戏的完整合法动作表可能较长，仍保留固定请求上限。
    if (size > 512_000)
      throw new ProviderError(
        "BODY_TOO_LARGE",
        "请求内容过大，请缩短聊天记录。",
        413,
      );
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new ProviderError("INVALID_REQUEST", "请求不是有效的 JSON。", 400);
  }
}

// 仅接受明确的连接配置，地址在校验后由供应商适配器生成。
function validateConfig(value: unknown): ConnectionOptions {
  const c = value as ConnectionOptions | null;
  if (
    !c ||
    !["deepseek", "openai", "qwen"].includes(c.provider) ||
    typeof c.model !== "string" ||
    !/^[\w.\-:/]{1,160}$/.test(c.model) ||
    !["beijing", "singapore"].includes(c.region) ||
    typeof c.toolsEnabled !== "boolean" ||
    typeof c.workspace !== "string" ||
    c.workspace.length > 180
  )
    throw new ProviderError(
      "INVALID_CONFIG",
      "模型配置无效，请检查模型名和地域。",
      400,
    );
  try {
    providerBaseURL(c);
  } catch {
    throw new ProviderError(
      "INVALID_ENDPOINT",
      "工作空间域名不符合所选地域的官方地址格式。",
      400,
    );
  }
  return c;
}

// 验证工具消息配对关系，不接受客户端注入系统角色或孤立工具结果。
function validateMessages(value: unknown): WireMessage[] {
  if (!Array.isArray(value) || !value.length || value.length > 40)
    throw new ProviderError("INVALID_MESSAGES", "聊天记录数量不合法。", 400);
  const pending = new Set<string>();
  const clean: WireMessage[] = [];
  for (const v of value) {
    if (
      !v ||
      !["user", "assistant", "tool"].includes(v.role) ||
      (typeof v.content !== "string" && v.content !== null) ||
      (v.content?.length ?? 0) > (v.role === "tool" ? 100_000 : 12_000)
    )
      throw new ProviderError("INVALID_MESSAGES", "聊天消息格式不合法。", 400);
    if (pending.size && v.role !== "tool")
      throw new ProviderError("INVALID_MESSAGES", "工具结果不完整。", 400);
    const msg: WireMessage = { role: v.role, content: v.content };
    if (v.role === "tool") {
      if (typeof v.tool_call_id !== "string" || !pending.delete(v.tool_call_id))
        throw new ProviderError(
          "INVALID_MESSAGES",
          "工具调用与结果不匹配。",
          400,
        );
      msg.tool_call_id = v.tool_call_id;
    } else if (v.tool_calls !== undefined) {
      if (
        v.role !== "assistant" ||
        !Array.isArray(v.tool_calls) ||
        v.tool_calls.length > 5
      )
        throw new ProviderError(
          "INVALID_MESSAGES",
          "工具调用格式不合法。",
          400,
        );
      msg.tool_calls = v.tool_calls.map((call: unknown) => {
        const c = call as {
          id?: unknown;
          type?: unknown;
          function?: { name?: unknown; arguments?: unknown };
        };
        if (
          !c ||
          typeof c.id !== "string" ||
          c.id.length > 200 ||
          pending.has(c.id) ||
          c.type !== "function" ||
          typeof c.function?.name !== "string" ||
          !Object.hasOwn(TOOL_DEFINITIONS, c.function.name) ||
          typeof c.function.arguments !== "string" ||
          c.function.arguments.length > 8000
        )
          throw new ProviderError(
            "INVALID_MESSAGES",
            "工具调用格式不合法。",
            400,
          );
        pending.add(c.id);
        return {
          id: c.id,
          type: "function" as const,
          function: {
            name: c.function.name as ToolName,
            arguments: c.function.arguments,
          },
        };
      });
    }
    clean.push(msg);
  }
  if (pending.size)
    throw new ProviderError("INVALID_MESSAGES", "缺少工具执行结果。", 400);
  return clean;
}

// 仅本机开发默认放行本机来源；公网部署需显式配置精确来源。
function allowedOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  if ((process.env.AI_ALLOWED_ORIGINS ?? "").split(",").includes(origin))
    return true;
  try {
    const url = new URL(origin);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    );
  } catch {
    return false;
  }
}

// 使用原生 HTTP 提供无状态代理，测试可注入模型传输而不需要真实密钥。
export function createAiServer(transport = chat) {
  const limits = new Map<
    string,
    { count: number; active: number; until: number }
  >();
  let active = 0;
  return createServer(async (req, res) => {
    if (!["/api/ai/chat", "/api/ai/test"].includes(req.url ?? "")) {
      send(res, 404, { error: { code: "NOT_FOUND", message: "接口不存在。" } });
      return;
    }
    if (req.method !== "POST") {
      send(res, 405, {
        error: { code: "METHOD_NOT_ALLOWED", message: "仅支持 POST。" },
      });
      return;
    }
    if (!allowedOrigin(req)) {
      send(res, 403, {
        error: { code: "ORIGIN_DENIED", message: "当前站点来源未获允许。" },
      });
      return;
    }
    const ip = req.socket.remoteAddress ?? "local";
    const now = Date.now();
    for (const [id, limit] of limits)
      if (limit.until < now && !limit.active) limits.delete(id);
    const limit = limits.get(ip) ?? {
      count: 0,
      active: 0,
      until: now + 60_000,
    };
    if (limit.until < now) {
      limit.count = 0;
      limit.until = now + 60_000;
    }
    if (
      limit.count >= 30 ||
      limit.active >= 2 ||
      active >= 8 ||
      (limits.size >= 1000 && !limits.has(ip))
    ) {
      send(res, 429, {
        error: { code: "LOCAL_RATE_LIMIT", message: "请求较多，请稍后再试。" },
      });
      return;
    }
    limit.count++;
    limit.active++;
    active++;
    limits.set(ip, limit);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 35_000);
    // 浏览器关闭连接时中止上游请求，收起浮窗不会关闭请求。
    res.on("close", () => {
      if (!res.writableEnded) controller.abort();
    });
    try {
      const auth = req.headers.authorization ?? "";
      const key = auth.startsWith("Bearer ") ? auth.slice(7) : "";
      if (!/^[\x21-\x7e]{8,512}$/.test(key))
        throw new ProviderError("INVALID_KEY", "请填写有效的 API Key。", 401);
      if (!req.headers["content-type"]?.startsWith("application/json"))
        throw new ProviderError("INVALID_REQUEST", "请求必须使用 JSON。", 400);
      const body = (await readBody(req)) as Record<string, unknown>;
      if (!body || typeof body !== "object")
        throw new ProviderError("INVALID_REQUEST", "请求格式无效。", 400);
      const config = validateConfig(body.config);
      let input: ChatRequest;
      const testing = req.url === "/api/ai/test";
      if (testing) {
        input = {
          config,
          context: { connectionTest: true },
          messages: [
            {
              role: "user",
              content: config.toolsEnabled
                ? "这是连接测试，请调用 get_game_state。"
                : "这是连接测试，请只回复：连接成功。",
            },
          ],
          tools: config.toolsEnabled ? ["get_game_state"] : [],
          ...(config.toolsEnabled
            ? { forcedTool: "get_game_state" as const }
            : {}),
        };
      } else {
        if (
          !Array.isArray(body.tools) ||
          body.tools.length > 5 ||
          body.tools.some(
            (name) =>
              typeof name !== "string" ||
              !Object.hasOwn(TOOL_DEFINITIONS, name),
          )
        )
          throw new ProviderError("INVALID_TOOLS", "工具列表无效。", 400);
        const tools = config.toolsEnabled ? (body.tools as ToolName[]) : [];
        if (
          body.forcedTool !== undefined &&
          (typeof body.forcedTool !== "string" ||
            !tools.includes(body.forcedTool as ToolName))
        )
          throw new ProviderError(
            "INVALID_TOOLS",
            "强制调用的工具未开放。",
            400,
          );
        if (JSON.stringify(body.context ?? null).length > 100_000)
          throw new ProviderError("INVALID_CONTEXT", "游戏上下文过大。", 400);
        input = {
          config,
          messages: validateMessages(body.messages),
          context: body.context ?? null,
          tools,
          forcedTool: body.forcedTool as ToolName | undefined,
        };
      }
      const reply = await transport(input, key, controller.signal);
      if (testing) {
        if (
          config.toolsEnabled &&
          !reply.message.tool_calls?.some(
            (call) => call.function.name === "get_game_state",
          )
        )
          throw new ProviderError(
            "TOOLS_UNSUPPORTED",
            "模型没有完成工具调用。可更换模型，或关闭游戏工具后使用纯聊天。",
            400,
          );
        if (!config.toolsEnabled && !reply.message.content?.trim())
          throw new ProviderError(
            "BAD_RESPONSE",
            "模型没有返回连接测试文字，请重试或更换模型。",
            400,
          );
        send(res, 200, { ok: true, toolsSupported: config.toolsEnabled });
      } else send(res, 200, reply);
    } catch (error) {
      const e =
        error instanceof ProviderError
          ? error
          : new ProviderError(
              controller.signal.aborted ? "TIMEOUT" : "SERVER_ERROR",
              controller.signal.aborted
                ? "请求已取消或超时。"
                : "请求处理失败，请稍后重试。",
            );
      send(res, e.status, { error: { code: e.code, message: e.message } });
    } finally {
      clearTimeout(timeout);
      limit.active--;
      active--;
    }
  });
}
