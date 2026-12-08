import { useCallback, useEffect, useState } from "react";
import { api, type Slot } from "../lib/api";
import { PlusIcon, RefreshIcon, XIcon } from "./Icons";
import {
  ConfirmActionButton,
  formatAddress,
  formatBytes,
  formatProxyHost,
  formatTimestamp,
  InlineNotice,
  Panel,
  StatusTag,
} from "./UiPrimitives";

const EMPTY_FORM = {
  id: "",
  name: "",
  proxy: "",
  expectedAddress: "",
  locale: "en-US",
  timezone: "UTC",
};

export function SlotsView({
  onLaunchRunForSlot,
}: {
  onLaunchRunForSlot: (slotId: string) => void;
}) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<{ tone: "info" | "success" | "error"; text: string } | null>(null);
  const [preflightBusyId, setPreflightBusyId] = useState<string | null>(null);
  const [preflightResult, setPreflightResult] = useState<{
    slotId: string;
    data: Record<string, unknown>;
  } | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.slots();
      setSlots(list);
    } catch (e) {
      setNotice({ tone: "error", text: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setNotice(null);
    try {
      await api.createSlot(form);
      setNotice({ tone: "success", text: `Slot "${form.name || form.id}" created.` });
      setForm(EMPTY_FORM);
      setShowCreate(false);
      await refresh();
    } catch (err) {
      setNotice({ tone: "error", text: (err as Error).message });
    } finally {
      setCreating(false);
    }
  };

  const runPreflight = async (slotId: string) => {
    setPreflightBusyId(slotId);
    setNotice(null);
    try {
      const res = await api.preflight(slotId);
      setPreflightResult({ slotId, data: res });
    } catch (err) {
      setNotice({ tone: "error", text: `Preflight failed: ${(err as Error).message}` });
    } finally {
      setPreflightBusyId(null);
    }
  };

  const handleWipe = async (slotId: string) => {
    setNotice(null);
    try {
      await api.wipeSlot(slotId);
      setNotice({ tone: "success", text: `Wiped storage for slot ${slotId}.` });
      await refresh();
    } catch (err) {
      setNotice({ tone: "error", text: (err as Error).message });
    }
  };

  const handleDelete = async (slotId: string) => {
    setNotice(null);
    try {
      await api.deleteSlot(slotId);
      setNotice({ tone: "success", text: `Deleted slot ${slotId}.` });
      if (preflightResult?.slotId === slotId) setPreflightResult(null);
      await refresh();
    } catch (err) {
      setNotice({ tone: "error", text: (err as Error).message });
    }
  };

  return (
    <div className="space-y-5">
      {notice && (
        <InlineNotice
          tone={notice.tone}
          message={notice.text}
          onDismiss={() => setNotice(null)}
        />
      )}

      {/* Collapsible Create Slot Form */}
      {showCreate && (
        <Panel
          title="Create Browser Slot"
          action={
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
              aria-label="Close create slot form"
            >
              <XIcon className="h-4 w-4" />
            </button>
          }
        >
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1 text-xs text-zinc-400">
                <span>Slot ID</span>
                <input
                  required
                  value={form.id}
                  onChange={(e) => setForm({ ...form, id: e.target.value })}
                  placeholder="slot-01"
                  className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-amber-500/70 focus:outline-none"
                />
              </label>
              <label className="space-y-1 text-xs text-zinc-400">
                <span>Display Name</span>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Primary Profile"
                  className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-amber-500/70 focus:outline-none"
                />
              </label>
              <label className="space-y-1 text-xs text-zinc-400">
                <span>Proxy (host:port:user:pass)</span>
                <input
                  value={form.proxy}
                  onChange={(e) => setForm({ ...form, proxy: e.target.value })}
                  placeholder="host:port:user:pass"
                  className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-amber-500/70 focus:outline-none"
                />
              </label>
              <label className="space-y-1 text-xs text-zinc-400">
                <span>Expected Wallet Address</span>
                <input
                  value={form.expectedAddress}
                  onChange={(e) => setForm({ ...form, expectedAddress: e.target.value })}
                  placeholder="0x..."
                  className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-amber-500/70 focus:outline-none"
                />
              </label>
              <label className="space-y-1 text-xs text-zinc-400">
                <span>Locale</span>
                <input
                  value={form.locale}
                  onChange={(e) => setForm({ ...form, locale: e.target.value })}
                  placeholder="en-US"
                  className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-amber-500/70 focus:outline-none"
                />
              </label>
              <label className="space-y-1 text-xs text-zinc-400">
                <span>Timezone</span>
                <input
                  value={form.timezone}
                  onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                  placeholder="UTC"
                  className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-amber-500/70 focus:outline-none"
                />
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={creating}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
              >
                {creating ? "Creating…" : "Create Slot"}
              </button>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-700"
              >
                Cancel
              </button>
            </div>
          </form>
        </Panel>
      )}

      {/* Slots List */}
      <Panel
        title={`Browser Slots (${slots.length})`}
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refresh()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-800/70 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            {!showCreate && (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 whitespace-nowrap hover:bg-amber-400"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                <span>Create Slot</span>
              </button>
            )}
          </div>
        }
      >
        {loading && slots.length === 0 ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-zinc-800/40" />
            ))}
          </div>
        ) : slots.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-800 px-4 py-10 text-center">
            <p className="text-sm text-zinc-300">No browser slots configured yet.</p>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="mt-3 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
            >
              Create First Slot
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-800 text-xs font-medium text-zinc-400">
                  <tr>
                    <th className="py-2.5 pr-4">Slot</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Proxy / Egress</th>
                    <th className="py-2.5 pr-4">Wallet</th>
                    <th className="py-2.5 pr-4 text-right">Storage</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {slots.map((s) => (
                    <tr key={s.id} className="hover:bg-zinc-900/50">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-zinc-100">{s.name || s.id}</div>
                        <div className="font-mono text-xs text-zinc-400">{s.id}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <StatusTag status={s.status} />
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-mono text-xs text-zinc-200">{formatProxyHost(s.proxy)}</div>
                        <div className="font-mono text-xs text-zinc-500">
                          {s.lastEgressIp ? `IP ${s.lastEgressIp}` : s.lastRunAt ? `Last ${formatTimestamp(s.lastRunAt)}` : "—"}
                        </div>
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-zinc-300">
                        {formatAddress(s.expectedAddress)}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-xs text-zinc-300 tabular-nums">
                        {formatBytes(s.storageBytes)}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onLaunchRunForSlot(s.id)}
                            className="rounded-md border border-zinc-700/80 bg-zinc-800/80 px-2.5 py-1 text-xs font-medium text-zinc-100 whitespace-nowrap hover:bg-zinc-700"
                          >
                            Run
                          </button>
                          <button
                            type="button"
                            disabled={preflightBusyId === s.id}
                            onClick={() => void runPreflight(s.id)}
                            className="rounded-md border border-zinc-700/80 bg-zinc-800/80 px-2.5 py-1 text-xs font-medium text-zinc-200 whitespace-nowrap hover:bg-zinc-700 disabled:opacity-50"
                          >
                            {preflightBusyId === s.id ? "Checking…" : "Preflight"}
                          </button>
                          <ConfirmActionButton
                            label="Wipe"
                            confirmLabel="Wipe Data"
                            onConfirm={() => handleWipe(s.id)}
                          />
                          <ConfirmActionButton
                            label="Delete"
                            confirmLabel="Delete"
                            tone="danger"
                            onConfirm={() => handleDelete(s.id)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-3 md:hidden">
              {slots.map((s) => (
                <div
                  key={s.id}
                  className="space-y-3 rounded-xl border border-zinc-800/90 bg-[#0c0e13] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-zinc-100">{s.name || s.id}</div>
                      <div className="truncate font-mono text-xs text-zinc-400">{s.id}</div>
                    </div>
                    <StatusTag status={s.status} />
                  </div>

                  <dl className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                    <div>
                      <dt className="text-zinc-500">Proxy</dt>
                      <dd className="truncate font-mono text-zinc-300">{formatProxyHost(s.proxy)}</dd>
                    </div>
                    <div>
                      <dt className="text-zinc-500">Wallet</dt>
                      <dd className="font-mono text-zinc-300">{formatAddress(s.expectedAddress)}</dd>
                    </div>
                    <div>
                      <dt className="text-zinc-500">Egress IP</dt>
                      <dd className="font-mono text-zinc-300">{s.lastEgressIp || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-zinc-500">Storage</dt>
                      <dd className="font-mono text-zinc-300">{formatBytes(s.storageBytes)}</dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center gap-1.5 border-t border-zinc-800/80 pt-2.5">
                    <button
                      type="button"
                      onClick={() => onLaunchRunForSlot(s.id)}
                      className="rounded-md bg-amber-500 px-2.5 py-1 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                    >
                      Run
                    </button>
                    <button
                      type="button"
                      disabled={preflightBusyId === s.id}
                      onClick={() => void runPreflight(s.id)}
                      className="rounded-md border border-zinc-700/80 bg-zinc-800/80 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-700 disabled:opacity-50"
                    >
                      {preflightBusyId === s.id ? "Checking…" : "Preflight"}
                    </button>
                    <ConfirmActionButton
                      label="Wipe"
                      confirmLabel="Wipe Data"
                      onConfirm={() => handleWipe(s.id)}
                    />
                    <ConfirmActionButton
                      label="Delete"
                      confirmLabel="Delete"
                      tone="danger"
                      onConfirm={() => handleDelete(s.id)}
                    />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </Panel>

      {/* Preflight Result */}
      {preflightResult && (
        <Panel
          title={`Preflight Result · ${preflightResult.slotId}`}
          action={
            <button
              type="button"
              onClick={() => setPreflightResult(null)}
              className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
              aria-label="Close preflight result"
            >
              <XIcon className="h-4 w-4" />
            </button>
          }
        >
          <pre className="max-h-72 overflow-auto rounded-lg border border-zinc-800/80 bg-[#080a0d] p-3 font-mono text-xs text-zinc-300">
            {JSON.stringify(preflightResult.data, null, 2)}
          </pre>
        </Panel>
      )}
    </div>
  );
}
