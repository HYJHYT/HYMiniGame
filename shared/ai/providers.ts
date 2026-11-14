import type { ConnectionOptions, ProviderId } from "./contracts.ts";

// 预设只用于快捷填写；模型可用性仍以用户账号和实际连接测试为准。
export const PROVIDERS: { id: ProviderId; name: string; models: string[] }[] = [
  {
    id: "deepseek",
    name: "DeepSeek",
    models: ["deepseek-flash", "deepseek-v4-pro"],
  },
  {
    id: "openai",
    name: "OpenAI（GPT）",
    models: ["gpt-5-mini", "gpt-4.1-mini"],
  },
  {
    id: "qwen",
    name: "通义千问",
    models: ["qwen-plus", "qwen-flash", "qwen-max"],
  },
];

// 只记录普通偏好；密钥由前端内存单独管理。
export function defaultConnection(
  provider: ProviderId = "deepseek",
): ConnectionOptions {
  return {
    provider,
    model: PROVIDERS.find((p) => p.id === provider)!.models[0]!,
    region: "beijing",
    workspace: "",
    toolsEnabled: true,
  };
}

// 服务地址只允许官方域名；工作空间输入不允许协议、路径或端口。
export function providerBaseURL(config: ConnectionOptions): string {
  if (config.provider === "openai") return "https://api.openai.com/v1";
  if (config.provider === "deepseek") return "https://api.deepseek.com";
  const region = config.region === "beijing" ? "cn-beijing" : "ap-southeast-1";
  if (config.workspace) {
    const pattern = new RegExp(
      `^[a-z0-9][a-z0-9-]{0,100}\\.${region}\\.maas\\.aliyuncs\\.com$`,
    );
    if (!pattern.test(config.workspace))
      throw new Error(
        "工作空间域名须为所选地域的官方 maas.aliyuncs.com 域名，不含协议和路径。",
      );
    return `https://${config.workspace}/compatible-mode/v1`;
  }
  return config.region === "beijing"
    ? "https://dashscope.aliyuncs.com/compatible-mode/v1"
    : "https://dashscope-intl.aliyuncs.com/compatible-mode/v1";
}
