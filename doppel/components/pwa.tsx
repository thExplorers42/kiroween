"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let promptEvent: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    promptEvent = event as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    promptEvent = null;
    emit();
  });
}

/** Register the share-target worker on every page, so install can offer Doppel to Android. */
export function RegisterWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}

function isStandalone(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function useHomeInstall() {
  const [canInstall, setCanInstall] = useState(false);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const sync = () => {
      setCanInstall(!!promptEvent);
      setInstalled(isStandalone());
    };
    sync();
    listeners.add(sync);
    const mq = window.matchMedia("(display-mode: standalone)");
    mq.addEventListener?.("change", sync);
    return () => {
      listeners.delete(sync);
      mq.removeEventListener?.("change", sync);
    };
  }, []);
  async function install() {
    const event = promptEvent;
    if (!event) return;
    await event.prompt();
    try { await event.userChoice; } catch { /* dismissed */ }
    promptEvent = null;
    setCanInstall(false);
    setInstalled(isStandalone());
  }
  return { canInstall, installed, install };
}

export type PhoneKind = "ios" | "android" | "other";

export function usePhoneKind(): PhoneKind | null {
  const [kind, setKind] = useState<PhoneKind | null>(null);
  useEffect(() => {
    const ua = navigator.userAgent;
    const iPadAsMac = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
    if (/iPad|iPhone|iPod/.test(ua) || iPadAsMac) setKind("ios");
    else if (/Android/i.test(ua)) setKind("android");
    else setKind("other");
  }, []);
  return kind;
}
