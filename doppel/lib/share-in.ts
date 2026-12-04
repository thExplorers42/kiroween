// The service worker stashes one Android share here. The build page reads it.
// Nothing is uploaded.

const CACHE = "doppel-share";

async function openCache(): Promise<Cache | null> {
  if (typeof caches === "undefined") return null;
  return caches.open(CACHE);
}

async function payloadRequest(cache: Cache): Promise<Request | null> {
  const keys = await cache.keys();
  return keys.find((req) => {
    try { return new URL(req.url).pathname === "/share-payload"; } catch { return false; }
  }) ?? null;
}

/** Read the shared chat without removing it, so a strict-mode remount can still see it. */
export async function peekSharedFile(): Promise<File | null> {
  const cache = await openCache();
  if (!cache) return null;
  const hit = await payloadRequest(cache);
  if (!hit) return null;
  const res = await cache.match(hit);
  if (!res) return null;
  const blob = await res.blob();
  if (!blob.size) return null;
  let name = "chat.txt";
  try {
    const fromUrl = new URL(hit.url).searchParams.get("name");
    const cleaned = fromUrl?.replace(/[\r\n\\/]/g, "").slice(0, 180);
    if (cleaned) name = cleaned;
  } catch { /* keep default */ }
  const type = (res.headers.get("Content-Type") || blob.type || "application/octet-stream").split(";")[0].trim();
  return new File([blob], name, { type: type || "application/octet-stream" });
}

export async function dropSharedFile(): Promise<void> {
  const cache = await openCache();
  if (!cache) return;
  const keys = await cache.keys();
  await Promise.all(keys.map((key) => cache.delete(key)));
}
