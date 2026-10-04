<script setup lang="ts">
import XiangqiBoard from "../Board.vue";
import SolutionReplay from "./SolutionReplay.vue";
import { useEndgame } from "./useEndgame";
const {
  levels,
  completed,
  index,
  level,
  board,
  side,
  selected,
  last,
  hint,
  hintText,
  result,
  message,
  thinking,
  moves,
  notice,
  redMoves,
  replay,
  select,
  load,
  showHint,
  toggleReplay,
} = useEndgame();
</script>
<template>
  <div class="endgame-levels" aria-label="残局关卡">
    <el-button
      v-for="(item, i) in levels"
      :key="item.id"
      :type="index === i ? 'primary' : 'default'"
      :disabled="i > completed"
      :aria-label="`第 ${item.id} 关 ${item.title}${i > completed ? '，未解锁' : i < completed ? '，已通关' : ''}`"
      @click="load(i)"
      >{{ item.id }}<span v-if="i < completed"> ✓</span></el-button
    >
  </div>
  <div class="endgame-heading">
    <strong>第 {{ level.id }} 关 · {{ level.title }}</strong
    ><span>已通关 {{ completed }} / 10</span>
  </div>
  <p class="game-note">
    {{ level.tip }}<br />参考线 {{ level.redMoves }} 步红棋 · 已走
    {{ redMoves }} 步 · 无步数限制
  </p>
  <template v-if="!replay">
    <div class="game-status">
      <strong aria-live="polite">{{
        result === "won"
          ? completed === 10 && index === 9
            ? "十关全部通关！"
            : "本关通关！"
          : result === "lost"
            ? "本关失败，再试一次"
            : thinking
              ? side === "black"
                ? "电脑防守中…"
                : "正在分析提示…"
              : message || "红方先行，取胜通关"
      }}</strong
      ><el-button @click="load()">重试本关</el-button>
    </div>
    <XiangqiBoard
      :board="board"
      :selected="selected"
      :moves="moves"
      :last="last"
      :hint="hint"
      :disabled="thinking || result !== 'playing'"
      @select="select"
    />
    <p v-if="hintText" class="game-note" role="status">{{ hintText }}</p>
    <p v-if="notice" class="game-note" role="status">{{ notice }}</p>
  </template>
  <SolutionReplay v-else :key="level.id" :level="level" />
  <div class="game-actions">
    <el-button
      v-if="!replay"
      :disabled="thinking || result !== 'playing'"
      @click="showHint"
      >提示下一步</el-button
    ><el-button v-if="index < completed" @click="toggleReplay">{{
      replay ? "返回棋局" : "查看解法"
    }}</el-button
    ><el-button
      v-if="index < 9 && index < completed"
      type="primary"
      @click="load(index + 1)"
      >下一关</el-button
    >
  </div>
  <p class="game-note">
    玩家执红 · 按实际将死或困毙判胜，其他合法解法也可通关。<br />同局面同方行棋重复三次结束练习，不作长将长捉竞赛裁定。
  </p>
  <details class="endgame-source">
    <summary>棋谱来源与说明</summary>
    <p>{{ level.adaptation }}</p>
    <a :href="level.source" target="_blank" rel="noopener noreferrer"
      >查看来源</a
    >
    <p>
      提示覆盖已验证的应变局面；其他着法由休闲人机继续应对。参考线不是唯一答案。
    </p>
  </details>
</template>
<style scoped>
.endgame-levels {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 7px;
  margin-bottom: 20px;
}
.endgame-levels .el-button {
  margin: 0;
  padding: 8px 4px;
  min-width: 0;
}
.endgame-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.endgame-heading strong {
  color: #3d624a;
}
.endgame-heading span {
  font-size: 12px;
  color: #7e8a70;
}
.endgame-source {
  font-size: 12px;
  color: #7b846e;
  margin-top: 18px;
  line-height: 1.8;
}
.endgame-source summary {
  cursor: pointer;
}
.endgame-source a {
  color: #527554;
}
.game-actions {
  flex-wrap: wrap;
}
</style>
