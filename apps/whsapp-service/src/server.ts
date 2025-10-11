import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import { client, fetchRecent } from "./wa.js";
import { ensureDataDir } from "./storage.js";
import { isAuthenticated, isReady, lastQrDataUrl, setAuthenticated, setReady, setQr } from "./state.js";
import { summarizeConversation } from "./summarize.js";
import { sinceHoursMs } from "./utils/time.js";
import { getGroupName, trySendSeen } from "./utils/wa-helpers.js";

export function createServer() {
  ensureDataDir();
  const app = express();
  app.use(express.json({ limit: "1mb" }));
  app.use(cors({ origin: true }));

  app.get("/status", (_req, res) => {
    res.json({ ready: isReady, authenticated: isAuthenticated, qr: lastQrDataUrl });
  });

  app.get("/qr", (_req, res) => {
    if (!lastQrDataUrl) return res.status(404).json({ error: "no-qr" });
    res.json({ qr: lastQrDataUrl });
  });

  // Logout endpoint: clears session and resets state. Client will re-emit QR on next init.
  app.post("/logout", async (_req, res) => {
    try {
      await client.logout();
      setAuthenticated(false);
      setReady(false);
      setQr(null);
      res.json({ ok: true });
    } catch (e) {
      console.error("logout error", e);
      res.status(500).json({ error: "logout-failed" });
    }
  });

  app.get("/groups", async (_req, res) => {
    try {
      const chats = await client.getChats();
      const sinceMs = sinceHoursMs(24);
      const groups = await Promise.all(
        chats
          .filter((c) => (c as any).isGroup)
          .map(async (c) => {
            const id = (c as any).id._serialized as string;
            const name = (c as any).name as string;
            const recent = await fetchRecent(id, 500, sinceMs);
            return { id, name, unread: recent.length };
          })
      );
      res.json({ groups });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "failed-groups" });
    }
  });

  // Recent messages for a group, default last 24 hours
  app.get("/groups/:id/messages", async (req, res) => {
    const id = req.params.id;
    const sinceHours = Number(req.query.sinceHours ?? 24);
    const sinceMs = sinceHoursMs(sinceHours);
    try {
      const msgs = await fetchRecent(id, 500, sinceMs);
      res.json({ messages: msgs });
    } catch (e) {
      console.error("messages error", e);
      res.status(500).json({ error: "failed-messages" });
    }
  });


  app.post("/groups/:id/summarize", async (req, res) => {
    const id = req.params.id;
    const { clearAfter = false, model, apiKey } = req.body || {};
    const sinceMs = sinceHoursMs(24);
    const msgs = await fetchRecent(id, 500, sinceMs);
    try {
      const groupName = await getGroupName(id);
      const opts: Record<string, unknown> = { model, apiKey };
      if (groupName) opts.groupName = groupName;
      const summary = await summarizeConversation(msgs as any, opts);
      if (clearAfter) {
        await trySendSeen(id);
      }
      res.json({ summary });
    } catch (e: any) {
      console.error("summarize error", e);
      res.status(500).json({ error: e?.message || "summarize-failed" });
    }
  });
  // Serve static React build in production (same-origin web app)
  try {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    // Serve the built web app that now lives under apps/web/dist
    const webDist = path.resolve(__dirname, "..", "..", "web", "dist");
    app.use(express.static(webDist));
    app.get(/^(?!\/api\/|\/status|\/qr|\/groups).*/, (_req, res) => {
      res.sendFile(path.join(webDist, "index.html"));
    });
  } catch (e) {
    // no-op if dist not present (e.g., during dev)
  }
  return app;
}
