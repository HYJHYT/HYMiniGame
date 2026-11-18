import { onUnmounted, watch } from "vue";
import type { ToolName, WireMessage } from "../../shared/ai/contracts.ts";
import { requestChat, testConnection } from "./client.ts";
import {
  availableTools,
  executeGameTool,
  type RunPurpose,
  type ToolContext,
} from "./gameAdapter.ts";
import * as session from "./session.ts";
import { userReplyText } from "./replyText.ts";

let controller: AbortController | null = null;
let testController: AbortController | null = null;
let runSequence = 0;
let opponentVersion = -1;
const queuedChats: string[] = [];

// 单一请求通道串行处理聊天与落子；停止不影响已经成功提交的棋子。
export function stopReply(): void {
  runSequence++;
  controller?.abort();
  controller = null;
  session.busy.value = false;
  if (queuedChats.length) {
    queuedChats.length = 0;
    session.addEntry(
      "notice",
      "未发送的排队消息已取消，可在当前局面重新发送。",
    );
  }
}

// 上下文版本持续递增，重开也不归零；工具自身落子允许继续取得最终回复。
export function bumpGameVersion(cancelPending = true): number {
  if (cancelPending) stopReply();
  return ++session.contextVersion.value;
}

// 明确代玩短语或快捷按钮授予一步权限；含糊请求和否定表达只按聊天处理。
export function detectPurpose(text: string): RunPurpose {
  if (/不要|别|不用|不许|不想|能不能|可不可以|吗|？|\?/.test(text))
    return /提示/.test(text) && !/不要.*提示|不用.*提示|别.*提示/.test(text)
      ? "hint"
      : "chat";
  if (
    /^(?:请|麻烦)?\s*(?:帮我|替我|代我)(?:下|走|落|操作)(?:一|下)?步[吧呀。！!\s]*$/.test(
      text.trim(),
    )
  )
    return "assist";
  if (/提示|建议.*下哪|该下哪里|该走哪/.test(text)) return "hint";
  return "chat";
}

// 偏好或密钥变化时取消旧供应商请求，清空模型上下文，保留界面聊天记录。
export function installCompanion(): void {
  const dispose = watch(session.configSignature, () => {
    stopReply();
    testController?.abort();
    session.testing.value = false;
    session.testedSignature.value = "";
    session.connectionStatus.value = "配置已更改，请测试连接";
    session.history.length = 0;
    session.savePreferences();
    opponentVersion = -1;
    session.gameAdapter.value?.clearHint();
  });
  const turns = watch([session.contextVersion, session.ready], () =>
    queueMicrotask(scheduleOpponent),
  );
  onUnmounted(() => {
    dispose();
    turns();
    stopReply();
    testController?.abort();
  });
}

// 连接测试只验证当前配置，修改配置或关闭页面会使旧结果失效。
export async function testCurrentConnection(): Promise<void> {
  stopReply();
  testController?.abort();
  session.testedSignature.value = "";
  const key = session.currentKey.value.trim();
  if (!key) {
    session.connectionStatus.value = "请先输入 API Key";
    return;
  }
  const signature = session.configSignature();
  const current = new AbortController();
  testController = current;
  session.testing.value = true;
  session.connectionStatus.value = "正在测试连接…";
  const timer = setTimeout(() => current.abort(), 38_000);
  try {
    await testConnection({ ...session.connection.value }, key, current.signal);
    if (current.signal.aborted || signature !== session.configSignature())
      return;
    session.testedSignature.value = signature;
    session.connectionStatus.value = session.connection.value.toolsEnabled
      ? "连接成功 · 游戏工具可用"
      : "连接成功 · 仅聊天";
    queueMicrotask(scheduleOpponent);
  } catch (error) {
    if (signature === session.configSignature())
      session.connectionStatus.value = current.signal.aborted
        ? "连接测试已停止或超时"
        : error instanceof Error
          ? error.message
          : "连接测试失败";
  } finally {
    clearTimeout(timer);
    if (testController === current) {
      session.testing.value = false;
      testController = null;
    }
  }
}

// 全局入口在App层注册；具体游戏只登记适配器并在卸载时注销。
export function registerGame(
  adapter: NonNullable<typeof session.gameAdapter.value>,
): () => void {
  stopReply();
  session.gameAdapter.value = adapter;
  bumpGameVersion(false);
  session.addEntry("notice", "已连接当前棋局，可请求提示或代走一步。");
  return () => {
    if (session.gameAdapter.value === adapter) {
      stopReply();
      adapter.clearHint();
      session.gameAdapter.value = null;
      bumpGameVersion(false);
    }
  };
}

// 只有明确的新版本AI回合才创建任务，不会因聊天重复调度同一步。
export function scheduleOpponent(): void {
  const adapter = session.gameAdapter.value;
  const state = adapter?.snapshot();
  if (
    !adapter ||
    !state ||
    state.mode !== "ai" ||
    state.turn !== state.opponentSide ||
    state.result ||
    state.canAct === false ||
    session.busy.value ||
    opponentVersion === state.version
  )
    return;
  if (!session.ready.value || !session.connection.value.toolsEnabled) return;
  opponentVersion = state.version;
  void run(
    "轮到你了，请根据最新棋盘选择自己的走法，并自然地和我聊一句。",
    "opponent",
  );
}

// 快捷入口和明确文字共用执行路径；当前对手回合不允许代用户抢走。
export async function sendMessage(
  text: string,
  requested?: "hint" | "assist",
): Promise<void> {
  text = text.trim();
  if (!text || text.length > 2000) return;
  if (!session.ready.value) {
    session.panelOpen.value = true;
    session.settingsOpen.value = true;
    return;
  }
  const purpose = requested ?? detectPurpose(text);
  if (session.busy.value) {
    if (purpose !== "chat") {
      session.addEntry(
        "notice",
        "请等待当前回复结束后再请求提示或代走，避免针对过期局面操作。",
      );
      return;
    }
    if (queuedChats.length >= 3) {
      session.addEntry("notice", "已有三条消息排队，请稍等回复。");
      return;
    }
    queuedChats.push(text);
    session.addEntry("user", text);
    session.addEntry("notice", "消息已排队，会在当前回复后处理。");
    return;
  }
  await run(text, purpose);
}

// 每次调用只保留完整的自然语言历史；工具调用与结果只在本轮成对保留。
async function run(
  text: string,
  purpose: RunPurpose,
  alreadyDisplayed = false,
): Promise<void> {
  const adapter = session.gameAdapter.value;
  const initial = adapter?.snapshot();
  if (
    ["assist", "hint"].includes(purpose) &&
    (!adapter || !initial || initial.result || initial.canAct === false)
  ) {
    session.addEntry(
      "notice",
      initial?.result
        ? "本局已结束，请重新开始后再求助。"
        : initial?.canAct === false
          ? "当前阶段需要你手动确认，可以继续聊天。"
          : "当前游戏暂未接入操作能力，可以继续聊天。",
    );
    return;
  }
  if (
    ["assist", "hint"].includes(purpose) &&
    initial?.mode !== "local" &&
    initial?.turn !== initial?.userSide
  ) {
    session.addEntry(
      "notice",
      "现在是对手回合，请等对手完成后再请求提示或代玩。",
    );
    return;
  }
  if (
    ["assist", "hint", "opponent"].includes(purpose) &&
    !session.connection.value.toolsEnabled
  ) {
    session.addEntry(
      "notice",
      "当前模型处于纯聊天模式，请在设置中开启游戏工具并测试连接。",
    );
    return;
  }
  const id = ++runSequence;
  const current = new AbortController();
  controller = current;
  session.busy.value = true;
  const key = session.currentKey.value.trim();
  const config = { ...session.connection.value };
  const version = session.contextVersion.value;
  const ctx: ToolContext | null =
    adapter && initial
      ? {
          adapter,
          version,
          side: purpose === "opponent" ? initial.opponentSide! : initial.turn,
          purpose,
          consumed: false,
        }
      : null;
  const allowed = config.toolsEnabled ? availableTools(purpose, !!adapter) : [];
  const target: ToolName | undefined =
    purpose === "assist"
      ? "play_user_move"
      : purpose === "hint"
        ? "show_hint"
        : purpose === "opponent"
          ? "play_opponent_move"
          : undefined;
  const conversation: WireMessage[] = [
    ...session.history.slice(-12),
    { role: "user", content: text },
  ];
  if (!alreadyDisplayed && purpose !== "opponent" && purpose !== "event")
    session.addEntry("user", text);
  const toolResults: unknown[] = [];
  let committed = false;
  const timer = setTimeout(() => current.abort(), 75_000);
  try {
    for (let round = 0; round < 3; round++) {
      if (id !== runSequence || current.signal.aborted) return;
      const tools = round < 2 && !ctx?.consumed ? allowed : [];
      const reply = await requestChat(
        {
          config,
          messages: conversation,
          context: {
            game: adapter?.snapshot() ?? null,
            legalActions: adapter?.legalActions() ?? [],
            activeGameName: session.activeGameName.value || "首页",
            purpose,
            instruction:
              target && !ctx?.consumed
                ? `本次应调用 ${target}，当前没有操作成功。`
                : "如有工具结果，请准确说明；其余按正常聊天回应。",
          },
          tools,
          ...(target && tools.includes(target) ? { forcedTool: target } : {}),
        },
        key,
        current.signal,
      );
      if (id !== runSequence || current.signal.aborted) return;
      if (!committed && session.contextVersion.value !== version)
        throw new Error("棋盘已变化，本次旧回复已停止，请重新发送。");
      const message = reply.message;
      conversation.push(message);
      const calls = message.tool_calls ?? [];
      if (!calls.length) {
        if (target && !ctx?.consumed)
          throw new Error("模型没有完成请求的工具调用，请重试或更换模型。");
        const response =
          userReplyText(message.content, toolResults) ||
          (committed
            ? purpose === "hint"
              ? "提示已标出，你可以自己决定下一步。"
              : "这一步已完成。"
            : "这次没有生成可显示的回复，请重试。");
        session.addEntry("assistant", response);
        session.history.push(
          { role: "user", content: text },
          {
            role: "assistant",
            content: response,
          },
        );
        session.history.splice(0, Math.max(0, session.history.length - 12));
        return;
      }
      for (const call of calls) {
        let result;
        try {
          if (
            !ctx ||
            !tools.includes(call.function.name) ||
            session.gameAdapter.value !== adapter
          )
            result = {
              ok: false,
              error: { code: "NOT_AUTHORIZED", message: "当前未开放该工具。" },
            };
          else
            result = executeGameTool(
              call.function.name,
              JSON.parse(call.function.arguments),
              ctx,
            );
        } catch {
          result = {
            ok: false,
            error: {
              code: "INVALID_ARGUMENTS",
              message: "工具参数不是有效JSON。",
            },
          };
        }
        conversation.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify(result),
        });
        toolResults.push(result);
        if (
          result.ok &&
          ["play_user_move", "play_opponent_move", "show_hint"].includes(
            call.function.name,
          )
        ) {
          committed = true;
          const description =
            (result.data as { description?: string } | undefined)
              ?.description ?? "当前动作";
          session.addEntry(
            "notice",
            call.function.name === "show_hint"
              ? `建议：${description}，尚未执行。`
              : `${call.function.name === "play_user_move" ? "已代你执行" : "AI已执行"}：${description}。`,
          );
          // 落子引起的版本变化属于本轮自己的提交，不再允许追加操作。
        }
      }
    }
    throw new Error("工具处理已达到上限，请重新发送。");
  } catch (error) {
    if (id !== runSequence) return;
    if (
      purpose === "opponent" &&
      !committed &&
      adapter === session.gameAdapter.value &&
      session.contextVersion.value === version
    ) {
      const result = adapter!.fallback(version);
      if (result.ok)
        session.addEntry("notice", "模型落子未完成，本步已使用本地策略兜底。");
      else session.addEntry("notice", "AI本步未完成，请重试AI回合或重新开局。");
    }
    session.addEntry(
      "notice",
      `${committed ? "游戏操作已完成；" : ""}${current.signal.aborted ? "本次请求已停止或超时。" : error instanceof Error ? error.message : "AI请求失败，请重试。"}`,
    );
  } finally {
    clearTimeout(timer);
    if (id === runSequence) {
      session.busy.value = false;
      controller = null;
      queueMicrotask(() => {
        scheduleOpponent();
        // 对手的必要回合优先，其余普通聊天按发送顺序继续。
        if (!session.busy.value && queuedChats.length)
          void run(queuedChats.shift()!, "chat", true);
      });
    }
  }
}

// 用户主动停止后，AI回合可以通过明确按钮重新发起。
export function retryOpponent(): void {
  opponentVersion = -1;
  scheduleOpponent();
}

// 终局只追加一次事件交流；没有连接模型时不影响结算。
export function announceResult(result: string): void {
  session.addEntry("notice", `本局结束：${result}`);
  if (session.ready.value && !session.busy.value)
    void run(
      `本局结束，结果：${result}。请简短回应，不要调用落子工具。`,
      "event",
    );
}
