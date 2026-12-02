/**
 * Keeps the screen awake while a session runs (Screen Wake Lock API) and
 * re-acquires the lock when the page becomes visible again, since browsers
 * release it whenever the tab is hidden.
 */
export interface WakeLockHandle {
  readonly supported: boolean;
  readonly active: boolean;
  release(): Promise<void>;
}

export async function holdWakeLock(onChange?: (active: boolean) => void): Promise<WakeLockHandle> {
  const nav = navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinel> } };
  if (!nav.wakeLock) return { supported: false, active: false, release: async () => undefined };
  let sentinel: WakeLockSentinel | null = null;
  let wanted = true;
  const acquire = async () => {
    try {
      sentinel = await nav.wakeLock!.request('screen');
      onChange?.(true);
      sentinel.addEventListener('release', () => { sentinel = null; onChange?.(false); });
    } catch { onChange?.(false); }
  };
  const onVis = () => { if (wanted && document.visibilityState === 'visible' && !sentinel) void acquire(); };
  document.addEventListener('visibilitychange', onVis);
  await acquire();
  return {
    supported: true,
    get active() { return sentinel !== null; },
    async release() {
      wanted = false;
      document.removeEventListener('visibilitychange', onVis);
      await sentinel?.release().catch(() => undefined);
      sentinel = null;
    },
  };
}
