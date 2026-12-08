export interface Slot {
  id: string;
  name: string;
  proxy: string;
  expectedAddress: string;
  locale: string;
  timezone: string;
  status: string;
  lastEgressIp: string | null;
  lastProxyDiagnostic: string | null;
  lastRunAt: string | null;
  storageBytes: number;
  createdAt: string;
}

export interface RunLog {
  timestamp: string;
  level: string;
  message: string;
}

export interface Run {
  id: string;
  slotId: string;
  slotName: string;
  targetUrl: string;
  mode: string;
  status: string;
  challengeKind: string | null;
  challengeReason: string | null;
  egressIp: string | null;
  proxyDiagnostic: string | null;
  walletVerified: boolean;
  walletAddressSeen: string | null;
  oopifDetected: boolean;
  oopifClicked: boolean;
  rssMbEstimate: number | null;
  logs: RunLog[];
  startedAt: string | null;
  finishedAt: string | null;
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { "content-type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error?.message ?? body.error ?? res.statusText);
  }
  return res.json() as Promise<T>;
}

export const api = {
  overview: () => req<Record<string, unknown>>("/api/overview"),
  slots: () => req<Slot[]>("/api/slots"),
  createSlot: (body: Record<string, unknown>) =>
    req<Slot>("/api/slots", { method: "POST", body: JSON.stringify(body) }),
  deleteSlot: (id: string) => req<{ ok: boolean }>(`/api/slots/${id}`, { method: "DELETE" }),
  wipeSlot: (id: string) => req<{ ok: boolean }>(`/api/slots/${id}/wipe`, { method: "POST" }),
  preflight: (id: string) => req<Record<string, unknown>>(`/api/slots/${id}/preflight`, { method: "POST" }),
  diagnose: (proxy: string) =>
    req<{ ok: boolean; code: string; upstreamStatus: number | null; detail: string }>("/api/proxy/diagnose", {
      method: "POST",
      body: JSON.stringify({ proxy }),
    }),
  signTest: (slotId: string, message: string) =>
    req<Record<string, unknown>>("/api/wallet/sign-test", { method: "POST", body: JSON.stringify({ slotId, message }) }),
  runs: () => req<Run[]>("/api/runs"),
  run: (id: string) => req<Run>(`/api/runs/${id}`),
  createRun: (body: Record<string, unknown>) => req<Run>("/api/runs", { method: "POST", body: JSON.stringify(body) }),
  handoff: (id: string) => req<{ ok: boolean; message: string }>(`/api/runs/${id}/handoff`, { method: "POST" }),
  screenshot: (id: string) => req<{ data: string }>(`/api/runs/${id}/screenshot`),
  click: (id: string, x: number, y: number) =>
    req<{ ok: boolean }>(`/api/runs/${id}/click`, { method: "POST", body: JSON.stringify({ x, y }) }),
};
