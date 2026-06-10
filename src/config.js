import fs from "node:fs";
import path from "node:path";

const DEFAULT_CONFIG_PATH = "config/daily-claw.json";
const EXAMPLE_CONFIG_PATH = "config/daily-claw.example.json";

export function defaultConfigPath() {
  return DEFAULT_CONFIG_PATH;
}

export function loadConfig(configPath = DEFAULT_CONFIG_PATH) {
  const resolvedPath = path.resolve(configPath);
  const fallbackPath = path.resolve(EXAMPLE_CONFIG_PATH);
  const sourcePath = fs.existsSync(resolvedPath) ? resolvedPath : fallbackPath;

  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Config file not found: ${resolvedPath}`);
  }

  const raw = fs.readFileSync(sourcePath, "utf8");
  const config = JSON.parse(raw);
  const baseDir = path.dirname(sourcePath);
  const projectRoot = path.resolve(baseDir, "..");

  return normalizeConfig(config, projectRoot, sourcePath);
}

export function writeInitialConfig(configPath = DEFAULT_CONFIG_PATH) {
  const targetPath = path.resolve(configPath);
  if (fs.existsSync(targetPath)) {
    return { created: false, path: targetPath };
  }

  const examplePath = path.resolve(EXAMPLE_CONFIG_PATH);
  if (!fs.existsSync(examplePath)) {
    throw new Error(`Example config not found: ${examplePath}`);
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.copyFileSync(examplePath, targetPath);
  return { created: true, path: targetPath };
}

function normalizeConfig(config, projectRoot, sourcePath) {
  const timezoneOffsetMinutes = Number.isFinite(config.timezoneOffsetMinutes)
    ? config.timezoneOffsetMinutes
    : 480;

  const normalized = {
    botName: config.botName || "ClawBot",
    timezone: config.timezone || "Asia/Shanghai",
    timezoneOffsetMinutes,
    dataDir: resolveFromRoot(projectRoot, config.dataDir || "data"),
    outputDir: resolveFromRoot(projectRoot, config.outputDir || "reports"),
    capturePlainMessages: config.capturePlainMessages !== false,
    report: {
      title: config.report?.title || "日报",
      includeCommits: config.report?.includeCommits !== false,
      includeFragments: config.report?.includeFragments !== false,
      maxItemsPerSection: config.report?.maxItemsPerSection || 12
    },
    git: {
      includeMergeCommits: config.git?.includeMergeCommits === true,
      repos: normalizeRepos(config.git?.repos || [], projectRoot)
    },
    sourcePath
  };

  return normalized;
}

function normalizeRepos(repos, projectRoot) {
  return repos.map((repo, index) => {
    const repoPath = repo.path || ".";
    return {
      id: repo.id || `repo-${index + 1}`,
      name: repo.name || repo.id || path.basename(repoPath),
      path: path.resolve(projectRoot, repoPath),
      authors: Array.isArray(repo.authors) ? repo.authors : [],
      branches: Array.isArray(repo.branches) ? repo.branches : []
    };
  });
}

function resolveFromRoot(projectRoot, maybeRelativePath) {
  return path.isAbsolute(maybeRelativePath)
    ? maybeRelativePath
    : path.resolve(projectRoot, maybeRelativePath);
}
