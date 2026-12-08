import { useCallback, useEffect, useMemo, useState } from "react";
import { DiagnosticsView } from "./components/DiagnosticsView";
import { AlertIcon, PlusIcon } from "./components/Icons";
import { NewRunView } from "./components/NewRunView";
import { OverviewView } from "./components/OverviewView";
import { RunsWorkspace } from "./components/RunsWorkspace";
import { SlotsView } from "./components/SlotsView";
import { isActiveRunStatus, isAttentionStatus } from "./components/UiPrimitives";
import { api, type Run } from "./lib/api";

type Page = "runs" | "slots" | "newrun" | "diagnostics" | "overview";

const NAV_ITEMS: { id: Exclude<Page, "newrun">; label: string }[] = [
  { id: "runs", label: "Runs" },
  { id: "slots", label: "Slots" },
  { id: "diagnostics", label: "Diagnostics" },
  { id: "overview", label: "Overview" },
];

export default function App() {
  const [page, setPage] = useState<Page>("runs");
  const [runs, setRuns] = useState<Run[]>([]);
  const [runsLoading, setRunsLoading] = useState(true);
  const [runsError, setRunsError] = useState("");
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [draftSlotId, setDraftSlotId] = useState<string | null>(null);

  const refreshRuns = useCallback(async () => {
    try {
      const list = await api.runs();
      setRuns(list);
      setRunsError("");
    } catch (e) {
      setRunsError((e as Error).message);
    } finally {
      setRunsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshRuns();
    const timer = setInterval(() => {
      void refreshRuns();
    }, 4000);
    return () => clearInterval(timer);
  }, [refreshRuns]);

  const attentionRuns = useMemo(
    () => runs.filter((r) => isAttentionStatus(r.status)),
    [runs],
  );
  const activeCount = useMemo(
    () => runs.filter((r) => isActiveRunStatus(r.status)).length,
    [runs],
  );

  const openRun = (id: string) => {
    setSelectedRunId(id);
    setPage("runs");
  };

  const openNewRun = (slotId?: string) => {
    setDraftSlotId(slotId ?? null);
    setPage("newrun");
  };

  return (
    <div className="min-h-screen bg-[#0a0c10] text-zinc-100">
      {/* Top Navigation Bar */}
      <header className="border-b border-zinc-800/90 bg-[#0d1016]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setPage("runs")}
            className="text-base font-semibold tracking-tight text-zinc-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            Browser Supervisor
          </button>

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPage(item.id)}
                  className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    active ? "text-zinc-100" : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <span>
                    {item.label}
                    {item.id === "runs" && activeCount > 0 ? ` (${activeCount})` : ""}
                  </span>
                  {active && (
                    <span className="absolute right-0 -bottom-[13px] left-0 h-0.5 bg-amber-500" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openNewRun()}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-amber-300 ${
                page === "newrun"
                  ? "bg-amber-400 text-zinc-950"
                  : "bg-amber-500 text-zinc-950 hover:bg-amber-400"
              }`}
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span>New Run</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <nav
          aria-label="Mobile navigation"
          className="flex items-center gap-1 overflow-x-auto border-t border-zinc-800/80 px-4 py-1.5 md:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPage(item.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
                }`}
              >
                {item.label}
                {item.id === "runs" && activeCount > 0 ? ` (${activeCount})` : ""}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Global Challenge Handoff Alert */}
      {attentionRuns.length > 0 && page !== "runs" && (
        <div className="border-b border-amber-700/50 bg-amber-950/40">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
            <div className="flex items-center gap-2 text-amber-200">
              <AlertIcon className="h-4 w-4 shrink-0 text-amber-400" />
              <span className="tabular-nums">
                {attentionRuns.length === 1
                  ? `Run ${attentionRuns[0].id} (${attentionRuns[0].slotName || attentionRuns[0].slotId}) requires manual handoff.`
                  : `${attentionRuns.length} runs require manual challenge handoff.`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => openRun(attentionRuns[0].id)}
              className="rounded-md bg-amber-500 px-2.5 py-1 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
            >
              Inspect Run
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-6">
        {page === "runs" && (
          <RunsWorkspace
            runs={runs}
            runsLoading={runsLoading}
            runsError={runsError}
            selectedRunId={selectedRunId}
            onSelectRun={setSelectedRunId}
            onRefreshRuns={refreshRuns}
            onGoNewRun={() => openNewRun()}
          />
        )}
        {page === "slots" && (
          <SlotsView onLaunchRunForSlot={(slotId) => openNewRun(slotId)} />
        )}
        {page === "newrun" && (
          <NewRunView
            initialSlotId={draftSlotId}
            onCreated={(runId) => {
              setSelectedRunId(runId);
              setPage("runs");
              void refreshRuns();
            }}
          />
        )}
        {page === "diagnostics" && <DiagnosticsView />}
        {page === "overview" && <OverviewView />}
      </main>
    </div>
  );
}
