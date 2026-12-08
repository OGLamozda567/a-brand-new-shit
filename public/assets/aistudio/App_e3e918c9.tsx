import { useEffect, useState } from "react";
import { api, type Run, type Slot } from "./lib/api";

type Page = "overview" | "slots" | "runs" | "newrun" | "diagnostics";

const PAGES: { id: Page; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "slots", label: "Slots" },
  { id: "runs", label: "Runs" },
  { id: "newrun", label: "New Run" },
  { id: "diagnostics", label: "Diagnostics" },
];

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-400">{title}</div>
      {children}
    </div>
  );
}

function Badge({ text, tone = "gray" }: { text: string; tone?: "gray" | "green" | "amber" | "red" | "blue" }) {
  const tones: Record<string, string> = {
    gray: "bg-neutral-800 text-neutral-300",
    green: "bg-emerald-900/70 text-emerald-300",
    amber: "bg-amber-900/70 text-amber-300",
    red: "bg-red-900/70 text-red-300",
    blue: "bg-sky-900/70 text-sky-300",
  };
  return <span className={`rounded px-2 py-0.5 text-xs ${tones[tone]}`}>{text}</span>;
}

function statusTone(status: string): "gray" | "green" | "amber" | "red" | "blue" {
  if (status === "completed" || status === "idle") return "green";
  if (status === "challenge_required" || status === "paused") return "amber";
  if (status === "failed" || status === "error") return "red";
  if (status === "running") return "blue";
  return "gray";
}

function Overview({ onRefresh }: { onRefresh: () => void }) {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api.overview().then(setData).catch((e) => setErr(e.message));
  }, []);
  if (err) return <p className="text-red-400">{err}</p>;
  if (!data) return <p className="text-neutral-400">loading…</p>;
  const scheduler = data.scheduler as Record<string, unknown>;
  const config = data.config as Record<string, unknown>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card title="Browser">
        <p>Chromium: <Badge text={data.chromiumAvailable ? "available" : "missing"} tone={data.chromiumAvailable ? "green" : "red"} /></p>
        <p className="mt-1 break-all text-sm text-neutral-400">{String(data.chromiumPath ?? "-")}</p>
      </Card>
      <Card title="Scheduler">
        <p>Running: {String(scheduler.running)} / {String(scheduler.maxConcurrent)}</p>
        <p>Queued: {String(scheduler.queued)}</p>
        <p>Memory reserved: {String(scheduler.reservedMemoryMb)} MB / {String(scheduler.totalMemoryCapMb)} MB</p>
      </Card>
      <Card title="Fleet">
        <p>Slots: {String(data.slotCount)}</p>
        <p>Runs: {String(data.totalRuns)}</p>
        <p>Waiting for handoff: <Badge text={String(data.pausedHandoffs)} tone={Number(data.pausedHandoffs) ? "amber" : "gray"} /></p>
      </Card>
      <Card title="Config">
        <p>Port: {String(config.port)}</p>
        <p>Data: <span className="text-sm text-neutral-400">{String(config.dataDir)}</span></p>
        <p>Temp: <span className="text-sm text-neutral-400">{String(config.tmpDir)}</span></p>
        <p>Node: {String(data.node)}</p>
        <button onClick={onRefresh} className="mt-2 rounded bg-neutral-800 px-3 py-1 text-sm hover:bg-neutral-700">refresh</button>
      </Card>
    </div>
  );
}

function Slots() {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [form, setForm] = useState({ id: "", name: "", proxy: "", expectedAddress: "", locale: "en-US", timezone: "UTC" });
  const [msg, setMsg] = useState("");
  const [preflight, setPreflight] = useState<Record<string, unknown> | null>(null);

  const refresh = () => api.slots().then(setSlots).catch((e) => setMsg(e.message));
  useEffect(() => {
    void refresh();
  }, []);

  const create = async () => {
    try {
      await api.createSlot(form);
      setMsg(`slot ${form.id} created`);
      setForm({ id: "", name: "", proxy: "", expectedAddress: "", locale: "en-US", timezone: "UTC" });
      await refresh();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <Card title="Create slot">
        <div className="grid gap-2 md:grid-cols-3">
          {(["id", "name", "proxy", "expectedAddress", "locale", "timezone"] as const).map((k) => (
            <input
              key={k}
              value={form[k]}
              placeholder={k === "proxy" ? "host:port:user:pass" : k}
              onChange={(e) => setForm({ ...form, [k]: e.target.value })}
              className="rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-sm"
            />
          ))}
        </div>
        <button onClick={create} className="mt-2 rounded bg-amber-500 px-3 py-1 text-sm font-medium text-black hover:bg-amber-400">create</button>
        {msg && <p className="mt-2 text-sm text-neutral-400">{msg}</p>}
      </Card>

      <Card title={`Slots (${slots.length})`}>
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-neutral-500">
            <tr>
              <th className="py-1">ID</th><th>Name</th><th>Status</th><th>Proxy</th><th>Address</th><th>Storage</th><th />
            </tr>
          </thead>
          <tbody>
            {slots.map((s) => (
              <tr key={s.id} className="border-t border-neutral-800">
                <td className="py-1 font-mono">{s.id}</td>
                <td>{s.name}</td>
                <td><Badge text={s.status} tone={statusTone(s.status)} /></td>
                <td className="font-mono text-xs text-neutral-400">{s.proxy || "-"}</td>
                <td className="font-mono text-xs">{s.expectedAddress.slice(0, 6)}…{s.expectedAddress.slice(-4)}</td>
                <td>{(s.storageBytes / 1024).toFixed(0)} KB</td>
                <td className="space-x-1 text-right">
                  <button
                    onClick={() => api.preflight(s.id).then(setPreflight).catch((e) => setMsg(e.message))}
                    className="rounded bg-neutral-800 px-2 py-0.5 text-xs hover:bg-neutral-700"
                  >preflight</button>
                  <button
                    onClick={() => api.wipeSlot(s.id).then(refresh).catch((e) => setMsg(e.message))}
                    className="rounded bg-neutral-800 px-2 py-0.5 text-xs hover:bg-neutral-700"
                  >wipe</button>
                  <button
                    onClick={() => api.deleteSlot(s.id).then(refresh).catch((e) => setMsg(e.message))}
                    className="rounded bg-red-900/70 px-2 py-0.5 text-xs hover:bg-red-800"
                  >delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {preflight && (
        <Card title="Preflight result">
          <pre className="overflow-auto text-xs text-neutral-300">{JSON.stringify(preflight, null, 2)}</pre>
        </Card>
      )}
    </div>
  );
}

function Runs() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [selected, setSelected] = useState<Run | null>(null);
  const [shot, setShot] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const refresh = () => api.runs().then(setRuns).catch((e) => setMsg(e.message));
  useEffect(() => {
    void refresh();
    const t = setInterval(refresh, 4000);
    return () => clearInterval(t);
  }, []);

  const open = async (id: string) => {
    setSelected(await api.run(id));
    setShot(null);
  };

  return (
    <div className="space-y-4">
      <Card title={`Runs (${runs.length})`}>
        {msg && <p className="text-sm text-red-400">{msg}</p>}
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-neutral-500">
            <tr><th className="py-1">Run</th><th>Slot</th><th>Status</th><th>Challenge</th><th>OOPIF</th><th>RSS</th><th /></tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.id} className="border-t border-neutral-800">
                <td className="py-1 font-mono text-xs">{r.id}</td>
                <td>{r.slotName}</td>
                <td><Badge text={r.status} tone={statusTone(r.status)} /></td>
                <td className="text-xs">{r.challengeKind ?? "-"}</td>
                <td className="text-xs">{r.oopifDetected ? (r.oopifClicked ? "clicked" : "detected") : "-"}</td>
                <td className="text-xs">{r.rssMbEstimate ? `${r.rssMbEstimate} MB` : "-"}</td>
                <td className="text-right">
                  <button onClick={() => open(r.id)} className="rounded bg-neutral-800 px-2 py-0.5 text-xs hover:bg-neutral-700">detail</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {selected && (
        <Card title={`Run ${selected.id}`}>
          <div className="flex flex-wrap gap-2 text-sm">
            <Badge text={selected.status} tone={statusTone(selected.status)} />
            <Badge text={`wallet ${selected.walletVerified ? "verified" : "unverified"}`} tone={selected.walletVerified ? "green" : "amber"} />
            {selected.oopifDetected && <Badge text="OOPIF detected" tone="blue" />}
          </div>
          <p className="mt-2 break-all text-xs text-neutral-400">{selected.targetUrl}</p>
          {selected.status === "challenge_required" && (
            <div className="mt-3 space-y-2">
              <div className="flex gap-2">
                <button
                  onClick={() => api.handoff(selected.id).then((r) => { setMsg(r.message); return open(selected.id); }).catch((e) => setMsg(e.message))}
                  className="rounded bg-amber-500 px-3 py-1 text-sm font-medium text-black hover:bg-amber-400"
                >I solved it, resume</button>
                <button
                  onClick={() => api.screenshot(selected.id).then((r) => setShot(`data:image/png;base64,${r.data}`)).catch((e) => setMsg(e.message))}
                  className="rounded bg-neutral-800 px-3 py-1 text-sm hover:bg-neutral-700"
                >screenshot</button>
              </div>
              {msg && <p className="text-sm text-neutral-300">{msg}</p>}
              {shot && (
                <img
                  src={shot}
                  alt="run screenshot"
                  className="max-w-full cursor-crosshair rounded border border-neutral-700"
                  onClick={(e) => {
                    const rect = (e.target as HTMLImageElement).getBoundingClientRect();
                    const x = Math.round(e.clientX - rect.left);
                    const y = Math.round(e.clientY - rect.top);
                    api.click(selected.id, x, y).then(() => setMsg(`clicked (${x},${y})`));
                  }}
                />
              )}
            </div>
          )}
          <div className="mt-3 max-h-72 overflow-auto rounded bg-black/40 p-2 font-mono text-xs">
            {selected.logs.map((l, i) => (
              <div key={i} className={l.level === "error" ? "text-red-400" : l.level === "warn" ? "text-amber-300" : "text-neutral-300"}>
                <span className="text-neutral-500">{l.timestamp.slice(11, 19)}</span> {l.message}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function NewRun({ onCreated }: { onCreated: () => void }) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotId, setSlotId] = useState("");
  const [scenario, setScenario] = useState("ok");
  const [targetUrl, setTargetUrl] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api.slots().then((s) => { setSlots(s); if (s[0]) setSlotId(s[0].id); }).catch((e) => setMsg(e.message));
  }, []);

  const start = async () => {
    try {
      const body: Record<string, unknown> = { slotId };
      if (targetUrl.trim()) body.targetUrl = targetUrl.trim();
      else body.scenario = scenario;
      const run = await api.createRun(body);
      setMsg(`run ${run.id} queued`);
      onCreated();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <Card title="New run">
      <div className="grid gap-3 md:grid-cols-2">
        <label className="text-sm">
          Slot
          <select value={slotId} onChange={(e) => setSlotId(e.target.value)} className="mt-1 w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1">
            {slots.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.id})</option>)}
          </select>
        </label>
        <label className="text-sm">
          Harness scenario
          <select value={scenario} onChange={(e) => setScenario(e.target.value)} className="mt-1 w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1">
            <option value="ok">ok</option>
            <option value="turnstile_challenge">turnstile_challenge</option>
            <option value="service_down">service_down</option>
            <option value="account_locked">account_locked</option>
          </select>
        </label>
        <label className="text-sm md:col-span-2">
          Or target URL (http/https)
          <input value={targetUrl} onChange={(e) => setTargetUrl(e.target.value)} placeholder="https://example.com" className="mt-1 w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1" />
        </label>
      </div>
      <button onClick={start} className="mt-3 rounded bg-amber-500 px-3 py-1 text-sm font-medium text-black hover:bg-amber-400">start run</button>
      {msg && <p className="mt-2 text-sm text-neutral-400">{msg}</p>}
    </Card>
  );
}

function Diagnostics() {
  const [proxy, setProxy] = useState("");
  const [diag, setDiag] = useState<Record<string, unknown> | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotId, setSlotId] = useState("");
  const [sign, setSign] = useState<Record<string, unknown> | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api.slots().then((s) => { setSlots(s); if (s[0]) setSlotId(s[0].id); }).catch(() => {});
  }, []);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card title="Proxy diagnostic">
        <input value={proxy} onChange={(e) => setProxy(e.target.value)} placeholder="host:port:user:pass" className="w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-sm" />
        <button
          onClick={() => api.diagnose(proxy).then(setDiag).catch((e) => setMsg(e.message))}
          className="mt-2 rounded bg-neutral-800 px-3 py-1 text-sm hover:bg-neutral-700"
        >diagnose</button>
        {diag && <pre className="mt-2 overflow-auto text-xs text-neutral-300">{JSON.stringify(diag, null, 2)}</pre>}
        {msg && <p className="mt-2 text-sm text-red-400">{msg}</p>}
      </Card>
      <Card title="Wallet sign test (address validation only)">
        <select value={slotId} onChange={(e) => setSlotId(e.target.value)} className="w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-sm">
          {slots.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.id})</option>)}
        </select>
        <button
          onClick={() => api.signTest(slotId, "hello supervisor").then(setSign).catch((e) => setMsg(e.message))}
          className="mt-2 rounded bg-neutral-800 px-3 py-1 text-sm hover:bg-neutral-700"
        >validate</button>
        {sign && <pre className="mt-2 overflow-auto text-xs text-neutral-300">{JSON.stringify(sign, null, 2)}</pre>}
      </Card>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState<Page>("overview");
  const [nonce, setNonce] = useState(0);
  return (
    <div className="mx-auto max-w-6xl p-6">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Browser Supervisor</h1>
          <p className="text-sm text-neutral-500">multi-slot headless chromium · CDP pipe · proxy bridge · wallet bridge</p>
        </div>
        <nav className="flex gap-1">
          {PAGES.map((p) => (
            <button
              key={p.id}
              onClick={() => setPage(p.id)}
              className={`rounded px-3 py-1 text-sm ${page === p.id ? "bg-amber-500 text-black" : "bg-neutral-900 text-neutral-300 hover:bg-neutral-800"}`}
            >{p.label}</button>
          ))}
        </nav>
      </header>
      <main key={nonce}>
        {page === "overview" && <Overview onRefresh={() => setNonce((n) => n + 1)} />}
        {page === "slots" && <Slots />}
        {page === "runs" && <Runs />}
        {page === "newrun" && <NewRun onCreated={() => setPage("runs")} />}
        {page === "diagnostics" && <Diagnostics />}
      </main>
    </div>
  );
}
