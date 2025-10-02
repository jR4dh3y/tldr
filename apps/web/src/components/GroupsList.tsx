import type { Group } from "../lib/api";

type Props = {
  groups: Group[];
  selectedId?: string;
  onSelect: (g: Group) => void;
};

export function GroupsList({ groups, selectedId, onSelect }: Props) {
  return (
  <ul className="w-full max-h-[420px] overflow-auto divide-y rounded-lg border bg-white no-scrollbar">
      {groups.map((g) => (
        <li
          key={g.id}
          className={`p-2 cursor-pointer transition-colors hover:bg-neutral-50 ${selectedId === g.id ? "bg-neutral-100" : ""}`}
          onClick={() => onSelect(g)}
        >
          <div className="flex items-center justify-between">
            <span className="font-medium truncate pr-2">{g.name}</span>
            <span className="text-xs text-muted-foreground">last 24h: {g.unread}</span>
          </div>
        </li>
      ))}
      {!groups.length && <li className="p-2 text-sm text-muted-foreground">No groups found. Try Refresh.</li>}
    </ul>
  );
}
