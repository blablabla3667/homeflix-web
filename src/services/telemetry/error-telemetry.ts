import { getTvSupabaseBrowserClient } from "@/lib/supabase/browser";
import { getSupabaseConfig } from "@/lib/supabase/config";

type ErrorLevel = "error" | "warning";
type ErrorReport = { message: string; stack?: string; level?: ErrorLevel; source?: string; route?: string; stage?: string; context?: Record<string, string | number | boolean | null> };

const queueKey = "homeflix:telemetry-queue:v1";
const recentReports = new Map<string, number>();

export function reportClientError(report: ErrorReport) {
  const safe = normalizeReport(report);
  const fingerprint = `${safe.level}:${safe.source}:${safe.stage}:${safe.message}`;
  const previous = recentReports.get(fingerprint) || 0;
  if (Date.now() - previous < 30_000) return Promise.resolve();
  recentReports.set(fingerprint, Date.now());
  return sendOrQueue(safe);
}

export async function flushTelemetryQueue() {
  if (typeof window === "undefined" || window.navigator.onLine === false) return;
  const queue = readQueue();
  if (!queue.length) return;
  const remaining: NormalizedReport[] = [];
  for (const report of queue) {
    try { await sendReport(report); } catch { remaining.push(report); }
  }
  writeQueue(remaining.slice(-20));
}

async function sendOrQueue(report: NormalizedReport) {
  try {
    await sendReport(report);
  } catch {
    enqueue(report);
  }
}

async function sendReport(report: NormalizedReport) {
  const config = getSupabaseConfig();
  if (!config) return;
  const client = getTvSupabaseBrowserClient();
  const { data } = client ? await client.auth.getSession() : { data: { session: null } };
  const response = await fetch(`${config.url}/functions/v1/app-error-logs`, {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json", apikey: config.anonKey, ...(data.session?.access_token ? { Authorization: `Bearer ${data.session.access_token}` } : {}) },
    body: JSON.stringify(report),
  });
  if (!response.ok) throw new Error(`Telemetry HTTP ${response.status}`);
}

function enqueue(report: NormalizedReport) {
  if (typeof window === "undefined") return;
  const queue = readQueue();
  queue.push(report);
  writeQueue(queue.slice(-20));
}

function readQueue(): NormalizedReport[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(queueKey) || "[]");
    return Array.isArray(value) ? value as NormalizedReport[] : [];
  } catch {
    return [];
  }
}

function writeQueue(queue: NormalizedReport[]) {
  if (typeof window !== "undefined") window.localStorage.setItem(queueKey, JSON.stringify(queue));
}

type NormalizedReport = { message: string; stack: string; level: ErrorLevel; source: string; route: string; stage: string; context: Record<string, string | number | boolean | null>; platform: string; app_version: string };

function normalizeReport(report: ErrorReport): NormalizedReport {
  return {
    message: scrub(report.message).slice(0, 500),
    stack: scrub(report.stack || "").slice(0, 2000),
    level: report.level || "error",
    source: scrub(report.source || "web").slice(0, 80),
    route: scrub(report.route || (typeof window !== "undefined" ? window.location.pathname : "unknown")).slice(0, 160),
    stage: scrub(report.stage || "runtime").slice(0, 80),
    context: sanitizeContext(report.context),
    platform: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 180) : "server",
    app_version: process.env.NEXT_PUBLIC_APP_VERSION || "web",
  };
}

function sanitizeContext(context?: ErrorReport["context"]) {
  if (!context) return {};
  return Object.fromEntries(Object.entries(context).slice(0, 12).map(([key, value]) => [scrub(key).slice(0, 50), typeof value === "string" ? scrub(value).slice(0, 240) : value]));
}

function scrub(value: string) {
  return value.replace(/https?:\/\/[^\s)]+/gi, "[url]").replace(/(?:access[_-]?token|refresh[_-]?token|password|secret)\s*[:=]\s*[^\s,;]+/gi, "$1=[redacted]");
}
