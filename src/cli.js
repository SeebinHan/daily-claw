#!/usr/bin/env node
import { defaultConfigPath, loadConfig, writeInitialConfig } from "./config.js";
import { resolveDateToken, todayLocalDate } from "./dates.js";
import { collectGitCommits } from "./git.js";
import { generateDailyReport } from "./report.js";
import { handleMessage } from "./router.js";
import { ensureStore, listFragments, recordFragment } from "./store.js";

const args = process.argv.slice(2);

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

async function main() {
  const command = args[0] || "help";
  const options = parseArgs(args.slice(1));

  if (command === "help" || command === "--help" || command === "-h") {
    printHelp();
    return;
  }

  if (command === "init") {
    const result = writeInitialConfig(options.config || defaultConfigPath());
    console.log(result.created ? `Created ${result.path}` : `Already exists: ${result.path}`);
    return;
  }

  const config = loadConfig(options.config || defaultConfigPath());
  ensureStore(config);

  if (command === "record") {
    const fragment = recordFragment(config, {
      text: requiredText(options),
      user: options.user,
      group: options.group,
      date: options.date ? resolveDateToken(options.date, config.timezoneOffsetMinutes) : undefined,
      source: options.source || "cli"
    });
    console.log(`Recorded ${fragment.id}: ${fragment.text}`);
    return;
  }

  if (command === "fragments") {
    const date = resolveDateToken(options.date, config.timezoneOffsetMinutes);
    console.log(JSON.stringify(listFragments(config, { date, user: options.user, group: options.group }), null, 2));
    return;
  }

  if (command === "commits") {
    const date = resolveDateToken(options.date, config.timezoneOffsetMinutes);
    console.log(JSON.stringify(collectGitCommits(config, date), null, 2));
    return;
  }

  if (command === "generate") {
    const date = resolveDateToken(options.date, config.timezoneOffsetMinutes);
    const result = generateDailyReport(config, {
      date,
      user: options.user,
      group: options.group,
      write: options.write !== "false"
    });
    console.log(result.content);
    if (result.outputPath) {
      console.log(`Saved: ${result.outputPath}`);
    }
    return;
  }

  if (command === "handle") {
    const result = handleMessage(config, {
      text: requiredText(options),
      user: options.user || "unknown",
      group: options.group || "default",
      source: options.source || "wechat"
    });
    if (result.reply) console.log(result.reply);
    return;
  }

  if (command === "smoke") {
    const date = todayLocalDate(config.timezoneOffsetMinutes);
    recordFragment(config, {
      text: "梳理 Daily Claw 微信版 MVP，验证日报生成链路",
      user: "smoke",
      group: "local",
      date,
      source: "smoke"
    });
    const result = generateDailyReport(config, { date, user: "smoke", group: "local" });
    console.log(result.content);
    console.log(`Saved: ${result.outputPath}`);
    return;
  }

  throw new Error(`Unknown command: ${command}`);
}

function parseArgs(rawArgs) {
  const options = {};

  for (let index = 0; index < rawArgs.length; index += 1) {
    const arg = rawArgs[index];

    if (arg.startsWith("--")) {
      const [key, inlineValue] = arg.slice(2).split("=", 2);
      const nextValue = rawArgs[index + 1];
      if (inlineValue !== undefined) {
        options[toCamelCase(key)] = inlineValue;
      } else if (nextValue && !nextValue.startsWith("--")) {
        options[toCamelCase(key)] = nextValue;
        index += 1;
      } else {
        options[toCamelCase(key)] = "true";
      }
      continue;
    }

    if (!options._) options._ = [];
    options._.push(arg);
  }

  return options;
}

function requiredText(options) {
  const text = options.text || options._?.join(" ");
  if (!text) throw new Error("Missing text. Use --text \"...\" or pass text after the command.");
  return text;
}

function toCamelCase(value) {
  return value.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
}

function printHelp() {
  console.log(`
Daily Claw

Commands:
  init                         Create config/daily-claw.json from the example
  record --text "..."          Record a ClawBot work fragment
  handle --text "日报"          Route one WeChat/ClawBot message
  generate --date today        Generate a daily report
  commits --date today         Print Git commits for the day
  fragments --date today       Print recorded fragments for the day
  smoke                        Record a sample fragment and generate today's report

Options:
  --config <path>              Config path, defaults to config/daily-claw.json
  --date <today|yesterday|YYYY-MM-DD>
  --user <name>
  --group <name>
  --text <message>
`.trim());
}
