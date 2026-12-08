import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { RefreshIcon } from "./Icons";
import { InlineNotice, Panel, StatusTag } from "./UiPrimitives";

export function OverviewView() {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.overview();
      setData(res);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) {
    return (
      <div className="space-y-3">
        <InlineNotice tone="error" message={`Failed to load system overview: ${error}`} />
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
        >
          <RefreshIcon className="h-3.5 w-3.5" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-36 animate-pulse rounded-xl border border-zinc-800 bg-[#11141a]" />
        ))}
      </div>
    );
  }

  if (!data) return null;

  const scheduler = (data.scheduler as Record<string, unknown> | undefined) ?? {};
  const config = (data.config as Record<string, unknown> | undefined) ?? {};
  const reservedMb = Number(scheduler.reservedMemoryMb ?? 0);
  const capMb = Number(scheduler.totalMemoryCapMb ?? 0);
  const memPct = capMb > 0 ? Math.min(100, Math.round((reservedMb / capMb) * 100)) : 0;
  const pausedHandoffs = Number(data.pausedHandoffs ?? 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-200">Runtime &amp; Host</h2>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-800/80 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
        >
          <RefreshIcon className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel
          title="Browser Runtime"
          action={
            <StatusTag
              status={data.chromiumAvailable ? "ok" : "missing"}
              label={data.chromiumAvailable ? "Available" : "Missing"}
            />
          }
        >
          <dl className="space-y-2 text-xs">
            <div>
              <dt className="text-zinc-500">Chromium binary path</dt>
              <dd className="mt-0.5 break-all font-mono text-zinc-200">
                {String(data.chromiumPath ?? "—")}
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500">Node.js</dt>
              <dd className="mt-0.5 font-mono text-zinc-200">{String(data.node ?? "—")}</dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Scheduler">
          <div className="space-y-3 text-xs tabular-nums">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-zinc-500">Concurrency</div>
                <div className="mt-0.5 text-base font-semibold text-zinc-100">
                  {String(scheduler.running ?? 0)} / {String(scheduler.maxConcurrent ?? 0)}
                </div>
              </div>
              <div>
                <div className="text-zinc-500">Queued</div>
                <div className="mt-0.5 text-base font-semibold text-zinc-100">
                  {String(scheduler.queued ?? 0)}
                </div>
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-zinc-400">
                <span>Memory reserved</span>
                <span className="font-mono">
                  {reservedMb} / {capMb} MB ({memPct}%)
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className={`h-full rounded-full transition-all ${
                    memPct > 85 ? "bg-amber-500" : "bg-sky-500"
                  }`}
                  style={{ width: `${memPct}%` }}
                />
              </div>
            </div>
          </div>
        </Panel>

        <Panel title="Fleet Summary">
          <dl className="grid grid-cols-3 gap-3 text-xs tabular-nums">
            <div>
              <dt className="text-zinc-500">Slots</dt>
              <dd className="mt-0.5 text-base font-semibold text-zinc-100">
                {String(data.slotCount ?? 0)}
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500">Total Runs</dt>
              <dd className="mt-0.5 text-base font-semibold text-zinc-100">
                {String(data.totalRuns ?? 0)}
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500">Handoffs</dt>
              <dd className="mt-0.5">
                <StatusTag
                  status={pausedHandoffs > 0 ? "challenge_required" : "idle"}
                  label={String(pausedHandoffs)}
                />
              </dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Host Configuration">
          <dl className="space-y-2 text-xs">
            <div>
              <dt className="text-zinc-500">Port</dt>
              <dd className="font-mono text-zinc-200 tabular-nums">{String(config.port ?? "—")}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Data directory</dt>
              <dd className="break-all font-mono text-zinc-300">{String(config.dataDir ?? "—")}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Temp directory</dt>
              <dd className="break-all font-mono text-zinc-300">{String(config.tmpDir ?? "—")}</dd>
            </div>
          </dl>
        </Panel>
      </div>
    </div>
  );
}
