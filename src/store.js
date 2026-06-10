import fs from "node:fs";
import path from "node:path";
import { toLocalDate } from "./dates.js";

const FRAGMENTS_FILE = "fragments.jsonl";

export function ensureStore(config) {
  fs.mkdirSync(config.dataDir, { recursive: true });
  fs.mkdirSync(config.outputDir, { recursive: true });
}

export function recordFragment(config, input) {
  ensureStore(config);

  const createdAt = input.createdAt || new Date().toISOString();
  const fragment = {
    id: createId(createdAt),
    createdAt,
    date: input.date || toLocalDate(createdAt, config.timezoneOffsetMinutes),
    user: input.user || "unknown",
    group: input.group || "default",
    text: normalizeText(input.text),
    source: input.source || "wechat"
  };

  if (!fragment.text) {
    throw new Error("Fragment text is empty.");
  }

  fs.appendFileSync(fragmentsPath(config), `${JSON.stringify(fragment)}\n`, "utf8");
  return fragment;
}

export function listFragments(config, filters = {}) {
  const filePath = fragmentsPath(config);
  if (!fs.existsSync(filePath)) return [];

  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/).filter(Boolean);
  return lines
    .map((line) => JSON.parse(line))
    .filter((fragment) => {
      if (filters.date && fragment.date !== filters.date) return false;
      if (filters.user && fragment.user !== filters.user) return false;
      if (filters.group && fragment.group !== filters.group) return false;
      return true;
    });
}

export function writeReport(config, dateString, content) {
  ensureStore(config);
  const filePath = path.join(config.outputDir, `${dateString}.md`);
  fs.writeFileSync(filePath, content, "utf8");
  return filePath;
}

function fragmentsPath(config) {
  return path.join(config.dataDir, FRAGMENTS_FILE);
}

function normalizeText(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

function createId(createdAt) {
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${createdAt.replace(/[-:.TZ]/g, "")}-${suffix}`;
}
