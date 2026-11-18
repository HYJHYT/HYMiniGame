<script setup lang="ts">
import { busy, connection, ready } from "../session";
import { retryOpponent } from "../useCompanion";
defineProps<{ mode: string; aiTurn: boolean; side: string; hint: string }>();
</script>
<template>
  <p v-if="mode === 'ai'" class="game-note">
    你先手，AI 执{{ side }}。{{
      ready && connection.toolsEnabled
        ? `当前模型：${connection.model}`
        : "请在AI玩伴设置中启用游戏工具并测试连接。"
    }}
    <el-button v-if="aiTurn" text :disabled="busy" @click="retryOpponent"
      >重试 AI 回合</el-button
    >
  </p>
  <p v-if="hint" class="game-note" role="status">
    提示：{{ hint }}（仅建议，未执行）
  </p>
</template>
