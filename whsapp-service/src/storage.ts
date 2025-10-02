import path from "node:path";
import fs from "node:fs";
import fsp from "node:fs/promises";
import type { StoredMessage } from "./state.js";

export const DATA_DIR = path.resolve(process.cwd(), "data");

export function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export async function appendMessageToFile(chatId: string, msg: StoredMessage) {
  const file = path.join(DATA_DIR, `${chatId}.json`);
  try {
    let data: any = { messages: [] as any[] };
    if (fs.existsSync(file)) {
      const raw = await fsp.readFile(file, "utf8");
      data = JSON.parse(raw);
    }
    data.messages.push(msg);
    await fsp.writeFile(file, JSON.stringify(data, null, 2), "utf8");
  } catch (err) {
    console.error("Failed to write message file", err);
  }
}

export async function readMessagesFromFile(chatId: string): Promise<StoredMessage[]> {
  const file = path.join(DATA_DIR, `${chatId}.json`);
  try {
    if (!fs.existsSync(file)) return [];
    const raw = await fsp.readFile(file, "utf8");
    const data = JSON.parse(raw);
    const msgs = Array.isArray(data?.messages) ? (data.messages as any[]) : [];
    return msgs as StoredMessage[];
  } catch (err) {
    console.warn("Failed to read message file", err);
    return [];
  }
}
