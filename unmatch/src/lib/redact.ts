/**
 * Replaces personal identifiers with placeholders before any text leaves the device.
 * Order matters: emails and links first, then handles, phones and long digit runs.
 * Amounts like "$500" and times like "9am" are left alone.
 */
export function redact(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, '[link]')
    .replace(/\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|co|me|app|ly|info|xyz|gov|uk|in|au|ca)(?:\/\S*)?\b/gi, '[link]')
    .replace(/(^|[^\w@])@[A-Za-z0-9_.]{2,}/g, '$1[handle]')
    .replace(/\+?\d[\d\s().-]{7,}\d/g, '[phone]')
    .replace(/\d{6,}/g, '[number]')
}
