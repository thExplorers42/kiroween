// Minimal zip reader for WhatsApp "Export chat" archives (iOS gives a .zip with _chat.txt).
// Reads the central directory, finds the first .txt entry, inflates it with DecompressionStream.

export async function firstTextFromZip(buf: ArrayBuffer): Promise<string | null> {
  const dv = new DataView(buf);
  const bytes = new Uint8Array(buf);
  // Find End Of Central Directory record (signature 0x06054b50), scanning back from the end.
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return null;
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const entries: { name: string; method: number; csize: number; offset: number }[] = [];
  for (let n = 0; n < count && p + 46 <= bytes.length; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const offset = dv.getUint32(p + 42, true);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    entries.push({ name, method, csize, offset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  const txt = entries.find((e) => /_chat\.txt$/i.test(e.name)) ?? entries.find((e) => /\.txt$/i.test(e.name));
  if (!txt) return null;
  const lh = txt.offset;
  if (dv.getUint32(lh, true) !== 0x04034b50) return null;
  const start = lh + 30 + dv.getUint16(lh + 26, true) + dv.getUint16(lh + 28, true);
  const data = bytes.subarray(start, start + txt.csize);
  if (txt.method === 0) return dec.decode(data);
  if (txt.method !== 8 || typeof DecompressionStream === "undefined") return null;
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return await new Response(stream).text();
}
