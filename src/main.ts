import { createApp } from "vue";
import { ElButton, ElEmpty, ElIcon, ElInput, ElTag } from "element-plus";
import "element-plus/dist/index.css";
import "element-plus/theme-chalk/dark/css-vars.css";
import "./style.css";
import App from "./App.vue";
const app = createApp(App);
// 仅注册实际使用的组件，减少首屏脚本体积。
for (const component of [ElButton, ElEmpty, ElIcon, ElInput, ElTag])
  app.component(component.name!, component);
app.mount("#app");
