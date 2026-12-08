import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type Run } from "../lib/api";
import {
  ArrowLeftIcon,
  CameraIcon,
  CheckIcon,
  CrosshairIcon,
  RefreshIcon,
  SearchIcon,
} from "./Icons";
import {
  formatAddress,
  formatTimestamp,
  InlineNotice,
  isActiveRunStatus,
  isAttentionStatus,
  Panel,
  StatusTag,
} from "./UiPrimitives";

type RunFilter = "all" | "active" | "challenge" | "finished";

function runPriority(status: string): number {
  const s = status.toLowerCase();
  if (s === "challenge_required" || s === "paused") return 0;
  if (s === "running") return 1;
  if (s === "queued") return 2;
  return 3;
}

export function RunsWorkspace({
  runs,
  runsLoading,
  runsError,
  selectedRunId,
  onSelectRun,
  onRefreshRuns,
  onGoNewRun,
}: {
  runs: Run[];
  runsLoading: boolean;
  runsError: string;
  selectedRunId: string | null;
  onSelectRun: (id: string | null) => void;
  onRefreshRuns: () => Promise<void>;
  onGoNewRun: () => void;
}) {
  const [filter, setFilter] = useState<RunFilter>("all");
  const [query, setQuery] = useState("");
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  const [detail, setDetail] = useState<Run | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [notice, setNotice] = useState<{ tone: "info" | "success" | "error"; text: string } | null>(null);

  const [shot, setShot] = useState<string | null>(null);
  const [shotLoading, setShotLoading] = useState(false);
  const [autoShot, setAutoShot] = useState(false);
  const [hoverCoords, setHoverCoords] = useState<{ x: number; y: number } | null>(null);
  const [lastClickMarker, setLastClickMarker] = useState<{
    pctX: number;
    pctY: number;
    x: number;
    y: number;
  } | null>(null);
  const [handoffBusy, setHandoffBusy] = useState(false);
  const [logFilter, setLogFilter] = useState<"all" | "issues">("all");

  const sortedRuns = useMemo(() => {
    return [...runs].sort((a, b) => {
      const pa = runPriority(a.status);
      const pb = runPriority(b.status);
      if (pa !== pb) return pa - pb;
      const ta = a.startedAt ? Date.parse(a.startedAt) : 0;
      const tb = b.startedAt ? Date.parse(b.startedAt) : 0;
      return tb - ta;
    });
  }, [runs]);

  const activeRuns = useMemo(
    () => sortedRuns.filter((r) => isActiveRunStatus(r.status)),
    [sortedRuns],
  );

  const filteredRuns = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortedRuns.filter((r) => {
      const s = r.status.toLowerCase();
      if (filter === "active" && !isActiveRunStatus(s)) return false;
      if (filter === "challenge" && !isAttentionStatus(s)) return false;
      if (filter === "finished" && isActiveRunStatus(s)) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.slotName.toLowerCase().includes(q) ||
        r.slotId.toLowerCase().includes(q) ||
        (r.targetUrl ?? "").toLowerCase().includes(q)
      );
    });
  }, [sortedRuns, filter, query]);

  const activeSelectedId = selectedRunId ?? sortedRuns[0]?.id ?? null;

  const loadDetail = useCallback(async (id: string, silent = false) => {
    if (!silent) setDetailLoading(true);
    try {
      const fresh = await api.run(id);
      setDetail(fresh);
    } catch (e) {
      if (!silent) {
        setNotice({ tone: "error", text: (e as Error).message });
      }
    } finally {
      if (!silent) setDetailLoading(false);
    }
  }, []);

  const fetchScreenshot = useCallback(async (id: string, silent = false) => {
    if (!silent) setShotLoading(true);
    try {
      const res = await api.screenshot(id);
      setShot(`data:image/png;base64,${res.data}`);
    } catch (e) {
      if (!silent) {
        setNotice({ tone: "error", text: `Screenshot failed: ${(e as Error).message}` });
      }
    } finally {
      if (!silent) setShotLoading(false);
    }
  }, []);

  // Load detail when selected run changes
  useEffect(() => {
    setShot(null);
    setLastClickMarker(null);
    setHoverCoords(null);
    setNotice(null);
    if (!activeSelectedId) {
      setDetail(null);
      return;
    }
    void loadDetail(activeSelectedId, false);
  }, [activeSelectedId, loadDetail]);

  // Keep selected run detail synced with the 4s list polling
  useEffect(() => {
    if (!activeSelectedId) return;
    const summary = runs.find((r) => r.id === activeSelectedId);
    if (!summary) return;
    if (isActiveRunStatus(summary.status)) {
      void loadDetail(activeSelectedId, true);
    }
  }, [runs, activeSelectedId, loadDetail]);

  // Optional live screenshot refresh when enabled by operator
  useEffect(() => {
    if (!autoShot || !activeSelectedId) return;
    const timer = setInterval(() => {
      void fetchScreenshot(activeSelectedId, true);
    }, 4000);
    return () => clearInterval(timer);
  }, [autoShot, activeSelectedId, fetchScreenshot]);

  const selectRun = (id: string) => {
    onSelectRun(id);
    setMobileDetailOpen(true);
  };

  const handleHandoff = async (id: string) => {
    setHandoffBusy(true);
    setNotice(null);
    try {
      const res = await api.handoff(id);
      setNotice({ tone: "success", text: res.message || "Run resumed." });
      await Promise.all([loadDetail(id, true), onRefreshRuns()]);
    } catch (e) {
      setNotice({ tone: "error", text: (e as Error).message });
    } finally {
      setHandoffBusy(false);
    }
  };

  const computeImageCoords = (e: React.MouseEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    const rect = img.getBoundingClientRect();
    const scaleX = img.naturalWidth > 0 ? img.naturalWidth / rect.width : 1;
    const scaleY = img.naturalHeight > 0 ? img.naturalHeight / rect.height : 1;
    const x = Math.max(0, Math.round((e.clientX - rect.left) * scaleX));
    const y = Math.max(0, Math.round((e.clientY - rect.top) * scaleY));
    const pctX = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * 100 : 0;
    const pctY = rect.height > 0 ? ((e.clientY - rect.top) / rect.height) * 100 : 0;
    return { x, y, pctX, pctY };
  };

  const handleScreenshotClick = async (e: React.MouseEvent<HTMLImageElement>) => {
    if (!detail) return;
    const { x, y, pctX, pctY } = computeImageCoords(e);
    setLastClickMarker({ pctX, pctY, x, y });
    try {
      await api.click(detail.id, x, y);
      setNotice({ tone: "info", text: `Clicked viewport at (${x}, ${y})` });
      setTimeout(() => {
        void fetchScreenshot(detail.id, true);
      }, 600);
    } catch (err) {
      setNotice({ tone: "error", text: `Click failed: ${(err as Error).message}` });
    }
  };

  const displayedLogs = useMemo(() => {
    const logs = detail?.logs ?? [];
    if (logFilter === "issues") {
      return logs.filter((l) => l.level === "error" || l.level === "warn");
    }
    return logs;
  }, [detail, logFilter]);

  const canInteractViewport =
    detail != null &&
    (isAttentionStatus(detail.status) || detail.status.toLowerCase() === "running");

  return (
    <div className="space-y-5">
      {runsError && <InlineNotice tone="error" message={`Runs fetch failed: ${runsError}`} />}

      {/* Priority Spotlight: Active & Challenge Runs */}
      {activeRuns.length > 0 && (
        <section aria-label="Active and attention-required runs" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-zinc-100">
              Active &amp; Attention ({activeRuns.length})
            </h2>
            <span className="text-xs text-zinc-400">Sorted by priority</span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {activeRuns.map((run) => {
              const isSelected = run.id === activeSelectedId;
              const needsAttention = isAttentionStatus(run.status);
              return (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => selectRun(run.id)}
                  className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    isSelected
                      ? "border-amber-500/70 bg-amber-950/20"
                      : needsAttention
                        ? "border-amber-700/50 bg-[#151821] hover:border-amber-500/60"
                        : "border-zinc-800 bg-[#11141a] hover:border-zinc-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-zinc-100">
                        {run.slotName || run.slotId}
                      </div>
                      <div className="truncate font-mono text-xs text-zinc-400">{run.id}</div>
                    </div>
                    <StatusTag status={run.status} />
                  </div>

                  <div className="truncate text-xs text-zinc-400">
                    {run.targetUrl || run.mode || "No target URL"}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-2 text-xs text-zinc-400 tabular-nums">
                    <span>
                      {run.challengeKind ? `Challenge: ${run.challengeKind}` : `Mode: ${run.mode}`}
                    </span>
                    <span className="font-medium text-amber-400">
                      {needsAttention ? "Inspect & Resume" : "Inspect"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Split Workspace: List + Inspector */}
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left: Run Queue & History */}
        <div className={`lg:col-span-5 ${mobileDetailOpen ? "hidden lg:block" : "block"}`}>
          <Panel
            title={`All Runs (${runs.length})`}
            action={
              <button
                type="button"
                onClick={() => void onRefreshRuns()}
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700/80 bg-zinc-800/70 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                <span>Refresh</span>
              </button>
            }
          >
            <div className="space-y-3">
              {/* Filter Tabs & Search */}
              <div className="flex flex-wrap gap-1 rounded-lg bg-[#0b0d12] p-1">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "active", label: "Active" },
                    { id: "challenge", label: "Challenge" },
                    { id: "finished", label: "Finished" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                      filter === tab.id
                        ? "bg-zinc-800 text-zinc-100"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter by run ID, slot, or URL…"
                  className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] py-2 pr-3 pl-8 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/70 focus:outline-none"
                />
              </div>

              {/* List */}
              {runsLoading && runs.length === 0 ? (
                <div className="space-y-2 py-2">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-16 animate-pulse rounded-lg bg-zinc-800/40" />
                  ))}
                </div>
              ) : filteredRuns.length === 0 ? (
                <div className="rounded-lg border border-dashed border-zinc-800 px-4 py-8 text-center">
                  <p className="text-sm text-zinc-300">
                    {runs.length === 0 ? "No runs recorded yet." : "No runs match this filter."}
                  </p>
                  {runs.length === 0 && (
                    <button
                      type="button"
                      onClick={onGoNewRun}
                      className="mt-3 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                    >
                      Start First Run
                    </button>
                  )}
                </div>
              ) : (
                <div className="max-h-[34rem] divide-y divide-zinc-800/80 overflow-y-auto rounded-lg border border-zinc-800/80 bg-[#0c0e13]">
                  {filteredRuns.map((r) => {
                    const selected = r.id === activeSelectedId;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => selectRun(r.id)}
                        className={`flex w-full flex-col gap-1.5 px-3.5 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                          selected ? "bg-zinc-800/70" : "hover:bg-zinc-900/80"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium text-zinc-100">
                            {r.slotName || r.slotId}
                          </span>
                          <StatusTag status={r.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400 tabular-nums">
                          <span className="font-mono text-zinc-300">{r.id}</span>
                          {r.challengeKind && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-amber-300">{r.challengeKind}</span>
                            </>
                          )}
                          {r.rssMbEstimate != null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{r.rssMbEstimate} MB</span>
                            </>
                          )}
                          {r.startedAt && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{formatTimestamp(r.startedAt)}</span>
                            </>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </Panel>
        </div>

        {/* Right: Run Inspector */}
        <div className={`lg:col-span-7 ${mobileDetailOpen ? "block" : "hidden lg:block"}`}>
          {mobileDetailOpen && (
            <button
              type="button"
              onClick={() => setMobileDetailOpen(false)}
              className="mb-3 inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#11141a] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 lg:hidden"
            >
              <ArrowLeftIcon className="h-3.5 w-3.5" />
              <span>Back to runs</span>
            </button>
          )}

          {!activeSelectedId ? (
            <Panel title="Run Inspector">
              <p className="py-12 text-center text-sm text-zinc-400">
                Select a run from the list to inspect status, viewport screenshots, and logs.
              </p>
            </Panel>
          ) : detailLoading && !detail ? (
            <Panel title={`Run ${activeSelectedId}`}>
              <div className="space-y-3 py-4">
                <div className="h-6 w-1/2 animate-pulse rounded bg-zinc-800/50" />
                <div className="h-24 animate-pulse rounded bg-zinc-800/40" />
                <div className="h-40 animate-pulse rounded bg-zinc-800/30" />
              </div>
            </Panel>
          ) : detail ? (
            <Panel
              title={`${detail.slotName || detail.slotId} · ${detail.id}`}
              action={<StatusTag status={detail.status} />}
            >
              <div className="space-y-5">
                {notice && (
                  <InlineNotice
                    tone={notice.tone}
                    message={notice.text}
                    onDismiss={() => setNotice(null)}
                  />
                )}

                {/* Run Metadata Grid */}
                <div className="space-y-2.5">
                  <div className="break-all rounded-lg border border-zinc-800/80 bg-[#0b0d12] px-3 py-2 font-mono text-xs text-zinc-300">
                    {detail.targetUrl || `Harness scenario: ${detail.mode}`}
                  </div>

                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3 tabular-nums">
                    <div>
                      <dt className="text-zinc-500">Wallet</dt>
                      <dd className={detail.walletVerified ? "font-medium text-emerald-300" : "font-medium text-amber-300"}>
                        {detail.walletVerified ? "Verified" : "Unverified"}
                        {detail.walletAddressSeen ? ` (${formatAddress(detail.walletAddressSeen)})` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-zinc-500">Egress IP</dt>
                      <dd className="font-mono text-zinc-200">{detail.egressIp || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-zinc-500">Memory (RSS)</dt>
                      <dd className="text-zinc-200">
                        {detail.rssMbEstimate != null ? `${detail.rssMbEstimate} MB` : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-zinc-500">OOPIF</dt>
                      <dd className="text-zinc-200">
                        {detail.oopifDetected ? (detail.oopifClicked ? "Clicked" : "Detected") : "None"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-zinc-500">Started</dt>
                      <dd className="font-mono text-zinc-200">{formatTimestamp(detail.startedAt)}</dd>
                    </div>
                    <div>
                      <dt className="text-zinc-500">Finished</dt>
                      <dd className="font-mono text-zinc-200">{formatTimestamp(detail.finishedAt)}</dd>
                    </div>
                  </dl>

                  {(detail.challengeReason || detail.proxyDiagnostic) && (
                    <div className="space-y-1 rounded-lg border border-zinc-800/80 bg-[#0b0d12] px-3 py-2 text-xs">
                      {detail.challengeReason && (
                        <p className="text-amber-300">
                          Challenge{detail.challengeKind ? ` (${detail.challengeKind})` : ""}:{" "}
                          {detail.challengeReason}
                        </p>
                      )}
                      {detail.proxyDiagnostic && (
                        <p className="text-zinc-400">Proxy: {detail.proxyDiagnostic}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Clearly Separated View vs Action Controls */}
                <div className="flex flex-col gap-3 border-y border-zinc-800/80 py-3 sm:flex-row sm:items-center sm:justify-between">
                  {/* View Group */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-1 text-xs font-medium text-zinc-500">View</span>
                    <button
                      type="button"
                      disabled={shotLoading}
                      onClick={() => void fetchScreenshot(detail.id, false)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-800/80 px-3 py-1.5 text-xs font-medium text-zinc-100 whitespace-nowrap hover:bg-zinc-700 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-amber-400"
                    >
                      <CameraIcon className="h-3.5 w-3.5" />
                      <span>{shotLoading ? "Capturing…" : shot ? "Refresh shot" : "Screenshot"}</span>
                    </button>
                    {canInteractViewport && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = !autoShot;
                          setAutoShot(next);
                          if (next && !shot) void fetchScreenshot(detail.id, false);
                        }}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                          autoShot
                            ? "border-sky-600/70 bg-sky-950/60 text-sky-300"
                            : "border-zinc-800 bg-[#0b0d12] text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        {autoShot ? "Auto-shot: On" : "Auto-shot: Off"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void loadDetail(detail.id, false)}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#0b0d12] px-2.5 py-1.5 text-xs text-zinc-300 whitespace-nowrap hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-amber-400"
                    >
                      <RefreshIcon className="h-3.5 w-3.5" />
                      <span>Sync detail</span>
                    </button>
                  </div>

                  {/* Action Group */}
                  {isAttentionStatus(detail.status) && (
                    <div className="flex items-center gap-2">
                      <span className="mr-1 text-xs font-medium text-zinc-500 sm:hidden">Action</span>
                      <button
                        type="button"
                        disabled={handoffBusy}
                        onClick={() => void handleHandoff(detail.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 whitespace-nowrap hover:bg-amber-400 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-amber-300"
                      >
                        <CheckIcon className="h-3.5 w-3.5" />
                        <span>{handoffBusy ? "Resuming…" : "I solved it, resume"}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Screenshot Viewport */}
                {shot && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400 tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <CrosshairIcon className="h-3.5 w-3.5 text-amber-400" />
                        <span>Click screenshot to send viewport click</span>
                      </span>
                      <span className="font-mono text-zinc-300">
                        {hoverCoords ? `x:${hoverCoords.x} y:${hoverCoords.y}` : lastClickMarker ? `Last: (${lastClickMarker.x}, ${lastClickMarker.y})` : "—"}
                      </span>
                    </div>
                    <div className="relative overflow-hidden rounded-lg border border-zinc-700/80 bg-black">
                      <img
                        src={shot}
                        alt={`Viewport screenshot for run ${detail.id}`}
                        className="block w-full cursor-crosshair select-none"
                        onMouseMove={(e) => {
                          const { x, y } = computeImageCoords(e);
                          setHoverCoords({ x, y });
                        }}
                        onMouseLeave={() => setHoverCoords(null)}
                        onClick={(e) => void handleScreenshotClick(e)}
                      />
                      {lastClickMarker && (
                        <div
                          aria-hidden="true"
                          style={{
                            left: `${lastClickMarker.pctX}%`,
                            top: `${lastClickMarker.pctY}%`,
                          }}
                          className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-400 bg-amber-400/20"
                        />
                      )}
                    </div>
                  </div>
                )}

                {/* Execution Logs */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-zinc-300 tabular-nums">
                      Logs ({displayedLogs.length})
                    </h3>
                    <div className="flex gap-1 rounded-md bg-[#0b0d12] p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setLogFilter("all")}
                        className={`rounded px-2 py-0.5 ${
                          logFilter === "all" ? "bg-zinc-800 text-zinc-100" : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => setLogFilter("issues")}
                        className={`rounded px-2 py-0.5 ${
                          logFilter === "issues" ? "bg-zinc-800 text-zinc-100" : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        Warn/Err
                      </button>
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto rounded-lg border border-zinc-800/80 bg-[#080a0d] p-3 font-mono text-xs leading-relaxed">
                    {displayedLogs.length === 0 ? (
                      <p className="text-zinc-500">No log entries.</p>
                    ) : (
                      displayedLogs.map((l, idx) => (
                        <div
                          key={`${l.timestamp}-${idx}`}
                          className={`break-words ${
                            l.level === "error"
                              ? "text-red-400"
                              : l.level === "warn"
                                ? "text-amber-300"
                                : "text-zinc-300"
                          }`}
                        >
                          <span className="mr-2 text-zinc-500 tabular-nums">
                            {formatTimestamp(l.timestamp)}
                          </span>
                          <span>{l.message}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
