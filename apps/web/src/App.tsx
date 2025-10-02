import { useEffect, useMemo, useRef, useState } from "react";
import { getGroups, getQR, getStatus, summarize, type Group } from "./lib/api";
import { SummaryPanel } from "./components/SummaryPanel";
import { MessagesPanel } from "./components/MessagesPanel";
import { Sidebar } from "./components/Sidebar";
import { SettingsCard } from "./components/SettingsCard";
import { useCallback } from "react";

function App() {
  const [status, setStatus] = useState<{ ready: boolean; authenticated: boolean; qr?: string | null }>();
  const [qr, setQr] = useState<string | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [selected, setSelected] = useState<Group | null>(null);
  const [summary, setSummary] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [model, setModel] = useState<string>("x-ai/grok-4-fast:free");
  const [apiKey, setApiKey] = useState<string>("");
  const [sidebarWidth, setSidebarWidth] = useState<number>(300);
  const resizingRef = useRef(false);
  const pollingRef = useRef<number | null>(null);

  useEffect(() => {
    const tick = async () => {
      try {
        const s = await getStatus();
        setStatus(s);
        setServiceError(null);
        if (!s.authenticated && s.qr) setQr(s.qr);
        if (s.ready && s.authenticated) {
          try {
            const g = await getGroups();
            setGroups(g.groups);
          } catch (ge: any) {
            setServiceError(`Failed to load groups: ${ge?.message ?? ge}`);
          }
        }
      } catch (e: any) {
        setServiceError("Service offline. Make sure the WhatsApp sidecar is running.");
      } finally {
        pollingRef.current = window.setTimeout(tick, 2000);
      }
    };
    tick();
    return () => {
      if (pollingRef.current) window.clearTimeout(pollingRef.current);
    };
  }, []);

  useEffect(() => {
    if (status?.authenticated) return; // stop when logged in
    const t = setInterval(async () => {
      try {
        const r = await getQR();
        if (r?.qr) setQr(r.qr);
      } catch {}
    }, 2000);
    return () => clearInterval(t);
  }, [status?.authenticated]);

  const loggedIn = status?.ready && status?.authenticated;
  const isAuthenticating = !status?.authenticated && !!qr; // QR shown but not yet authed

  const canSummarize = useMemo(() => !!selected, [selected]);

  const logout = useCallback(async () => {
    try {
      await fetch(`${import.meta.env.VITE_WA_BASE || ""}/logout`, { method: "POST" });
      // trigger a status refresh soon
      setTimeout(() => getStatus().then(setStatus).catch(() => {}), 500);
    } catch (e) {
      console.error("logout failed", e);
    }
  }, []);

  const [showSettings, setShowSettings] = useState(false);

  async function onSummarize(opts?: { model?: string; apiKey?: string }) {
    if (!selected) return;
    setLoading(true);
    setSummary("");
    try {
      const r = await summarize(selected.id, {
        clearAfter: true,
        model: opts?.model || model,
        apiKey: opts?.apiKey || apiKey || undefined,
      });
      setSummary(r.summary);
      // refresh groups counts
      const g = await getGroups();
      setGroups(g.groups);
    } catch (e: any) {
      setSummary(`Error: ${e?.message ?? e}`);
    } finally {
      setLoading(false);
    }
  }

  async function refreshGroups() {
    try {
      const g = await getGroups();
      setGroups(g.groups);
      setServiceError(null);
    } catch (e: any) {
      setServiceError(`Failed to load groups: ${e?.message ?? e}`);
    }
  }


  function onMouseDownHandle(e: React.MouseEvent<HTMLDivElement>) {
    e.preventDefault();
    resizingRef.current = true;
    const onMove = (ev: MouseEvent) => {
      if (!resizingRef.current) return;
      const next = Math.max(220, Math.min(520, ev.clientX));
      setSidebarWidth(next);
    };
    const onUp = () => {
      resizingRef.current = false;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  return (
    <div className="h-screen w-screen grid" style={{ gridTemplateColumns: `${sidebarWidth}px 6px 1fr` }}>
      <Sidebar
        loggedIn={!!loggedIn}
        qr={qr}
        serviceError={serviceError}
        groups={groups}
        selectedId={selected?.id}
        onSelect={setSelected}
        onRefresh={refreshGroups}
      />
      <div
        className="app-no-drag cursor-col-resize bg-neutral-200 hover:bg-neutral-300"
        onMouseDown={onMouseDownHandle}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
      />
      <main className="h-full overflow-hidden bg-muted p-4 md:p-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-semibold">TL;DR for WhatsApp</h1>
            <div className="flex items-center gap-2">
              <button className="btn text-sm app-no-drag" onClick={() => setShowSettings((s) => !s)}>
                {showSettings ? "Hide Settings" : "Settings"}
              </button>
              <button
                className="btn text-sm app-no-drag"
                disabled={!status?.authenticated}
                onClick={logout}
              >
                Logout
              </button>
            </div>
          </div>
          <section className="card">
            <h2 className="text-lg font-semibold mb-3">Summary</h2>
            <SummaryPanel
              canSummarize={canSummarize}
              loading={loading}
              summary={summary}
              serviceError={serviceError}
              onRefresh={refreshGroups}
              onSummarize={() => onSummarize({ model, apiKey })}
              currentModel={model}
              disabled={isAuthenticating || !model || !(apiKey || "").trim()}
            />
          </section>
          {showSettings && (
            <section className="card">
              <h2 className="text-lg font-semibold mb-3">Settings</h2>
              <SettingsCard
                apiKey={apiKey}
                model={model}
                onApiKeyChange={setApiKey}
                onModelChange={setModel}
              />
            </section>
          )}
          <section className="card">
            <h2 className="text-lg font-semibold mb-3">Messages (last 24h)</h2>
            <MessagesPanel group={selected} />
          </section>
        </div>
      </main>
      {isAuthenticating && (
        <div
          className="fixed top-0 bottom-0 right-0 bg-black/20 flex items-center justify-center z-40"
          style={{ left: sidebarWidth + 6 }}
        >
          <div className="bg-white dark:bg-neutral-900 border dark:border-neutral-800 rounded-lg p-6 shadow-md w-[420px] text-center">
            <div className="animate-spin inline-block h-5 w-5 border-2 border-neutral-300 border-t-neutral-700 rounded-full mr-2 align-middle" />
            <span className="align-middle font-medium">Waiting for WhatsApp authentication…</span>
            <p className="text-sm text-muted-foreground mt-2">Scan the QR code in the sidebar using WhatsApp on your phone.</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
