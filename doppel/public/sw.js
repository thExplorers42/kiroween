// Android only: an installed home-screen app can receive WhatsApp's Export chat.
// iOS has no share target. This worker does not cache the site. It only holds the
// one shared file in the Cache API until the build page reads it.

const CACHE = "doppel-share";
const MAX_BYTES = 40_000_000;

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "POST" || url.pathname !== "/share") return;
  event.respondWith(receiveShare(event.request));
});

async function receiveShare(request) {
  const go = (flag) => Response.redirect(new URL("/build?shared=" + flag, self.location.origin).href, 303);
  try {
    const form = await request.formData();
    const chat = form.get("chat");
    const text = form.get("text");
    if (chat instanceof File && chat.size > MAX_BYTES) return go("big");
    if (typeof text === "string" && text.length > MAX_BYTES) return go("big");
    if (chat instanceof File && chat.size > 0) {
      await storePayload(chat, safeName(chat.name || "chat.txt"), chat.type || "application/octet-stream");
      return go("1");
    }
    if (typeof text === "string" && text.trim()) {
      await storePayload(text, "shared.txt", "text/plain; charset=utf-8");
      return go("1");
    }
  } catch {
    return go("missed");
  }
  return go("missed");
}

async function storePayload(body, name, type) {
  const cache = await caches.open(CACHE);
  const keys = await cache.keys();
  await Promise.all(keys.map((key) => cache.delete(key)));
  const url = new URL("/share-payload", self.location.origin);
  url.searchParams.set("name", name);
  await cache.put(url.href, new Response(body, { headers: { "Content-Type": type } }));
}

function safeName(name) {
  return name.replace(/[\r\n\\/]/g, "").slice(0, 180) || "chat.txt";
}
