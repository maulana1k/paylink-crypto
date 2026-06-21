"use client";

import { useEffect, useState } from "react";

type HealthState =
  | { status: "loading" }
  | { status: "ok"; body: string }
  | { status: "error"; message: string };

export default function Home() {
  const [health, setHealth] = useState<HealthState>({ status: "loading" });

  useEffect(() => {
    // Relative path — same origin as the Go server (no CORS, no base URL).
    fetch("/api/health")
      .then(async (res) => {
        const body = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${body}`);
        setHealth({ status: "ok", body });
      })
      .catch((err: unknown) => {
        setHealth({
          status: "error",
          message: err instanceof Error ? err.message : String(err),
        });
      });
  }, []);

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-black/10 p-8 text-center dark:border-white/15">
        <h1 className="text-3xl font-bold tracking-tight text-indigo-600">
          paylink
        </h1>
        <p className="mt-2 text-sm text-foreground/60">
          Request crypto, know when it&apos;s settled.
        </p>

        <div className="mt-8">
          <p className="text-xs uppercase tracking-wider text-foreground/50">
            API health
          </p>
          <div className="mt-2 font-mono text-sm">
            {health.status === "loading" && (
              <span className="text-foreground/60">checking…</span>
            )}
            {health.status === "ok" && (
              <span className="inline-flex items-center gap-2 rounded-lg bg-green-500/10 px-3 py-1.5 text-green-700 dark:text-green-400">
                <span aria-hidden>✅</span>
                {health.body}
              </span>
            )}
            {health.status === "error" && (
              <span className="inline-flex items-center gap-2 rounded-lg bg-red-500/10 px-3 py-1.5 text-red-700 dark:text-red-400">
                <span aria-hidden>⚠️</span>
                {health.message}
              </span>
            )}
          </div>
        </div>

        <p className="mt-8 text-xs text-foreground/40">
          Phase 0 scaffold — single Cloud Run service.
        </p>
      </div>
    </main>
  );
}
