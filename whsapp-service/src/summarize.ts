import type { StoredMessage } from "./state.js";

async function callOpenRouter(userContent: string, model: string, systemContent: string, apiKey?: string): Promise<string> {
  const url = "https://openrouter.ai/api/v1/chat/completions";
  const key = apiKey || process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("Missing OpenRouter API key");
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
      "HTTP-Referer": "http://localhost",
      "X-Title": "tldr-tauri",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemContent },
        { role: "user", content: userContent },
      ],
      temperature: 0.3,
      max_tokens: 600,
    }),
  });
  if (!resp.ok) {
    const t = await resp.text();
    throw new Error(`OpenRouter HTTP ${resp.status}: ${t}`);
  }
  const data = (await resp.json()) as any;
  const out = data.choices?.[0]?.message?.content?.trim();
  if (!out) throw new Error("OpenRouter returned no content");
  return out;
}

// Unified prompt builder to keep style and rules consistent across all steps.
const SYSTEM_PROMPT =
  "You are a precise, helpful assistant that summarizes WhatsApp group chats into one cohesive paragraph. Keep facts, key numbers, deadlines, and links intact. Exclude phone numbers and exact message dates/timestamps. Avoid lists, headings, or emojis.";

const GUIDELINES = [
  "Focus on what changed, decisions made, and action items with owners.",
  "Keep important numbers (budgets, counts), deadlines, and links.",
  "Exclude phone numbers and message dates/timestamps (redact if present).",
  "Write exactly one cohesive paragraph; do not use bullets or headings.",
];

type PromptKind = "single" | "chunk" | "merge";

function buildPrompt(kind: PromptKind, content: string, opts?: { groupName?: string }): { system: string; user: string } {
  const groupInfo = opts?.groupName ? ` Group: ${opts.groupName}.` : "";
  const lengthHint = kind === "chunk" ? "about 2–4 sentences" : "about 150–220 words";
  const subject = kind === "merge" ? "segment summaries" : "WhatsApp group messages";
  const bodyLabel = kind === "merge" ? "Segment summaries:" : "Messages (timestamps removed):";

  const user = `Summarize the following ${subject} into ONE cohesive paragraph (${lengthHint}).${groupInfo}\n\nFollow these guidelines:\n- ${GUIDELINES.join("\n- ")}\n\n${bodyLabel}\n${content}`;
  return { system: SYSTEM_PROMPT, user };
}

export async function summarizeWithOpenRouter(text: string, model: string, apiKey?: string): Promise<string> {
  const { system, user } = buildPrompt("single", text);
  return callOpenRouter(user, model, system, apiKey);
}

function sanitizeBody(body: string): string {
  const b = (body || "").replace(/\s+/g, " ").trim();
  // Filter typical noise: media placeholders, short acks
  if (/^<media\s+omitted>/i.test(b)) return "";
  if (/^omitted$/i.test(b)) return "";
  if (/^(ok|k|okay|thanks|thx|👍|👌|🙂|🙏)$/i.test(b)) return "";
  if (b.length <= 1) return "";
  return redactPhones(b);
}

function redactPhones(s: string): string {
  // Replace sequences that look like phone numbers with [redacted]
  const patterns: RegExp[] = [
    /\b\+?\d[\d\s\-()]{6,}\b/g, // general international-style with separators
    /\b\d{10,}\b/g, // 10+ digits contiguous
  ];
  let out = s;
  for (const re of patterns) out = out.replace(re, "[redacted]");
  return out;
}

function formatMessagesForPrompt(msgs: StoredMessage[]): string {
  const sorted = [...msgs].sort((a, b) => a.timestamp - b.timestamp);
  const lines: string[] = [];
  for (const m of sorted) {
    const body = sanitizeBody(m.body);
    if (!body) continue;
    let who = (m.author || (m.fromMe ? "Me" : "Someone")).replace(/@.*$/, "").trim();
    if (!who) who = m.fromMe ? "Me" : "Someone";
    if (/^\+?\d[\d\s\-()]{5,}$/.test(who) || /\b\d{7,}\b/.test(who)) {
      who = "Member";
    } else {
      who = redactPhones(who);
    }
    lines.push(`- ${who}: ${body}`);
  }
  // Trim to a safe character budget (~12000 chars)
  const text = lines.join("\n");
  if (text.length <= 12000) return text;
  // If over budget, take the most recent portion
  return text.slice(-12000);
}

async function summarizeChunk(text: string, model: string, groupName?: string, apiKey?: string) {
  const { system, user } = buildPrompt("chunk", text, groupName ? { groupName } : undefined);
  return callOpenRouter(user, model, system, apiKey);
}

export async function summarizeConversation(
  messages: StoredMessage[],
  opts?: { model?: string; groupName?: string; hours?: number; apiKey?: string }
): Promise<string> {
  const model = opts?.model || process.env.OPENROUTER_MODEL || "x-ai/grok-4-fast:free";
  const apiKey = opts?.apiKey;
  const formatted = formatMessagesForPrompt(messages);
  if (!formatted.trim()) return "No notable updates in this period.";

  // If content fits comfortably, do a single-shot summary
  if (formatted.length < 6000) {
    return summarizeWithOpenRouter(formatted, model, apiKey);
  }

  // Map-reduce: chunk large inputs, summarize each, then combine
  const chunks: string[] = [];
  let start = 0;
  const step = 6000; // chars per chunk
  while (start < formatted.length && chunks.length < 6) {
    chunks.push(formatted.slice(start, start + step));
    start += step;
  }

  const partials: string[] = [];
  for (const c of chunks) {
    // eslint-disable-next-line no-await-in-loop
    partials.push(await summarizeChunk(c, model, opts?.groupName, apiKey));
  }

  const { system, user } = buildPrompt(
    "merge",
    partials.map((p, i) => `(${i + 1}) ${p}`).join("\n\n")
  );

  return callOpenRouter(user, model, system, apiKey);
}
