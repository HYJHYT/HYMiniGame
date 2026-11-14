<script setup lang="ts">
import { computed, ref, watch } from "vue";
import CompanionPanel from "./ai/components/CompanionPanel.vue";
import { installCompanion, bumpGameVersion } from "./ai/useCompanion";
import { activeGameName } from "./ai/session";
import {
  Search,
  ArrowLeft,
  ArrowRight,
  Close,
  Collection,
  Moon,
  Sunny,
} from "@element-plus/icons-vue";
import { games, type Game } from "./games/registry";
import GameArt from "./shared/GameArt.vue";
import { useAppearance } from "./shared/useAppearance";
const { appearance, toggleAppearance } = useAppearance();
installCompanion();
const category = ref("全部游戏"),
  search = ref(""),
  active = ref<Game | null>(null),
  categories = ["全部游戏", "街机", "棋盘", "益智"];
// 全局助手不随游戏卸载；切换入口立即作废旧游戏请求。
watch(
  active,
  (game) => {
    activeGameName.value = game?.name ?? "";
    bumpGameVersion();
  },
  { flush: "sync" },
);
// 按分类与名称实时筛选游戏。
const filtered = computed(() =>
  games.filter(
    (g) =>
      (category.value === "全部游戏" || g.category === category.value) &&
      (g.name + g.en).toLowerCase().includes(search.value.trim().toLowerCase()),
  ),
);
// 进入选中的独立游戏模块。
function open(game: Game) {
  active.value = game;
  window.scrollTo({ top: 0, behavior: "smooth" });
}
// 返回大厅，卸载游戏以释放计时器和输入监听。
function home() {
  active.value = null;
}
// 从已注册游戏中随机挑选一个。
function random() {
  open(games[Math.floor(Math.random() * games.length)]!);
}
// 清除搜索与分类筛选。
function clearFilter() {
  search.value = "";
  category.value = "全部游戏";
}
</script>
<template>
  <div class="site-shell">
    <header class="site-header">
      <button class="brand" aria-label="返回游戏大厅" @click="home">
        <span class="brand-mark">✳</span
        ><span>玩一会<span class="brand-dot">.</span></span>
      </button>
      <div class="header-right">
        <span class="header-note">给生活，按一下暂停键</span
        ><el-button
          class="appearance-toggle"
          round
          circle
          :icon="appearance === 'light' ? Moon : Sunny"
          :aria-label="
            appearance === 'light' ? '切换到深色模式' : '切换到浅色模式'
          "
          :title="appearance === 'light' ? '切换到深色模式' : '切换到浅色模式'"
          @click="toggleAppearance"
        />
        <el-tag round effect="plain" type="success"
          ><span class="online-dot"></span> 随时开玩</el-tag
        >
      </div>
    </header>
    <main v-if="!active">
      <section class="hero">
        <div class="hero-copy">
          <div class="eyebrow"><span></span> YOUR LITTLE PLAYGROUND</div>
          <h1>
            不赶时间，<br />来<span class="highlight">玩一会。</span
            ><span class="sparkle">✧</span>
          </h1>
          <p>
            把忙碌放在一边。选一个小游戏，<br
              class="mobile-break"
            />让快乐占用接下来的几分钟。
          </p>
          <el-button
            class="surprise-button"
            type="primary"
            round
            @click="random"
            ><el-icon><Sunny /></el-icon> 随机来一局
            <el-icon><ArrowRight /></el-icon
          ></el-button>
          <div class="hero-meta">
            <span>✧ 无需下载</span><span>✧ 即点即玩</span
            ><span>✧ 简单快乐</span>
          </div>
        </div>
        <div class="hero-visual" aria-hidden="true">
          <div class="orbit orbit-one"></div>
          <div class="orbit orbit-two"></div>
          <span class="visual-star one">✦</span
          ><span class="visual-star two">✧</span>
          <div class="hero-tile tile-tic"><GameArt type="tic" /></div>
          <div class="hero-tile tile-go"><GameArt type="gomoku" /></div>
          <div class="hero-tile tile-memory">🍋</div>
          <div class="floating-label">just one more round ↗</div>
          <span class="visual-dot"></span>
        </div>
      </section>
      <section class="library">
        <div class="section-heading">
          <div>
            <div class="eyebrow small">PICK YOUR NEXT BREAK</div>
            <h2>
              今天，玩点什么
              <span>{{ games.length.toString().padStart(2, "0") }}</span>
            </h2>
          </div>
          <el-input
            v-model="search"
            :prefix-icon="Search"
            placeholder="找一个小游戏…"
            clearable
            aria-label="搜索小游戏"
            class="search-input"
          />
        </div>
        <div class="filter-row">
          <div class="tabs">
            <el-button
              v-for="item in categories"
              :key="item"
              round
              :class="{ selected: category === item }"
              @click="category = item"
              >{{ item }}
              <span v-if="item === '全部游戏'" class="tab-count">{{
                games.length
              }}</span></el-button
            >
          </div>
          <span class="library-note">小小的游戏，大大的好心情</span>
        </div>
        <div v-if="filtered.length" class="game-grid">
          <button
            v-for="(game, index) in filtered"
            :key="game.id"
            class="game-card"
            @click="open(game)"
          >
            <div class="card-cover" :class="game.color">
              <span class="card-number"
                >{{ (games.indexOf(game) + 1).toString().padStart(2, "0") }} /
                {{ game.en }}</span
              ><span class="player-pill">{{ game.players }}</span
              ><GameArt :type="game.art" /><span class="cover-decoration"
                >✧</span
              >
            </div>
            <div class="card-info">
              <div class="card-title">
                <h3>{{ game.name }}</h3>
                <span class="enter-icon">↗</span>
              </div>
              <p>{{ game.description }}</p>
              <div class="card-bottom">
                <span>{{ game.category }}</span><span
                  >开始游戏 <span class="mini-arrow">→</span></span
                >
              </div>
            </div>
          </button>
          <div class="coming-card">
            <span class="coming-icon">＋</span>
            <h3>快乐，持续上新</h3>
            <p>下一款心头好<br />正在路上。</p>
            <span class="coming-caption">MORE FUN, COMING SOON</span>
          </div>
        </div>
        <el-empty v-else description="还没有找到这个游戏"
          ><el-button @click="clearFilter">查看全部游戏</el-button></el-empty
        >
      </section>
      <div class="bottom-banner">
        <span>☕</span>
        <p>休息不是浪费时间，<strong>快乐也是正经事。</strong></p>
        <span class="banner-flower">✳</span>
      </div>
    </main>
    <main v-else class="play-page">
      <el-button :icon="ArrowLeft" text @click="home">返回游戏大厅</el-button>
      <div class="play-heading">
        <div>
          <div class="eyebrow">{{ active.en }} / {{ active.players }}</div>
          <h1>{{ active.name }}</h1>
        </div>
        <el-tag round>{{ active.category }}</el-tag>
      </div>
      <div class="play-layout">
        <section class="play-surface">
          <component
            :is="active.component"
            :key="active.id"
            v-bind="active.props"
          />
        </section>
        <aside class="rules">
          <span class="rules-icon">✧</span>
          <h3>怎么玩？</h3>
          <p>{{ active.rule }}</p>
          <div class="rules-divider"></div>
          <p class="small-note">
            {{
              active.players === "单人 / 双人"
                ? "可以与电脑对战，也可以叫上朋友在同一台设备上轮流操作。"
                : active.players === "双人"
                  ? "叫上身边的朋友，在同一台设备上轮流操作。"
                  : "不着急，按照自己的节奏来。纪录仅保存在当前浏览器。"
            }}
          </p>
          <el-button :icon="Collection" @click="home">换个游戏</el-button>
        </aside>
      </div>
    </main>
    <CompanionPanel />
    <footer>
      <span class="footer-brand">✳ 玩一会.</span
      ><span>一点小快乐，随时在这里。</span
      ><span class="footer-right">MADE FOR YOUR BREAK <span>↗</span></span>
    </footer>
  </div>
</template>
