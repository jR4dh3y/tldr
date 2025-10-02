import { useEffect, useMemo, useState } from "react";

type Props = {
  apiKey: string;
  model: string;
  onApiKeyChange: (k: string) => void;
  onModelChange: (m: string) => void;
};

const LS_KEY = "openrouter_api_key";
const LS_MODEL = "openrouter_model";

export function SettingsCard({ apiKey, model, onApiKeyChange, onModelChange }: Props) {
  const [showKey, setShowKey] = useState(false);

  // Load from localStorage on first mount if state is empty
  useEffect(() => {
    try {
      if (!apiKey) {
        const k = localStorage.getItem(LS_KEY);
        if (k) onApiKeyChange(k);
      }
      if (!model) {
        const m = localStorage.getItem(LS_MODEL);
        if (m) onModelChange(m);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist when values change
  useEffect(() => {
    try {
      if (apiKey) localStorage.setItem(LS_KEY, apiKey);
      else localStorage.removeItem(LS_KEY);
    } catch {}
  }, [apiKey]);
  useEffect(() => {
    try {
      if (model) localStorage.setItem(LS_MODEL, model);
      else localStorage.removeItem(LS_MODEL);
    } catch {}
  }, [model]);

  const masked = useMemo(() => (apiKey ? apiKey.replace(/.(?=.{4})/g, "•") : ""), [apiKey]);

  function clearAll() {
    try {
      localStorage.removeItem(LS_KEY);
      localStorage.removeItem(LS_MODEL);
    } catch {}
    onApiKeyChange("");
    onModelChange("");
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="text-sm font-medium">OpenRouter API Key</label>
          <div className="flex items-center gap-2">
            <input
              className="input w-full"
              type={showKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => onApiKeyChange(e.target.value)}
              autoComplete="off"
            />
            <button className="btn" onClick={() => setShowKey((s) => !s)}>{showKey ? "Hide" : "Show"}</button>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium">Model</label>
          <input
            className="input w-full"
            placeholder="x-ai/grok-4-fast:free"
            value={model}
            onChange={(e) => onModelChange(e.target.value)}
          />
          </div>
      </div>

      <div className="flex gap-2">
        <button className="btn" onClick={clearAll}>Clear</button>
      </div>
    </div>
  );
}
