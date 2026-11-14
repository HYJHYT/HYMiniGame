import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
// 开发和本地预览共用代理；生产环境需配置同域 /api 反向代理。
const proxy = {
  "/api/ai": { target: "http://127.0.0.1:8787", changeOrigin: true },
};
export default defineConfig({
  plugins: [vue()],
  server: { proxy },
  preview: { proxy },
});
