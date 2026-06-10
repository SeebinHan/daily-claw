import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { localDayRange, shiftLocalDate, toLocalDate } from "./dates.js";

const RECORD_SEPARATOR = "\x1e";
const FIELD_SEPARATOR = "\x1f";

export function collectGitCommits(config, dateString) {
  if (!config.report.includeCommits) return [];

  const range = localDayRange(dateString, config.timezoneOffsetMinutes);
  const queryRange = {
    since: localDayRange(shiftLocalDate(dateString, -1), config.timezoneOffsetMinutes).since,
    until: localDayRange(shiftLocalDate(dateString, 1), config.timezoneOffsetMinutes).until
  };
  const commits = [];

  for (const repo of config.git.repos) {
    if (!isGitRepo(repo.path)) {
      commits.push({
        repo: repo.name,
        repoId: repo.id,
        missing: true,
        subject: `Git repo not found: ${repo.path}`,
        files: []
      });
      continue;
    }

    const repoCommits = readRepoCommits(repo, queryRange, config.git.includeMergeCommits)
      .filter((commit) => toLocalDate(commit.authoredAt, config.timezoneOffsetMinutes) === range.date);
    commits.push(...filterByAuthor(repoCommits, repo.authors));
  }

  return commits;
}

function readRepoCommits(repo, range, includeMergeCommits) {
  const args = [
    "-C",
    repo.path,
    "log",
    `--since=${range.since}`,
    `--until=${range.until}`,
    "--author-date-order",
    "--date=iso-strict",
    `--format=${RECORD_SEPARATOR}%H${FIELD_SEPARATOR}%an${FIELD_SEPARATOR}%ae${FIELD_SEPARATOR}%ad${FIELD_SEPARATOR}%s`,
    "--name-only"
  ];

  if (!includeMergeCommits) {
    args.splice(5, 0, "--no-merges");
  }

  const output = execFileSync("git", args, { encoding: "utf8" });
  return parseGitLog(output, repo);
}

function parseGitLog(output, repo) {
  return output
    .split(RECORD_SEPARATOR)
    .map((record) => record.trim())
    .filter(Boolean)
    .map((record) => {
      const [headerLine, ...fileLines] = record.split(/\r?\n/);
      const [hash, authorName, authorEmail, authoredAt, subject] = headerLine.split(FIELD_SEPARATOR);
      return {
        repo: repo.name,
        repoId: repo.id,
        hash,
        shortHash: hash.slice(0, 7),
        authorName,
        authorEmail,
        authoredAt,
        subject: subject || "",
        files: fileLines.map((line) => line.trim()).filter(Boolean),
        missing: false
      };
    });
}

function filterByAuthor(commits, authors) {
  if (!authors.length) return commits;

  const needles = authors.map((author) => author.toLowerCase());
  return commits.filter((commit) => {
    const haystack = `${commit.authorName} ${commit.authorEmail}`.toLowerCase();
    return needles.some((needle) => haystack.includes(needle));
  });
}

function isGitRepo(repoPath) {
  if (!fs.existsSync(repoPath)) return false;
  try {
    execFileSync("git", ["-C", repoPath, "rev-parse", "--is-inside-work-tree"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"]
    });
    return true;
  } catch {
    return false;
  }
}
