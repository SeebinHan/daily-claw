import { execFileSync } from "node:child_process";
import type { OpenClawPluginApi } from "openclaw/plugin-sdk/plugin-entry";

const PROJECT_DIR = process.env.DAILY_CLAW_PROJECT_DIR || "E:\\sibyl\\daily-claw";

export default {
  id: "daily-claw",
  name: "Daily Claw",
  description: "Routes Daily Claw Weixin messages to the local project CLI.",
  register(api: OpenClawPluginApi) {
    api.on(
      "before_prompt_build",
      () => ({
        prependContext: buildTimeContext(),
      }),
      { name: "daily-claw-time-context" },
    );

    api.on(
      "reply_dispatch",
      (event, ctx) => {
        const text = extractText(event.ctx);
        if (!text || !shouldHandle(text)) return;

        const reply = buildReply(text, {
          user: extractUser(event.ctx),
          group: event.sessionKey || extractGroup(event.ctx),
        });

        const queuedFinal = ctx.dispatcher.sendFinalReply({ text: reply });
        const counts = ctx.dispatcher.getQueuedCounts();
        ctx.recordProcessed("completed", { reason: "daily_claw_reply_dispatch" });
        ctx.markIdle("message_completed");

        api.logger.info(`reply_dispatch handled "${summarize(text)}" -> ${reply.length} chars`);
        return {
          handled: true,
          queuedFinal,
          counts,
        };
      },
      { name: "daily-claw-reply-dispatch", priority: 100 },
    );

    api.registerHook(
      "before_dispatch",
      (event, ctx) => {
        const text = String(event.body || event.content || "").trim();
        if (!text || !shouldHandle(text)) return;

        const reply = buildReply(text, {
          user: ctx?.senderId || event.senderId || "weixin",
          group: ctx?.sessionKey || event.sessionKey || "default",
        });

        api.logger.info(`before_dispatch handled "${summarize(text)}" -> ${reply.length} chars`);
        return {
          handled: true,
          text: reply,
        };
      },
      { name: "daily-claw-before-dispatch" },
    );

    api.registerHook(
      "before_agent_reply",
      (event, ctx) => {
        const text = String(event.cleanedBody || "").trim();
        if (!text || !shouldHandle(text)) return;

        const reply = buildReply(text, {
          user: ctx?.sessionId || ctx?.runId || "weixin",
          group: ctx?.sessionKey || "default",
        });

        api.logger.info(`before_agent_reply handled "${summarize(text)}" -> ${reply.length} chars`);
        return {
          handled: true,
          reason: "daily-claw",
          reply: { text: reply },
        };
      },
      { name: "daily-claw-before-agent-reply" },
    );
  },
};

function shouldHandle(text: string) {
  return (
    /^(你好|你好呀|hello|hi|哈喽)$/i.test(text) ||
    /^(你是谁|你叫啥|你叫什么|自我介绍)$/i.test(text) ||
    /^(你能做什么|你会什么|能干嘛|干啥的)$/i.test(text) ||
    /^(你是哪个大模型|什么模型|模型是什么|当前模型)$/i.test(text) ||
    /^(?:生成)?(?:今[日天]|昨天|前天)?日报(?:\s+.+)?$/.test(text) ||
    isReportRequest(text) ||
    /^(打卡|下班|走了|收工)(?:\s+.*)?$/.test(text) ||
    /^(?:记一下|记录|记|note)\s*[：:]?\s*.+$/i.test(text) ||
    looksLikeWork(text)
  );
}

function buildReply(text: string, options: { user: string; group: string }) {
  return getQuickReply(text) || runDailyClaw(text, options);
}

function isReportRequest(text: string) {
  if (!text.includes("日报")) return false;
  if (/^(?:记一下|记录|记|note)\s*[：:]/i.test(text)) return false;
  return /(写|生成|出|整理|汇总|通过\s*git|git\s*记录|帮我|给我|今天|今日|昨天|昨日)/i.test(text);
}

function getQuickReply(text: string) {
  if (/^(你好|你好呀|hello|hi|哈喽)$/i.test(text)) return "你好。";
  if (/^(你是谁|你叫啥|你叫什么|自我介绍)$/i.test(text)) {
    return "我是工位书记官。\n帮你记日报。";
  }
  if (/^(你能做什么|你会什么|能干嘛|干啥的)$/i.test(text)) {
    return "班味翻译官。\n日报搭子。\n下班代笔人。\n工位书记官。";
  }
  if (/^(你是哪个大模型|什么模型|模型是什么|当前模型)$/i.test(text)) {
    return "现在用 gpt-5.5。";
  }
  return "";
}

function looksLikeWork(text: string) {
  if (text.length < 4) return false;
  if (/[?？]$/.test(text)) return false;
  return /(修|改|写|做|测|联调|对接|排查|发布|部署|提交|整理|完成|处理|沟通|需求|bug|Bug|接口|文档|页面|日报|供应商|物料|压测|固件|小程序|服务器)/.test(
    text,
  );
}

function runDailyClaw(text: string, options: { user: string; group: string }) {
  return execFileSync(
    "node",
    ["src/cli.js", "handle", "--text", text, "--user", options.user, "--group", options.group],
    {
      cwd: PROJECT_DIR,
      encoding: "utf8",
      timeout: 30_000,
      windowsHide: true,
    },
  ).trim();
}

function extractText(ctx: Record<string, unknown>) {
  return String(ctx.BodyForAgent || ctx.CommandBody || ctx.RawBody || ctx.Body || "").trim();
}

function extractUser(ctx: Record<string, unknown>) {
  return String(ctx.SenderId || ctx.SenderUsername || ctx.SenderName || "weixin");
}

function extractGroup(ctx: Record<string, unknown>) {
  return String(ctx.ConversationLabel || ctx.GroupSubject || ctx.NativeChannelId || "default");
}

function buildTimeContext() {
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
  return `当前北京时间：${formatter.format(now)}。涉及“今天、昨天、明天”时，以此时间为准。`;
}

function summarize(text: string) {
  return text.length > 24 ? `${text.slice(0, 24)}...` : text;
}
