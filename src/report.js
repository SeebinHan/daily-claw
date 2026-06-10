import { formatDisplayDate, weekdayOf } from "./dates.js";
import { collectGitCommits } from "./git.js";
import { listFragments, writeReport } from "./store.js";

export function generateDailyReport(config, options = {}) {
  const date = options.date;
  let fragments = config.report.includeFragments
    ? listFragments(config, { date, user: options.user, group: options.group })
    : [];
  if (config.report.includeFragments && !fragments.length && (options.user || options.group)) {
    fragments = listFragments(config, { date });
  }
  const commits = collectGitCommits(config, date);
  const content = renderDailyReport(config, { date, fragments, commits });
  const outputPath = options.write === false ? null : writeReport(config, date, content);

  return {
    date,
    fragments,
    commits,
    content,
    outputPath
  };
}

export function renderDailyReport(config, context) {
  const { date, fragments, commits } = context;
  const displayDate = formatDisplayDate(date);
  const normalizedFragmentItems = normalizeFragmentItems(fragments);
  const normalizedCommitItems = normalizeCommitItems(commits);
  const workItems = dedupeItems([...normalizedFragmentItems, ...normalizedCommitItems]);
  const completedItems = selectCompletedItems(workItems, config.report.maxItemsPerSection);
  const completed = summarizeCompleted(completedItems);
  const isFriday = weekdayOf(date) === 5;
  const planTitle = isFriday ? "3、下周工作：" : "3、明日工作：";
  const plan = isFriday ? suggestNextWeekWork(workItems) : suggestTomorrowWork(workItems);

  const lines = [
    `日期：${displayDate.replace(/^\d{4}年/, "")}`,
    "1、今日完成：",
    completed
  ];

  const missingRepos = commits.filter((commit) => commit.missing);
  if (missingRepos.length) {
    lines.push("", "数据提示：");
    lines.push(...missingRepos.map((missing) => missing.subject));
  }

  lines.push(
    "",
    "2、遇到问题：",
    "暂无",
    "",
    planTitle,
    plan,
    "",
    "4、需要帮助：",
    "无"
  );

  return `${lines.join("\n")}\n`;
}

function normalizeFragmentItems(fragments) {
  return fragments.map((fragment) => cleanupWorkItem(fragment.text)).filter(Boolean);
}

function normalizeCommitItems(commits) {
  return commits
    .filter((commit) => !commit.missing)
    .map((commit) => cleanupWorkItem(commit.subject))
    .filter(Boolean);
}

function cleanupWorkItem(text) {
  const cleaned = String(text || "")
    .replace(/^(feat|fix|docs|style|refactor|test|chore|build|ci|perf)(\([^)]+\))?:\s*/i, "")
    .replace(/^[-*]\s*/, "")
    .trim();
  return translateWorkItem(cleaned);
}

function dedupeItems(items) {
  const seen = new Set();
  const result = [];

  for (const item of items) {
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }

  return result;
}

function summarizeCompleted(items) {
  if (!items.length) return "今日暂无可汇总的工作记录。";
  return `${items.map(toCompletedPhrase).join("；")}。`;
}

function selectCompletedItems(items, configuredMax = 12) {
  const limit = Math.max(1, Math.min(Number(configuredMax) || 3, 3));
  const minItems = Math.min(2, items.length);
  const selected = [];
  const seenTopics = new Set();

  for (const item of items) {
    const topic = classifyWorkTopic(item);
    if (seenTopics.has(topic) && selected.length >= minItems) continue;
    selected.push(item);
    seenTopics.add(topic);
    if (selected.length >= limit) break;
  }

  return selected.length ? selected : items.slice(0, limit);
}

function toCompletedPhrase(item) {
  const text = item.replace(/[。；;]+$/g, "").trim();
  if (/^(完成|解决|处理|对接|开发|修复|优化|整理|排查|发布|部署|提交|接入|新增|编写|开展|搭建|跟进)/.test(text)) {
    return text;
  }
  if (/^(修了|改了|写了|做了|测了)/.test(text)) {
    return text;
  }
  return `完成${text}`;
}

function suggestTomorrowWork(items) {
  if (!items.length) return "继续推进工作记录补充；完善日报生成验证。";
  const suggestions = [];
  if (items.some((item) => /(bug|问题|修复|排查|优化)/i.test(item))) {
    suggestions.push("继续跟进问题验证，处理测试反馈");
  }
  if (items.some((item) => /(接口|联调|对接|供应商|物料)/.test(item))) {
    suggestions.push("继续推进接口联调和对接事项");
  }
  if (items.some((item) => /(服务器|并发|压力|性能|长连接|设备|固件)/.test(item))) {
    suggestions.push("开展多并发、长连接测试");
  }
  if (items.some((item) => /(小程序|页面|前端|设备状态|电量)/.test(item))) {
    suggestions.push("继续完善小程序测试和设备联调");
  }
  if (!suggestions.length) {
    suggestions.push("继续推进今日相关事项", "完成后续验证和整理工作");
  }

  return `${dedupeItems(suggestions).slice(0, 2).join("；")}。`;
}

function suggestNextWeekWork(items) {
  if (!items.length) return "稳步推进项目工作；补充记录并完善日报生成验证。";
  const suggestions = [];
  if (items.some((item) => /(服务器|并发|压力|性能|长连接|进程|泄漏)/.test(item))) {
    suggestions.push("优化服务器性能并开展稳定性测试");
  }
  if (items.some((item) => /(小程序|前端|页面|测试)/.test(item))) {
    suggestions.push("推进小程序测试和体验优化");
  }
  if (items.some((item) => /(固件|硬件|供应商|物料|PCB|采购|外壳)/i.test(item))) {
    suggestions.push("跟进硬件供应商和物料进度");
  }
  if (!suggestions.length) {
    suggestions.push("稳步推进宠物陪伴机器人项目", "完成重点事项验证和整理");
  }

  return `${dedupeItems(suggestions).slice(0, 2).join("；")}。`;
}

function classifyWorkTopic(item) {
  if (/(bug|问题|修复|排查|优化|泄漏)/i.test(item)) return "fix";
  if (/(接口|联调|对接|供应商|物料|采购|PCB|外壳)/i.test(item)) return "coordination";
  if (/(测试|并发|压力|性能|长连接|验证)/.test(item)) return "test";
  if (/(固件|硬件|电源|电量|设备)/.test(item)) return "hardware";
  if (/(小程序|页面|前端|预览)/.test(item)) return "frontend";
  return item.slice(0, 8).toLowerCase();
}

function translateWorkItem(text) {
  const value = text.replace(/\s+/g, " ").trim();
  const lower = value.toLowerCase();

  if (/show .*device .*battery|device .*battery .*status/.test(lower)) {
    return "小程序新增设备电量状态展示";
  }
  if (/polish .*mini program .*product flows|mini program .*product/.test(lower)) {
    return "优化小程序产品流程";
  }
  if (/add .*topsky .*battery|battery monitor/.test(lower)) {
    return "固件新增电量监测功能";
  }
  if (/server .*load[- ]?test .*resource leaks|resource leaks/.test(lower)) {
    return "修复服务器压测资源泄漏问题";
  }
  if (/load[- ]?test|stress test|concurrency/.test(lower)) {
    return "完善服务器并发压测相关工作";
  }
  if (/mini program|manager-mobile|mobile/.test(lower)) {
    return `优化小程序${stripEnglishNoise(value)}`;
  }
  if (/battery|power/.test(lower)) {
    return `完善电源电量相关功能`;
  }

  return value;
}

function stripEnglishNoise(text) {
  return text
    .replace(/\b(mini program|manager-mobile|mobile|product|flow|flows|polish|show|status|device)\b/gi, "")
    .replace(/\s+/g, "")
    .trim();
}
