/**
 * Where to point the map before we know where you are. The browser's time
 * zone names a city, which is close enough to show familiar streets without
 * asking for location or calling any service.
 */
const ZONES: Record<string, [number, number]> = {
  'Europe/London': [-0.1276, 51.5072], 'Europe/Dublin': [-6.2603, 53.3498], 'Europe/Paris': [2.3522, 48.8566],
  'Europe/Berlin': [13.405, 52.52], 'Europe/Madrid': [-3.7038, 40.4168], 'Europe/Rome': [12.4964, 41.9028],
  'Europe/Amsterdam': [4.9041, 52.3676], 'Europe/Brussels': [4.3517, 50.8503], 'Europe/Lisbon': [-9.1393, 38.7223],
  'Europe/Stockholm': [18.0686, 59.3293], 'Europe/Oslo': [10.7522, 59.9139], 'Europe/Copenhagen': [12.5683, 55.6761],
  'Europe/Helsinki': [24.9384, 60.1699], 'Europe/Warsaw': [21.0122, 52.2297], 'Europe/Prague': [14.4378, 50.0755],
  'Europe/Vienna': [16.3738, 48.2082], 'Europe/Zurich': [8.5417, 47.3769], 'Europe/Athens': [23.7275, 37.9838],
  'Europe/Istanbul': [28.9784, 41.0082], 'Europe/Kiev': [30.5234, 50.4501], 'Europe/Kyiv': [30.5234, 50.4501],
  'America/New_York': [-74.006, 40.7128], 'America/Chicago': [-87.6298, 41.8781], 'America/Denver': [-104.9903, 39.7392],
  'America/Los_Angeles': [-118.2437, 34.0522], 'America/Phoenix': [-112.074, 33.4484], 'America/Toronto': [-79.3832, 43.6532],
  'America/Vancouver': [-123.1207, 49.2827], 'America/Mexico_City': [-99.1332, 19.4326], 'America/Sao_Paulo': [-46.6333, -23.5505],
  'America/Argentina/Buenos_Aires': [-58.3816, -34.6037], 'America/Bogota': [-74.0721, 4.711], 'America/Lima': [-77.0428, -12.0464],
  'America/Santiago': [-70.6693, -33.4489], 'Asia/Kolkata': [77.209, 28.6139], 'Asia/Calcutta': [77.209, 28.6139],
  'Asia/Tokyo': [139.6917, 35.6895], 'Asia/Seoul': [126.978, 37.5665], 'Asia/Shanghai': [121.4737, 31.2304],
  'Asia/Hong_Kong': [114.1694, 22.3193], 'Asia/Singapore': [103.8198, 1.3521], 'Asia/Bangkok': [100.5018, 13.7563],
  'Asia/Jakarta': [106.8456, -6.2088], 'Asia/Manila': [120.9842, 14.5995], 'Asia/Dubai': [55.2708, 25.2048],
  'Asia/Karachi': [67.0011, 24.8607], 'Asia/Dhaka': [90.4125, 23.8103], 'Asia/Jerusalem': [35.2137, 31.7683],
  'Asia/Taipei': [121.5654, 25.033], 'Australia/Sydney': [151.2093, -33.8688], 'Australia/Melbourne': [144.9631, -37.8136],
  'Australia/Brisbane': [153.0251, -27.4698], 'Australia/Perth': [115.8605, -31.9505], 'Pacific/Auckland': [174.7633, -36.8485],
  'Africa/Johannesburg': [28.0473, -26.2041], 'Africa/Lagos': [3.3792, 6.5244], 'Africa/Nairobi': [36.8219, -1.2921],
  'Africa/Cairo': [31.2357, 30.0444],
};

export function guessCenter(): [number, number] | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return ZONES[tz] ?? null;
  } catch {
    return null;
  }
}

/** Your position right now, only if location is already allowed. Never prompts. */
export async function quietPosition(): Promise<[number, number] | null> {
  try {
    if (!('geolocation' in navigator) || !navigator.permissions) return null;
    const p = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
    if (p.state !== 'granted') return null;
    return await new Promise((res) =>
      navigator.geolocation.getCurrentPosition(
        (pos) => res([pos.coords.longitude, pos.coords.latitude]),
        () => res(null),
        { enableHighAccuracy: false, maximumAge: 10 * 60_000, timeout: 8000 },
      ),
    );
  } catch {
    return null;
  }
}

export type LocationAccess = 'granted' | 'denied' | 'prompt' | 'unsupported';

export async function locationAccess(): Promise<LocationAccess> {
  if (!('geolocation' in navigator)) return 'unsupported';
  try {
    const p = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    return (p?.state as LocationAccess) ?? 'prompt';
  } catch {
    return 'prompt';
  }
}
