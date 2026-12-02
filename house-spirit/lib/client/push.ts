/**
 * Web push for the family's phone: register /sw.js, ask permission, subscribe with the server's
 * VAPID key and hand the subscription to /api/household/{code}/push.
 * public/sw.js shows the notification ({title, body, tag, url}) and opens url on click.
 */

export type PushState =
  /** This browser cannot do web push at all. */
  | "unsupported"
  /** iPhone or iPad Safari: push only works once the site is added to the Home Screen. */
  | "ios-install"
  /** The person blocked notifications for this site. */
  | "denied"
  /** Supported, not on for this household yet. */
  | "off"
  /** Subscribed on this browser for this household. */
  | "on";

const flagKey = (code: string) => `house-spirit:push:${code}`;

function readFlag(code: string): string | null {
  try {
    return localStorage.getItem(flagKey(code));
  } catch {
    return null;
  }
}
function writeFlag(code: string, endpoint: string | null): void {
  try {
    if (endpoint) localStorage.setItem(flagKey(code), endpoint);
    else localStorage.removeItem(flagKey(code));
  } catch {
    /* storage blocked: state is re-derived from the subscription next time */
  }
}

export function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.("(display-mode: standalone)").matches || nav.standalone === true;
}

export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** VAPID public key (base64url) to the byte array pushManager.subscribe expects. */
export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  return navigator.serviceWorker.ready;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration("/");
  if (!reg) return null;
  return reg.pushManager.getSubscription();
}

/** What the notifications card should show for this household on this browser. */
export async function getPushState(code: string): Promise<PushState> {
  if (!pushSupported()) return isIos() && !isStandalone() ? "ios-install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission !== "granted") return "off";
  try {
    const sub = await currentSubscription();
    if (sub && readFlag(code) === sub.endpoint) return "on";
  } catch {
    /* fall through */
  }
  return "off";
}

async function post(code: string, sub: PushSubscription, test: boolean): Promise<number> {
  const res = await fetch(`/api/household/${code}/push`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subscription: sub.toJSON(), test }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error || "The server could not turn on notifications.");
  return typeof body.sent === "number" ? body.sent : 0;
}

/**
 * Ask permission, subscribe and register with the household. Sends a test notification.
 * Resolves to the new state ("on" or "denied"); throws with a readable message on failure.
 */
export async function enablePush(code: string, vapidPublicKey: string): Promise<PushState> {
  if (!pushSupported()) return isIos() && !isStandalone() ? "ios-install" : "unsupported";
  const permission = await Notification.requestPermission();
  if (permission === "denied") return "denied";
  if (permission !== "granted") return "off";
  const reg = await registerServiceWorker();
  const key = urlBase64ToUint8Array(vapidPublicKey);
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub, key)) {
    await sub.unsubscribe().catch(() => undefined);
    sub = null;
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await post(code, sub, true);
  writeFlag(code, sub.endpoint);
  return "on";
}

function sameKey(sub: PushSubscription, key: Uint8Array): boolean {
  const k = sub.options?.applicationServerKey;
  if (!k) return true;
  const a = new Uint8Array(k);
  return a.length === key.length && a.every((v, i) => v === key[i]);
}

/** Send another test notification to this browser. Returns how many were sent. */
export async function sendTestPush(code: string): Promise<number> {
  const sub = await currentSubscription();
  if (!sub) throw new Error("This phone is not subscribed any more. Turn notifications on again.");
  return post(code, sub, true);
}

/** Stop notifications on this browser for this household. */
export async function disablePush(code: string): Promise<PushState> {
  const sub = await currentSubscription().catch(() => null);
  if (sub) {
    await fetch(`/api/household/${code}/push`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => undefined);
    await sub.unsubscribe().catch(() => undefined);
  }
  writeFlag(code, null);
  return "off";
}
