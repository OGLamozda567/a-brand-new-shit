import { useEffect, useState } from "react";
import { api, type Slot } from "../lib/api";
import { formatProxyHost, InlineNotice, Panel, StatusTag } from "./UiPrimitives";

export function DiagnosticsView() {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [proxy, setProxy] = useState("");
  const [diagBusy, setDiagBusy] = useState(false);
  const [diag, setDiag] = useState<{
    ok: boolean;
    code: string;
    upstreamStatus: number | null;
    detail: string;
  } | null>(null);
  const [diagErr, setDiagErr] = useState("");

  const [slotId, setSlotId] = useState("");
  const [message, setMessage] = useState("hello supervisor");
  const [signBusy, setSignBusy] = useState(false);
  const [sign, setSign] = useState<Record<string, unknown> | null>(null);
  const [signErr, setSignErr] = useState("");

  useEffect(() => {
    api
      .slots()
      .then((list) => {
        setSlots(list);
        if (list[0]) setSlotId(list[0].id);
      })
      .catch(() => {});
  }, []);

  const runProxyDiagnose = async (e: React.FormEvent) => {
    e.preventDefault();
    setDiagBusy(true);
    setDiagErr("");
    try {
      const res = await api.diagnose(proxy.trim());
      setDiag(res);
    } catch (err) {
      setDiagErr((err as Error).message);
    } finally {
      setDiagBusy(false);
    }
  };

  const runSignTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotId) return;
    setSignBusy(true);
    setSignErr("");
    try {
      const res = await api.signTest(slotId, message);
      setSign(res);
    } catch (err) {
      setSignErr((err as Error).message);
    } finally {
      setSignBusy(false);
    }
  };

  const proxyPresets = slots.filter((s) => Boolean(s.proxy));

  return (
    <div className="grid gap-5 md:grid-cols-2">
      {/* Proxy Diagnostic */}
      <Panel title="Proxy Diagnostic">
        <form onSubmit={runProxyDiagnose} className="space-y-3.5">
          {diagErr && <InlineNotice tone="error" message={diagErr} onDismiss={() => setDiagErr("")} />}

          {proxyPresets.length > 0 && (
            <label className="block space-y-1 text-xs text-zinc-400">
              <span>Fill from slot (optional)</span>
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) setProxy(e.target.value);
                }}
                className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] px-3 py-2 text-xs text-zinc-200 focus:border-amber-500/70 focus:outline-none"
              >
                <option value="">Choose a slot proxy…</option>
                {proxyPresets.map((s) => (
                  <option key={s.id} value={s.proxy}>
                    {s.name || s.id} ({formatProxyHost(s.proxy)})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block space-y-1 text-xs text-zinc-400">
            <span>Proxy string</span>
            <input
              value={proxy}
              onChange={(e) => setProxy(e.target.value)}
              placeholder="host:port:user:pass"
              className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-amber-500/70 focus:outline-none"
            />
          </label>

          <button
            type="submit"
            disabled={diagBusy || !proxy.trim()}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
          >
            {diagBusy ? "Testing…" : "Diagnose"}
          </button>

          {diag && (
            <div className="space-y-2 rounded-lg border border-zinc-800/80 bg-[#080a0d] p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <StatusTag status={diag.ok ? "ok" : "error"} label={diag.ok ? "Healthy" : "Failed"} />
                <span className="font-mono text-zinc-400 tabular-nums">
                  {diag.code}
                  {diag.upstreamStatus != null ? ` · HTTP ${diag.upstreamStatus}` : ""}
                </span>
              </div>
              <p className="break-words text-zinc-300">{diag.detail}</p>
            </div>
          )}
        </form>
      </Panel>

      {/* Wallet Sign Test */}
      <Panel title="Wallet Sign Test">
        <form onSubmit={runSignTest} className="space-y-3.5">
          {signErr && <InlineNotice tone="error" message={signErr} onDismiss={() => setSignErr("")} />}

          <label className="block space-y-1 text-xs text-zinc-400">
            <span>Slot (address validation only)</span>
            <select
              value={slotId}
              onChange={(e) => setSlotId(e.target.value)}
              disabled={slots.length === 0}
              className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 focus:border-amber-500/70 focus:outline-none disabled:opacity-50"
            >
              {slots.length === 0 ? (
                <option value="">No slots available</option>
              ) : (
                slots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name || s.id} ({s.id})
                  </option>
                ))
              )}
            </select>
          </label>

          <label className="block space-y-1 text-xs text-zinc-400">
            <span>Challenge message</span>
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-500/70 focus:outline-none"
            />
          </label>

          <button
            type="submit"
            disabled={signBusy || !slotId}
            className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-100 hover:bg-zinc-700 disabled:opacity-50"
          >
            {signBusy ? "Validating…" : "Validate"}
          </button>

          {sign && (
            <pre className="max-h-56 overflow-auto rounded-lg border border-zinc-800/80 bg-[#080a0d] p-3 font-mono text-xs text-zinc-300">
              {JSON.stringify(sign, null, 2)}
            </pre>
          )}
        </form>
      </Panel>
    </div>
  );
}
