"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { HouseState } from "@/lib/house";

export type HouseLoad =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: HouseState; offline: boolean; updatedAt: number };

const POLL_MS = 15_000;

/**
 * Loads /api/household/{code} and polls it every 15 seconds while the tab is visible.
 * PATCH and demo-skip responses go through `replace` so a slower poll cannot overwrite them.
 */
export function useHouse(code: string) {
  const [load, setLoad] = useState<HouseLoad>({ kind: "loading" });
  const seq = useRef(0);

  const replace = useCallback((data: HouseState) => {
    seq.current += 1;
    setLoad({ kind: "ready", data, offline: false, updatedAt: Date.now() });
  }, []);

  const refresh = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const res = await fetch(`/api/household/${encodeURIComponent(code)}`, { cache: "no-store" });
      if (mine !== seq.current) return;
      if (res.status === 404) {
        setLoad({ kind: "missing" });
        return;
      }
      if (!res.ok) throw new Error(`The server answered ${res.status}.`);
      const data = (await res.json()) as HouseState;
      if (mine !== seq.current) return;
      setLoad({ kind: "ready", data, offline: false, updatedAt: Date.now() });
    } catch (err) {
      if (mine !== seq.current) return;
      setLoad((prev) =>
        prev.kind === "ready"
          ? { ...prev, offline: true }
          : { kind: "error", message: err instanceof Error ? err.message : "Could not reach the server." },
      );
    }
  }, [code]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer) return;
      timer = setInterval(() => void refresh(), POLL_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void refresh();
        start();
      } else stop();
    };
    void refresh();
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh]);

  // The kitchen machine announces "I took it", a knock answer or a played message on this channel, so a family view
  // open in the same browser (the demo split, a second tab) updates at once instead of on the next poll.
  const deviceCode = load.kind === "ready" ? load.data.house.deviceCode : null;
  useEffect(() => {
    if (!deviceCode || typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(houseChannel(deviceCode));
    ch.onmessage = () => void refresh();
    return () => ch.close();
  }, [deviceCode, refresh]);

  return { load, refresh, replace };
}

/** Same-browser channel between the kitchen machine and the family view of one household. */
export function houseChannel(deviceCode: string): string {
  return `hs-house-${deviceCode}`;
}

/** PATCH the household. Resolves to the fresh state or throws a readable error. */
export async function patchHouse(code: string, body: Record<string, unknown>): Promise<HouseState> {
  const res = await fetch(`/api/household/${encodeURIComponent(code)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || "Could not save. Check your connection and try again.");
  return data as HouseState;
}
