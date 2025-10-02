type Props = {
  canSummarize: boolean;
  loading: boolean;
  summary: string;
  serviceError: string | null;
  onRefresh: () => void;
  onSummarize: () => void;
  disabled?: boolean;
  currentModel?: string;
};

export function SummaryPanel({ canSummarize, loading, summary, serviceError, onRefresh, onSummarize, disabled, currentModel }: Props) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-center">
        <button className="btn" onClick={onRefresh}>Refresh</button>
        <button
          className="btn-primary"
          disabled={disabled || !canSummarize || loading}
          onClick={onSummarize}
        >
          {loading ? "Summarizing…" : "Summarize last 24h"}
        </button>
        <div className="text-xs text-muted-foreground">
          Model: {currentModel ? <span className="font-medium">{currentModel}</span> : <span className="italic">not set</span>}
        </div>
      </div>
      <div className="card">
        <h3 className="text-sm font-semibold mb-2">Summary</h3>
        {summary ? (
          <div className="text-sm whitespace-pre-wrap break-words leading-snug">{summary}</div>
        ) : (
          <div className="text-sm text-muted-foreground">No summary yet.</div>
        )}
      </div>
      {serviceError && <p className="text-sm text-red-600">{serviceError}</p>}
    </div>
  );
}
