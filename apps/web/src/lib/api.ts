const BASE = (import.meta.env.VITE_WA_BASE as string) || "";

export type ServiceStatus = { ready: boolean; authenticated: boolean; qr?: string | null };
export type Group = { id: string; name: string; unread: number };
export type GroupsResponse = { groups: Group[] };
export type StoredMessage = { author?: string | null; body: string; timestamp: number; fromMe?: boolean };

export async function getStatus(): Promise<ServiceStatus> {
  const r = await fetch(`${BASE}/status`);
  if (!r.ok) throw new Error(`status ${r.status}`);
  return r.json();
}

export async function getQR(): Promise<{ qr: string } | null> {
  const r = await fetch(`${BASE}/qr`);
  if (!r.ok) return null;
  return r.json();
}

export async function getGroups(): Promise<GroupsResponse> {
  const r = await fetch(`${BASE}/groups`);
  if (!r.ok) throw new Error(`groups ${r.status}`);
  return r.json();
}

export async function getUnread(groupId: string, clear = false) {
  const u = new URL(`${BASE}/groups/${groupId}/unread`);
  if (clear) u.searchParams.set("clear", "true");
  const r = await fetch(u);
  if (!r.ok) throw new Error(`unread ${r.status}`);
  return r.json() as Promise<{ messages: Array<{ author?: string; body: string; timestamp: number }> }>;
}

export async function summarize(
  groupId: string,
  opts?: { clearAfter?: boolean; model?: string; apiKey?: string }
) {
  const r = await fetch(`${BASE}/groups/${groupId}/summarize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(opts || {}),
  });
  if (!r.ok) throw new Error(`summarize ${r.status}`);
  return r.json() as Promise<{ summary: string }>;
}

export async function getRecentMessages(groupId: string, sinceHours = 24) {
  const u = new URL(`${BASE}/groups/${groupId}/messages`);
  u.searchParams.set("sinceHours", String(sinceHours));
  const r = await fetch(u);
  if (!r.ok) throw new Error(`messages ${r.status}`);
  return r.json() as Promise<{ messages: StoredMessage[] }>;
}
