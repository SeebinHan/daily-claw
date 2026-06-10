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

  return {
    type: "ignored",
    reply: ""
  };
}

function parseCommand(text) {
  if (/^(帮助|help|使用说明)$/i.test(text)) {
    return { type: "help" };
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
