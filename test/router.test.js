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
  capturePlainMessages: false,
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

assert.equal(reply("你好呀"), "");
assert.equal(reply("你是谁"), "");
assert.equal(reply("你能做什么"), "");
assert.equal(reply("你是哪个大模型"), "");
assert.equal(reply("记一下 修了登录页 bug"), "记了");
assert.equal(reply("修了登录页 bug"), "");
assert.equal(
  handleMessage(config, {
    text: "查git记录看我今天截至到现在做了什么工作？",
    user: "u1",
    group: "g1",
    source: "test",
    date: "2026-06-09"
  }).reply,
  ""
);

const report = reply("日报");
assert.match(report, /^日期：\d{1,2}月\d{1,2}日/);
assert.match(report, /修了登录页 bug/);
assert.match(reply("收工"), /^日期：\d{1,2}月\d{1,2}日/);
assert.equal(reply("能通过git记录帮我写一下今天的日报吗？"), "");
assert.match(replyAs("日报", "u2", "g2"), /修了登录页 bug/);

const shortReplies = [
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
