import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { handleMessage } from "../src/router.js";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "daily-claw-test-"));

const config = {
  botName: "ClawBot",
  timezone: "Asia/Shanghai",
  timezoneOffsetMinutes: 480,
  dataDir: path.join(tmp, "data"),
  outputDir: path.join(tmp, "reports"),
  capturePlainMessages: true,
  report: {
    title: "日报",
    includeCommits: false,
    includeFragments: true,
    maxItemsPerSection: 12
  },
  git: {
    includeMergeCommits: false,
    repos: []
  }
};

assert.equal(reply("你好呀"), "你好。");
assert.equal(reply("你是谁"), "我是工位书记官。\n帮你记日报。");
assert.equal(reply("你能做什么"), "班味翻译官。\n日报搭子。\n下班代笔人。\n工位书记官。");
assert.equal(reply("你是哪个大模型"), "现在用 gpt-5.5。");
assert.equal(reply("记一下 修了登录页 bug"), "记了");
assert.equal(reply("修了登录页 bug"), "记了");

const report = reply("日报");
assert.match(report, /^日期：\d{1,2}月\d{1,2}日/);
assert.match(report, /修了登录页 bug/);
assert.match(reply("收工"), /^日期：\d{1,2}月\d{1,2}日/);
assert.match(reply("能通过git记录帮我写一下今天的日报吗？"), /^日期：\d{1,2}月\d{1,2}日/);
assert.match(replyAs("日报", "u2", "g2"), /修了登录页 bug/);

const shortReplies = [
  reply("你好呀"),
  reply("你是谁"),
  reply("你能做什么"),
  reply("你是哪个大模型"),
  reply("记一下 又改了按钮")
];

for (const response of shortReplies) {
  for (const line of response.split("\n")) {
    assert.ok(line.length <= 20, `line too long: ${line}`);
  }
}

console.log("ok");

function reply(text) {
  return replyAs(text, "u1", "g1");
}

function replyAs(text, user, group) {
  return handleMessage(config, {
    text,
    user,
    group,
    source: "test",
    date: "2026-06-09"
  }).reply;
}
