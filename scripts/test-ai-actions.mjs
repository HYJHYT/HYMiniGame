import assert from "node:assert/strict";
import { test } from "node:test";
import { createActionAdapter } from "../src/ai/actionAdapter.ts";
import { executeGameTool } from "../src/ai/gameAdapter.ts";

// 用可观察的棋步夹具测试授权边界；真实棋类及特殊规则另做浏览器冒烟。
function fixture() {
  const state = {
    game: "test",
    version: 1,
    mode: "local",
    turn: 1,
    userSide: 1,
    opponentSide: 2,
    result: null,
    rules: "测试规则",
    canAct: true,
  };
  const applied = [];
  let suggestion = null;
  const adapter = createActionAdapter({
    snapshot: () => ({ ...state }),
    actions: () => [
      {
        id: "e7e8n",
        label: "e7 → e8 升变为马",
        value: "knight",
        targets: ["e7", "e8"],
      },
      { id: "pass", label: "停一手", value: "pass", targets: [] },
    ],
    apply: (value) => {
      applied.push(value);
      state.version++;
      state.turn = 3 - state.turn;
    },
    mark: (action) => {
      suggestion = action;
    },
  });
  const context = (purpose) => ({
    adapter,
    version: state.version,
    side: state.turn,
    purpose,
    consumed: false,
  });
  return { state, adapter, applied, context, suggestion: () => suggestion };
}

test("聊天只有读取权限，合法动作只暴露编号与说明", () => {
  const f = fixture(),
    ctx = f.context("chat");
  const read = executeGameTool("get_legal_actions", {}, ctx);
  assert.equal(read.ok, true);
  assert.deepEqual(read.data.actions[0], {
    id: "e7e8n",
    label: "e7 → e8 升变为马",
  });
  assert.equal(executeGameTool("get_game_state", { extra: 1 }, ctx).ok, false);
  assert.equal(
    executeGameTool("play_user_move", { actionId: "e7e8n" }, ctx).error.code,
    "NOT_AUTHORIZED",
  );
  assert.deepEqual(f.applied, []);
});

test("提示不走棋，一次请求仅展示一个建议", () => {
  const f = fixture(),
    ctx = f.context("hint");
  assert.equal(
    executeGameTool(
      "show_hint",
      { actionId: "e7e8n", explanation: "考虑升变为马。" },
      ctx,
    ).ok,
    true,
  );
  assert.deepEqual(f.suggestion().targets, ["e7", "e8"]);
  assert.deepEqual(f.applied, []);
  assert.equal(f.state.version, 1);
  assert.equal(
    executeGameTool(
      "show_hint",
      { actionId: "pass", explanation: "再提示一次" },
      ctx,
    ).error.code,
    "ALREADY_APPLIED",
  );
  f.adapter.clearHint();
  assert.equal(f.suggestion(), null);
});

test("非法动作、旧行列参数及越权字段不会操作棋盘", () => {
  const f = fixture();
  for (const args of [
    null,
    [],
    {},
    { row: 1, col: 1 },
    { actionId: 1 },
    { actionId: "unknown" },
    { actionId: "pass", side: 2 },
  ])
    assert.equal(
      executeGameTool("play_user_move", args, f.context("assist")).ok,
      false,
    );
  for (const explanation of ["", " ", 123, "长".repeat(601)])
    assert.equal(
      executeGameTool(
        "show_hint",
        { actionId: "pass", explanation },
        f.context("hint"),
      ).ok,
      false,
    );
  assert.deepEqual(f.applied, []);
});

test("代走只提交所选动作一次，重开前的请求不能操作新局", () => {
  const f = fixture(),
    ctx = f.context("assist");
  assert.equal(
    executeGameTool("play_user_move", { actionId: "e7e8n" }, ctx).ok,
    true,
  );
  assert.deepEqual(f.applied, ["knight"]);
  assert.equal(
    executeGameTool("play_user_move", { actionId: "pass" }, ctx).ok,
    false,
  );
  const old = f.context("assist");
  f.state.version++;
  f.state.turn = 1;
  assert.equal(
    executeGameTool("play_user_move", { actionId: "pass" }, old).error.code,
    "STALE_STATE",
  );
  assert.deepEqual(f.applied, ["knight"]);
});

test("对战角色、人工确认阶段及终局都限制实际操作", () => {
  const f = fixture();
  assert.equal(
    executeGameTool(
      "play_opponent_move",
      { actionId: "pass" },
      f.context("opponent"),
    ).ok,
    false,
  );
  f.state.mode = "ai";
  assert.equal(
    executeGameTool(
      "play_opponent_move",
      { actionId: "pass" },
      f.context("opponent"),
    ).ok,
    false,
  );
  f.state.turn = 2;
  assert.equal(
    executeGameTool("play_user_move", { actionId: "pass" }, f.context("assist"))
      .ok,
    false,
  );
  assert.equal(
    executeGameTool(
      "show_hint",
      { actionId: "pass", explanation: "提示" },
      f.context("hint"),
    ).ok,
    false,
  );
  f.state.canAct = false;
  assert.deepEqual(f.adapter.legalActions(), []);
  assert.equal(
    executeGameTool(
      "play_opponent_move",
      { actionId: "pass" },
      f.context("opponent"),
    ).error.code,
    "PHASE_NOT_PLAYABLE",
  );
  assert.equal(f.adapter.fallback(f.state.version).ok, false);
  f.state.canAct = true;
  assert.equal(
    executeGameTool(
      "play_opponent_move",
      { actionId: "pass" },
      f.context("opponent"),
    ).ok,
    true,
  );
  f.state.result = "结束";
  assert.deepEqual(f.adapter.legalActions(), []);
  assert.equal(
    executeGameTool("play_user_move", { actionId: "pass" }, f.context("assist"))
      .error.code,
    "GAME_OVER",
  );
  assert.deepEqual(f.applied, ["pass"]);
});

test("本地兜底也经过当前版本、回合和合法动作校验", () => {
  const f = fixture();
  assert.equal(f.adapter.fallback(f.state.version).ok, false);
  f.state.mode = "ai";
  f.state.turn = 2;
  assert.equal(
    f.adapter.fallback(f.state.version - 1).error.code,
    "STALE_STATE",
  );
  assert.equal(f.adapter.fallback(f.state.version).ok, true);
  assert.deepEqual(f.applied, ["knight"]);
  assert.equal(f.adapter.fallback(f.state.version).ok, false);
});

test("规则回调没有应用动作时，不能向玩家报告成功", () => {
  const f = fixture();
  const adapter = createActionAdapter({
    snapshot: f.adapter.snapshot,
    actions: () => [
      { id: "pass", label: "停一手", value: "pass", targets: [] },
    ],
    apply: () => {},
    mark: () => {},
  });
  assert.equal(adapter.commit("pass", 1, 1).error.code, "ACTION_NOT_APPLIED");
});
