import { resolveDateToken } from "./dates.js";
import { generateDailyReport } from "./report.js";
import { recordFragment } from "./store.js";

export function handleMessage(config, input) {
  const text = normalizeIncomingText(input.text, config.botName);
  const command = parseCommand(text);

  if (command.type === "help") {
    return {
      type: "help",
      reply: [
        "可用：",
        "记一下 xxx",
        "日报",
        "打卡"
      ].join("\n")
    };
  }

  if (command.type === "identity") {
    return {
      type: "identity",
      reply: "我是工位书记官。\n帮你记日报。"
    };
  }

  if (command.type === "capability") {
    return {
      type: "capability",
      reply: "班味翻译官。\n日报搭子。\n下班代笔人。\n工位书记官。"
    };
  }

  if (command.type === "model") {
    return {
      type: "model",
      reply: "现在用 gpt-5.5。"
    };
  }

  if (command.type === "greeting") {
    return {
      type: "greeting",
      reply: "你好。"
    };
  }

  if (command.type === "report") {
    const date = resolveDateToken(command.dateToken || input.date, config.timezoneOffsetMinutes);
    const report = generateDailyReport(config, {
      date,
      user: input.user,
      group: input.group
    });
    return {
      type: "report",
      report,
      reply: report.content
    };
  }

  if (command.type === "record") {
    const fragment = recordFragment(config, {
      text: command.text,
      user: input.user,
      group: input.group,
      date: input.date,
      source: input.source || "wechat"
    });
    return {
      type: "record",
      fragment,
      reply: "记了"
    };
  }

  if (!config.capturePlainMessages) {
    return {
      type: "ignored",
      reply: ""
    };
  }

  const fragment = recordFragment(config, {
    text,
    user: input.user,
    group: input.group,
    date: input.date,
    source: input.source || "wechat"
  });

  return {
    type: "record",
    fragment,
    reply: "记了"
  };
}

function parseCommand(text) {
  if (/^(帮助|help|使用说明)$/i.test(text)) {
    return { type: "help" };
  }

  if (/^(你是谁|你叫啥|你叫什么|自我介绍)$/i.test(text)) {
    return { type: "identity" };
  }

  if (/^(你能做什么|你会什么|能干嘛|干啥的)$/i.test(text)) {
    return { type: "capability" };
  }

  if (/^(你是哪个大模型|什么模型|模型是什么|当前模型)$/i.test(text)) {
    return { type: "model" };
  }

  if (/^(你好|你好呀|hello|hi|哈喽)$/i.test(text)) {
    return { type: "greeting" };
  }

  if (isReportRequest(text)) {
    return { type: "report", dateToken: inferDateFromReportText(text) };
  }

  const reportMatch = text.match(/^(?:生成)?(?:今[日天]|昨天|前天)?日报(?:\s+(.+))?$/);
  if (reportMatch) {
    const dateToken = reportMatch[1] || inferDateFromReportText(text);
    return { type: "report", dateToken };
  }

  const punchMatch = text.match(/^(打卡|下班|走了|收工)(?:\s+(.+))?$/);
  if (punchMatch) {
    return { type: "report", dateToken: punchMatch[2] || "" };
  }

  const recordMatch = text.match(/^(?:记一下|记录|记|note)\s*[：:]?\s*(.+)$/i);
  if (recordMatch) {
    return { type: "record", text: recordMatch[1] };
  }

  return { type: "plain" };
}

function isReportRequest(text) {
  if (!text.includes("日报")) return false;
  if (/^(?:记一下|记录|记|note)\s*[：:]/i.test(text)) return false;
  return /(写|生成|出|整理|汇总|通过\s*git|git\s*记录|帮我|给我|今天|今日|昨天|昨日)/i.test(text);
}

function inferDateFromReportText(text) {
  if (text.includes("昨天")) return "昨天";
  if (text.includes("前天")) return "前天";
  return "";
}

function normalizeIncomingText(text, botName) {
  return String(text || "")
    .replace(new RegExp(`^@?${escapeRegExp(botName)}\\s*`, "i"), "")
    .trim();
}

function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
