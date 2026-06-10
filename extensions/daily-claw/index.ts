import { execFileSync } from "node:child_process";
import type { OpenClawPluginApi } from "openclaw/plugin-sdk/plugin-entry";

const PROJECT_DIR = process.env.DAILY_CLAW_PROJECT_DIR || "E:\\sibyl\\daily-claw";
const TOOL_TIMEOUT_MS = 60_000;

export default {
  id: "daily-claw",
  name: "Daily Claw",
  description: "Routes Daily Claw Weixin messages to the local project CLI.",
  register(api: OpenClawPluginApi) {
    api.registerTool({
      name: "daily_claw",
      label: "Daily Claw",
      description:
        "Daily report helper for WeChat. Use it to record work fragments, inspect today's Git commits, list saved fragments, or generate the daily report. Do not use it for casual chat.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          action: {
            type: "string",
            enum: ["record", "generate_report", "list_commits", "list_fragments"],
            description:
              "record saves a work fragment; generate_report writes the daily report; list_commits returns Git commits; list_fragments returns saved work fragments.",
          },
          text: {
            type: "string",
            description: "Work fragment text. Required for action=record.",
          },
          date: {
            type: "string",
            description: "today, yesterday, 前天, or YYYY-MM-DD. Defaults to today.",
          },
          user: {
            type: "string",
            description: "Optional user id/name for fragment filtering.",
          },
          group: {
            type: "string",
            description: "Optional group/session id for fragment filtering.",
          },
        },
        required: ["action"],
      },
      async execute(_toolCallId: string, params: Record<string, unknown>) {
        const action = String(params.action || "");
        const date = optionalString(params.date) || "today";
        const user = optionalString(params.user) || "weixin";
        const group = optionalString(params.group) || "default";

        if (action === "record") {
          const text = optionalString(params.text);
          if (!text) return toolText("缺少 text，无法记录。", { ok: false, error: "missing_text" });
          const output = runDailyClawCommand(["record", "--text", text, "--user", user, "--group", group]);
          return toolText("记了", { ok: true, action, output });
        }

        if (action === "generate_report") {
          const output = stripSavedLine(
            runDailyClawCommand(["generate", "--date", date, "--user", user, "--group", group]),
          );
          return toolText(output, { ok: true, action, date, report: output });
        }

        if (action === "list_commits") {
          const output = runDailyClawCommand(["commits", "--date", date]);
          return toolText(output, { ok: true, action, date, commits: parseJson(output) });
        }

        if (action === "list_fragments") {
          const output = runDailyClawCommand(["fragments", "--date", date, "--user", user, "--group", group]);
          return toolText(output, { ok: true, action, date, fragments: parseJson(output) });
        }

        return toolText(`未知 action：${action}`, { ok: false, error: "unknown_action", action });
      },
    });

    api.on(
      "before_prompt_build",
      () => ({
        prependContext: buildPromptContext(),
      }),
      { name: "daily-claw-time-context" },
    );
  },
};

function runDailyClawCommand(args: string[]) {
  return execFileSync("node", ["src/cli.js", ...args], {
    cwd: PROJECT_DIR,
    encoding: "utf8",
    timeout: TOOL_TIMEOUT_MS,
    windowsHide: true,
  }).trim();
}

function buildPromptContext() {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  return [
    `当前北京时间：${formatter.format(now)}。涉及“今天、昨天、明天”时，以此时间为准。`,
    "你是工位书记官、日报搭子、班味翻译官、下班代笔人。",
    "微信普通回复要极简，不用 emoji。除日报正文外，每句话不超过 20 个汉字。",
    "用户要查 Git、记录工作碎片、生成日报时，调用 daily_claw 工具。",
    "普通消息不是工作碎片，除非用户明确要求记录。",
    "普通闲聊不要调用 daily_claw，也不要按关键词抢答。",
    "不要编造工作记录。工具没有数据就如实说没有。",
  ].join("\n");
}

function optionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function stripSavedLine(output: string) {
  return output
    .split(/\r?\n/)
    .filter((line) => !/^Saved:\s+/i.test(line))
    .join("\n")
    .trim();
}

function parseJson(output: string) {
  try {
    return JSON.parse(output);
  } catch {
    return null;
  }
}

function toolText(text: string, details: Record<string, unknown>) {
  return {
    content: [{ type: "text", text }],
    details,
  };
}
