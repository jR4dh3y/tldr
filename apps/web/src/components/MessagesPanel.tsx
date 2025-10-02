import { useEffect, useState } from "react";
import type { Group } from "../lib/api";
import { getRecentMessages, type StoredMessage } from "../lib/api";

export function MessagesPanel({ group }: { group: Group | null }) {
  const [messages, setMessages] = useState<StoredMessage[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    (async () => {
      if (!group) return setMessages([]);
      setLoading(true);
      try {
        const r = await getRecentMessages(group.id, 24);
        setMessages(r.messages);
      } catch {
        setMessages([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [group?.id]);

  if (!group) return <div className="text-sm text-muted-foreground">Select a group to view messages.</div>;
  if (loading) return <div className="text-sm text-muted-foreground">Loading messages…</div>;

  return (
    <div className="card p-3 h-[420px] overflow-auto">
      {messages.length === 0 && (
        <div className="text-sm text-muted-foreground">No messages in the last 24 hours.</div>
      )}
      <ul className="space-y-2">
        {messages.map((m, i) => (
          <li key={i} className="text-sm leading-snug">
            <span className="text-muted-foreground">{new Date(m.timestamp).toLocaleString()} — </span>
            <span className={m.fromMe ? "font-medium text-primary" : "font-medium"}>{m.author || "Someone"}</span>
            <span>: {m.body}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
