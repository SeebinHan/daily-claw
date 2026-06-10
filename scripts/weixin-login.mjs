#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const pluginRoot = path.join(
  process.env.USERPROFILE || process.env.HOME || "",
  ".openclaw",
  "extensions",
  "openclaw-weixin"
);

const { startWeixinLoginWithQr, waitForWeixinLogin, DEFAULT_ILINK_BOT_TYPE } = await import(
  pathToFileUrl(path.join(pluginRoot, "dist", "src", "auth", "login-qr.js"))
);
const {
  saveWeixinAccount,
  registerWeixinAccountId,
  clearStaleAccountsForUserId,
  triggerWeixinChannelReload
} = await import(pathToFileUrl(path.join(pluginRoot, "dist", "src", "auth", "accounts.js")));
const { clearContextTokensForAccount } = await import(
  pathToFileUrl(path.join(pluginRoot, "dist", "src", "messaging", "inbound.js"))
);

const outputDir = path.resolve("tmp");
fs.mkdirSync(outputDir, { recursive: true });

const start = await startWeixinLoginWithQr({
  botType: DEFAULT_ILINK_BOT_TYPE,
  apiBaseUrl: "https://ilinkai.weixin.qq.com",
  force: true,
  verbose: true
});

if (!start.qrcodeUrl) {
  throw new Error(start.message || "Failed to get Weixin QR code.");
}

const qrPath = path.join(outputDir, "weixin-login-qr.png");
const qrTextPath = path.join(outputDir, "weixin-login-qr.txt");
const qrFile = writeQrToFile(start.qrcodeUrl, qrPath, qrTextPath);
console.log(`QR=${start.qrcodeUrl}`);
console.log(`QR_FILE=${qrFile}`);
console.log("请用手机微信扫描二维码，并按手机提示确认。");

const wait = await waitForWeixinLogin({
  sessionKey: start.sessionKey,
  apiBaseUrl: "https://ilinkai.weixin.qq.com",
  timeoutMs: 480_000,
  verbose: true,
  botType: DEFAULT_ILINK_BOT_TYPE
});

if (wait.connected && wait.botToken && wait.accountId) {
  const normalizedId = normalizeAccountId(wait.accountId);
  saveWeixinAccount(normalizedId, {
    token: wait.botToken,
    baseUrl: wait.baseUrl,
    userId: wait.userId
  });
  registerWeixinAccountId(normalizedId);
  if (wait.userId) {
    clearStaleAccountsForUserId(normalizedId, wait.userId, clearContextTokensForAccount);
  }
  await triggerWeixinChannelReload();
  console.log(`CONNECTED_ACCOUNT=${normalizedId}`);
  console.log("已将此 OpenClaw 连接到微信。");
} else if (wait.alreadyConnected) {
  console.log("已连接过此 OpenClaw，无需重复连接。");
} else {
  throw new Error(wait.message || "Weixin login did not complete.");
}

function writeQrToFile(dataUrl, imagePath, textPath) {
  const match = String(dataUrl).match(/^data:image\/png;base64,(.+)$/i);
  if (!match) {
    fs.writeFileSync(textPath, dataUrl, "utf8");
    return textPath;
  }
  fs.writeFileSync(imagePath, Buffer.from(match[1], "base64"));
  return imagePath;
}

function pathToFileUrl(filePath) {
  return pathToFileURL(filePath).href;
}

function normalizeAccountId(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "default";
  const normalized = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "")
    .slice(0, 64);
  return normalized || "default";
}
