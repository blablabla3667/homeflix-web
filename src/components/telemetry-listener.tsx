"use client";

import { useEffect } from "react";
import { flushTelemetryQueue, reportClientError } from "@/services/telemetry/error-telemetry";

export function TelemetryListener() {
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      void reportClientError({ message: event.message || "Unhandled browser error", stack: event.error instanceof Error ? event.error.stack : "", stage: "window-error" });
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason instanceof Error ? event.reason : new Error(String(event.reason || "Unhandled promise rejection"));
      void reportClientError({ message: reason.message, stack: reason.stack, stage: "unhandled-rejection" });
    };
    const flush = () => { void flushTelemetryQueue(); };
    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    window.addEventListener("online", flush);
    void flushTelemetryQueue();
    return () => {
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleRejection);
      window.removeEventListener("online", flush);
    };
  }, []);

  return null;
}
