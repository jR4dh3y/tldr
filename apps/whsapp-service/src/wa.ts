import WhatsAppWeb from "whatsapp-web.js";
import * as QR from "qrcode";
import fs from "node:fs";
import path from "node:path";
import type { Message } from "whatsapp-web.js";
import { setAuthenticated, setQr, setReady, type StoredMessage } from "./state.js";
import { appendMessageToFile, DATA_DIR } from "./storage.js";

const { Client, LocalAuth } = WhatsAppWeb as unknown as {
  Client: typeof import("whatsapp-web.js").Client;
  LocalAuth: typeof import("whatsapp-web.js").LocalAuth;
};

function detectPuppeteer(): any {
  const puppeteerOpts: any = {
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  };
  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    puppeteerOpts.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
    console.log("Using system Chromium/Chrome:", puppeteerOpts.executablePath);
  } else {
    const candidates = [
      "/usr/bin/google-chrome-stable",
      "/usr/bin/google-chrome",
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser",
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
      "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
      "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    ];
    const found = candidates.find((p) => fs.existsSync(p));
    if (found) {
      puppeteerOpts.executablePath = found;
      console.log("Auto-detected Chromium/Chrome:", found);
    } else {
      console.log(
        "No local Chromium/Chrome detected. Install Chrome/Edge or set PUPPETEER_EXECUTABLE_PATH to your browser executable before starting the service."
      );
    }
  }
  return puppeteerOpts;
}

export const client = new Client({
  authStrategy: new LocalAuth({ dataPath: path.join(DATA_DIR, "auth") }),
  puppeteer: detectPuppeteer(),
});

client.on("qr", async (qr) => {
  try {
    const dataUrl = await QR.toDataURL(qr);
    setQr(dataUrl);
    console.log("QR updated; open the app to scan.");
  } catch (e) {
    console.error("Failed generating QR data URL", e);
  }
});

client.on("authenticated", () => {
  setAuthenticated(true);
  console.log("Authenticated with WhatsApp.");
});

client.on("auth_failure", (m) => {
  setAuthenticated(false);
  console.error("Auth failure:", m);
});

client.on("ready", () => {
  setReady(true);
  console.log("WhatsApp client is ready!");
});

client.on("message", async (msg: Message) => {
  try {
    const chat = await msg.getChat();
    if (!chat.isGroup) return;
    const chatId = chat.id._serialized;
    const entry = toEntry(chatId, msg);
    appendMessageToFile(chatId, entry);
  } catch (e) {
    console.error("Error handling message", e);
  }
});

export function toEntry(chatId: string, m: Message): StoredMessage {
  return {
    id: (m as any).id?.id || (m as any).id?._serialized || Math.random().toString(36).slice(2),
    chatId,
    author: (m as any).author || null,
    fromMe: !!(m as any).fromMe,
    body: (m as any).body || "",
    timestamp: (m as any).timestamp ? (m as any).timestamp * 1000 : Date.now(),
  };
}

// Fetch recent messages

export async function fetchRecent(chatId: string, limit = 50, sinceMs?: number) {
  try {
    const chat = await client.getChatById(chatId);
    const msgs = await (chat as any).fetchMessages({ limit });
    let entries = msgs.map((m: any) => toEntry(chatId, m));
    if (sinceMs) entries = entries.filter((e: StoredMessage) => e.timestamp >= sinceMs);
    // this is a read-only fallback
    return entries;
  } catch (e) {
    console.warn("fetchRecent failed", e);
    return [] as StoredMessage[];
  }
}
