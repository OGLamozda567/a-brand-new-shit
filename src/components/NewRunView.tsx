import { useEffect, useState } from "react";
import { api, type Slot } from "../lib/api";
import { PlayIcon } from "./Icons";
import { formatAddress, formatProxyHost, InlineNotice, Panel, StatusTag } from "./UiPrimitives";

const SCENARIOS = [
  { id: "ok", label: "ok", hint: "Standard healthy navigation pass" },
  { id: "turnstile_challenge", label: "turnstile_challenge", hint: "Simulates manual challenge handoff" },
  { id: "service_down", label: "service_down", hint: "Simulates upstream unavailability" },
  { id: "account_locked", label: "account_locked", hint: "Simulates locked account response" },
] as const;

export function NewRunView({
  initialSlotId,
  onCreated,
}: {
  initialSlotId?: string | null;
  onCreated: (runId: string) => void;
}) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [slotId, setSlotId] = useState(initialSlotId ?? "");
  const [runMode, setRunMode] = useState<"scenario" | "url">("url");
  const [scenario, setScenario] = useState("ok");
  const [targetUrl, setTargetUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoadingSlots(true);
    api
      .slots()
      .then((list) => {
        setSlots(list);
        if (initialSlotId && list.some((s) => s.id === initialSlotId)) {
          setSlotId(initialSlotId);
        } else if (list[0]) {
          setSlotId((prev) => prev || list[0].id);
        }
      })
      .catch((e) => setError((e as Error).message))
      .finally(() => setLoadingSlots(false));
  }, [initialSlotId]);

  const selectedSlot = slots.find((s) => s.id === slotId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotId) {
      setError("Please select a browser slot first.");
      return;
    }
    if (runMode === "url" && !targetUrl.trim()) {
      setError("Enter a valid http:// or https:// target URL.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const body: Record<string, unknown> = { slotId };
      if (runMode === "url") {
        body.targetUrl = targetUrl.trim();
      } else {
        body.scenario = scenario;
      }
      const created = await api.createRun(body);
      onCreated(created.id);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <Panel title="Start New Run">
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && <InlineNotice tone="error" message={error} onDismiss={() => setError("")} />}

          {/* Slot Picker */}
          <div className="space-y-2">
            <label htmlFor="new-run-slot" className="block text-xs font-medium text-zinc-300">
              Target Slot
            </label>
            <select
              id="new-run-slot"
              value={slotId}
              disabled={loadingSlots || slots.length === 0}
              onChange={(e) => setSlotId(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] px-3 py-2.5 text-sm text-zinc-100 focus:border-amber-500/70 focus:outline-none disabled:opacity-50"
            >
              {slots.length === 0 ? (
                <option value="">{loadingSlots ? "Loading slots…" : "No slots available"}</option>
              ) : (
                slots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name || s.id} ({s.id})
                  </option>
                ))
              )}
            </select>

            {selectedSlot && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-[#0b0d12] px-3 py-2 text-xs text-zinc-400">
                <div className="flex flex-wrap items-center gap-2 font-mono">
                  <span>Proxy: {formatProxyHost(selectedSlot.proxy)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Wallet: {formatAddress(selectedSlot.expectedAddress)}</span>
                </div>
                <StatusTag status={selectedSlot.status} />
              </div>
            )}
          </div>

          {/* Clear Mode Switch */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-zinc-300">Run Target</span>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0b0d12] p-1">
              <button
                type="button"
                onClick={() => setRunMode("url")}
                className={`rounded-md py-2 text-xs font-medium transition-colors ${
                  runMode === "url"
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Target URL
              </button>
              <button
                type="button"
                onClick={() => setRunMode("scenario")}
                className={`rounded-md py-2 text-xs font-medium transition-colors ${
                  runMode === "scenario"
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Harness Scenario
              </button>
            </div>
          </div>

          {runMode === "url" ? (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-300">URL (http / https)</span>
              <input
                type="url"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] px-3 py-2.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-amber-500/70 focus:outline-none"
              />
            </label>
          ) : (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-300">Harness Scenario</span>
              <select
                value={scenario}
                onChange={(e) => setScenario(e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] px-3 py-2.5 text-sm text-zinc-100 focus:border-amber-500/70 focus:outline-none"
              >
                {SCENARIOS.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.label} — {sc.hint}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="flex items-center justify-end border-t border-zinc-800/80 pt-4">
            <button
              type="submit"
              disabled={submitting || !slotId}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
            >
              <PlayIcon className="h-4 w-4" />
              <span>{submitting ? "Starting…" : "Start Run"}</span>
            </button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
