import type { Group } from "../lib/api";
import { LoginSection } from "./LoginSection";
import { GroupsList } from "./GroupsList";

type Props = {
  loggedIn: boolean;
  qr: string | null;
  serviceError: string | null;
  groups: Group[];
  selectedId?: string;
  onSelect: (g: Group) => void;
  onRefresh: () => void;
};

export function Sidebar({ loggedIn, qr, serviceError, groups, selectedId, onSelect, onRefresh }: Props) {
  return (
    <aside className="h-full w-full border-r bg-white/95 backdrop-blur app-drag">
      <div className="h-full flex flex-col">
        <div className="px-4 py-3 flex items-center justify-between border-b app-drag">
          <div className="font-semibold flex items-center gap-2">
            <span>TL;DR</span>
            <span className={`inline-block h-2.5 w-2.5 rounded-full ${loggedIn ? "bg-green-500" : "bg-yellow-500"}`} />
          </div>
        </div>

        <div className="p-4 flex-1 min-h-0 flex flex-col gap-4 app-no-drag">
          <div className="card">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold">Status</h2>
              <span className={`inline-block h-2.5 w-2.5 rounded-full ${loggedIn ? "bg-green-500" : "bg-yellow-500"}`} />
            </div>
            <LoginSection loggedIn={loggedIn} qr={qr} serviceError={serviceError} />
          </div>

          <div className="card flex-1 min-h-0 flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold">Groups</h2>
              <button className="btn text-xs" onClick={onRefresh}>Refresh</button>
            </div>
            <div className="min-h-0 flex-1">
              <GroupsList groups={groups} selectedId={selectedId} onSelect={onSelect} />
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
