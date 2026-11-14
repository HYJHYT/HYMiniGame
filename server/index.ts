import { createAiServer } from "./app.ts";

// 默认仅监听本机，部署时由运维显式配置监听地址和允许来源。
const host = process.env.AI_HOST ?? "127.0.0.1";
const port = Number(process.env.AI_PORT ?? 8787);
createAiServer().listen(port, host, () =>
  console.log(`AI 玩伴服务：http://${host}:${port}`),
);
