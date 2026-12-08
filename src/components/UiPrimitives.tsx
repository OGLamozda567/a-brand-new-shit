import { useState } from "react";
import { AlertIcon, CheckIcon, XIcon } from "./Icons";

export type StatusTone = "neutral" | "green" | "amber" | "red" | "blue";

export function getStatusTone(status: string): StatusTone {
  const s = status.toLowerCase();
  if (s === "completed" || s === "idle" || s === "ready" || s === "ok") return "green";
  if (s === "challenge_required" || s === "paused" || s === "queued") return "amber";
  if (s === "failed" || s === "error" || s === "missing") return "red";
  if (s === "running") return "blue";
  return "neutral";
}

export function isActiveRunStatus(status: string): boolean {
  const s = status.toLowerCase();
  return s === "running" || s === "challenge_required" || s === "paused" || s === "queued";
}

export function isAttentionStatus(status: string): boolean {
  const s = status.toLowerCase();
  return s === "challenge_required" || s === "paused";
}

export function formatStatusLabel(status: string): string {
  if (!status) return "Unknown";
  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function StatusTag({ status, label }: { status: string; label?: string }) {
  const tone = getStatusTone(status);
  const styles: Record<StatusTone, string> = {
    neutral: "border-zinc-700/80 bg-zinc-800/70 text-zinc-300",
    green: "border-emerald-700/60 bg-emerald-950/60 text-emerald-300",
    amber: "border-amber-600/60 bg-amber-950/60 text-amber-300",
    red: "border-red-700/60 bg-red-950/60 text-red-300",
    blue: "border-sky-700/60 bg-sky-950/60 text-sky-300",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${styles[tone]}`}>
      {tone === "amber" && <AlertIcon className="h-3 w-3 shrink-0" />}
      {tone === "green" && <CheckIcon className="h-3 w-3 shrink-0" />}
      {tone === "red" && <XIcon className="h-3 w-3 shrink-0" />}
      <span>{label ?? formatStatusLabel(status)}</span>
    </span>
  );
}

export function Panel({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-zinc-800 bg-[#11141a] ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800/80 px-4 py-3">
          {title && <h2 className="text-sm font-semibold text-zinc-100">{title}</h2>}
          {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function InlineNotice({
  tone = "info",
  message,
  onDismiss,
}: {
  tone?: "info" | "success" | "error";
  message: string;
  onDismiss?: () => void;
}) {
  const styles = {
    info: "border-zinc-700 bg-zinc-900/90 text-zinc-200",
    success: "border-emerald-800/70 bg-emerald-950/50 text-emerald-200",
    error: "border-red-800/70 bg-red-950/50 text-red-200",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-sm ${styles[tone]}`}>
      <span className="break-words">{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded p-0.5 text-current/70 hover:bg-white/10 hover:text-current focus-visible:outline-2 focus-visible:outline-amber-400"
          aria-label="Dismiss message"
        >
          <XIcon className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function ConfirmActionButton({
  label,
  confirmLabel = "Confirm",
  tone = "neutral",
  disabled = false,
  onConfirm,
}: {
  label: string;
  confirmLabel?: string;
  tone?: "neutral" | "danger";
  disabled?: boolean;
  onConfirm: () => Promise<void> | void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const runConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  if (confirming) {
    return (
      <span className="inline-flex items-center gap-1">
        <button
          type="button"
          disabled={busy}
          onClick={runConfirm}
          className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
            tone === "danger"
              ? "bg-red-600 text-white hover:bg-red-500 disabled:opacity-50"
              : "bg-amber-500 text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
          }`}
        >
          {busy ? "Working…" : confirmLabel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setConfirming(false)}
          className="rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          Cancel
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => setConfirming(true)}
      className={`rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 disabled:opacity-50 ${
        tone === "danger"
          ? "border-red-800/70 bg-red-950/50 text-red-300 hover:bg-red-900/60"
          : "border-zinc-700/80 bg-zinc-800/80 text-zinc-200 hover:bg-zinc-700"
      }`}
    >
      {label}
    </button>
  );
}

export function formatAddress(addr?: string | null): string {
  if (!addr) return "—";
  if (addr.length <= 14) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function formatBytes(bytes?: number | null): string {
  if (bytes == null || Number.isNaN(bytes)) return "0 KB";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export function formatTimestamp(ts?: string | null): string {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return d.toLocaleTimeString([], { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function formatProxyHost(proxy?: string | null): string {
  if (!proxy) return "Direct";
  const parts = proxy.split(":");
  if (parts.length >= 2) return `${parts[0]}:${parts[1]}`;
  return proxy;
}
