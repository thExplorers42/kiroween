// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HauntControl } from '../HauntControl';
import { EdgeVignette } from '../EdgeVignette';
import { Heartbeat } from '../Heartbeat';
import { Noise } from '../Noise';
import { SettingsView } from '../SettingsView';
import { emptyData } from '../../lib/store';
import type { HauntTier } from '../../lib/tier';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const render = (el: React.ReactElement) => act(() => root.render(el));

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('HauntControl', () => {
  it('shows three radios and marks the active one', () => {
    render(<HauntControl tier="calm" autoReason={null} onTier={() => {}} />);
    const radios = [...host.querySelectorAll('[role="radio"]')];
    expect(radios.map((r) => r.textContent)).toEqual(['Full', 'Calm', 'Off']);
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false']);
    expect(radios.map((r) => r.getAttribute('tabindex'))).toEqual(['-1', '0', '-1']);
    expect(host.querySelector('.seg')?.getAttribute('role')).toBe('radiogroup');
    expect(host.querySelector('.seg-note')?.textContent).toContain('No glow, sound, footage');
  });

  it('selects on click and moves with arrow keys', () => {
    const picked: HauntTier[] = [];
    render(<HauntControl tier="full" autoReason={null} onTier={(t) => picked.push(t)} />);
    const radios = host.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    act(() => radios[2].click());
    act(() => {
      radios[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    });
    act(() => {
      radios[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
    });
    expect(picked).toEqual(['off', 'calm', 'off']);
  });

  it('says Off was picked for the device only for a signal', () => {
    render(<HauntControl tier="off" autoReason="signal" onTier={() => {}} />);
    expect(host.textContent).toContain('Off was picked for your device. You can change it.');
    render(<HauntControl tier="calm" autoReason="calm-migration" onTier={() => {}} />);
    expect(host.textContent).not.toContain('picked for your device');
  });
});

describe('SettingsView', () => {
  const mount = (tier: HauntTier) =>
    render(<SettingsView data={emptyData('real')} tier={tier} autoReason={null} onTier={() => {}} onChange={() => {}} onMode={() => {}} onImport={() => {}} onWipe={() => {}} onIntro={() => {}} />);

  it('has no Calm mode toggle and disables sound and glimpses outside full', () => {
    mount('calm');
    expect(host.textContent).not.toContain('Calm mode');
    const sw = host.querySelectorAll<HTMLInputElement>('input[role="switch"]');
    expect(sw.length).toBe(2);
    expect([...sw].every((i) => i.disabled && !i.checked)).toBe(true);
  });

  it('leaves them available in full', () => {
    mount('full');
    expect([...host.querySelectorAll<HTMLInputElement>('input[role="switch"]')].every((i) => !i.disabled)).toBe(true);
  });
});

describe('EdgeVignette', () => {
  it('shows the side and says it', () => {
    render(<EdgeVignette visible opacity={0.4} sector="NE" />);
    const edge = host.querySelector<HTMLElement>('.map-edge')!;
    expect(edge.style.opacity).toBe('0.4');
    expect(edge.style.getPropertyValue('--ex')).toBe('100%');
    expect(edge.style.getPropertyValue('--ey')).toBe('0%');
    expect(host.querySelector('[role="status"]')?.textContent).toBe('It is coming from the north-east.');
    expect(host.querySelector('[role="status"]')?.className).toBe('sr-only');
  });

  it('is dark-free and silent when hidden, and keeps the last side', () => {
    render(<EdgeVignette visible opacity={0.4} sector="S" />);
    render(<EdgeVignette visible={false} opacity={0.4} sector={null} />);
    const edge = host.querySelector<HTMLElement>('.map-edge')!;
    expect(edge.style.opacity).toBe('0');
    expect(edge.style.getPropertyValue('--ey')).toBe('100%');
    expect(host.querySelector('[role="status"]')?.textContent).toBe('');
  });
});

/** A canvas context that records the stroke colour and alpha of every stroke. */
function fakeContext() {
  const strokes: { style: string; alpha: number }[] = [];
  const ctx: Record<string, unknown> = { globalAlpha: 1, strokeStyle: '', fillStyle: '', lineWidth: 1, shadowBlur: 0, shadowColor: '' };
  for (const m of ['clearRect', 'beginPath', 'moveTo', 'lineTo', 'fill', 'arc', 'save', 'restore', 'putImageData']) ctx[m] = () => {};
  ctx.stroke = () => strokes.push({ style: String(ctx.strokeStyle), alpha: Number(ctx.globalAlpha) });
  ctx.createImageData = () => ({ data: new Uint8ClampedArray(160 * 120 * 4) });
  return { ctx, strokes };
}

describe('Heartbeat echo', () => {
  const COLD = '#c7cdd1';
  const mount = (over: Partial<{ tier: HauntTier; echo: number; motionOff: boolean; calm: boolean }>) => {
    const f = fakeContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(f.ctx as never);
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    const raf = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => 1);
    render(<Heartbeat bpm={80} level={0.5} calm={false} sound={false} label="Proximity" tier="full" echo={0.5} motionOff {...over} />);
    return { ...f, raf };
  };

  it('draws a cold echo at 0.35 times strength in the full tier', () => {
    const { strokes, raf } = mount({ echo: 0.5 });
    const echo = strokes.filter((s) => s.style === COLD);
    expect(echo).toHaveLength(1);
    expect(echo[0].alpha).toBeCloseTo(0.175, 6);
    expect(strokes.some((x) => x.style === '#ffad2e')).toBe(true); // the main trace stays amber
    expect(raf).not.toHaveBeenCalled(); // still frame, no loop
  });

  it('draws no echo in calm, off, or when the echo is zero', () => {
    for (const over of [{ tier: 'calm' as const }, { tier: 'off' as const }, { echo: 0 }]) {
      const { strokes } = mount(over);
      expect(strokes.filter((s) => s.style === COLD)).toHaveLength(0);
    }
  });

  it('starts a frame loop only when motion is on', () => {
    const { raf } = mount({ motionOff: false });
    expect(raf).toHaveBeenCalled();
  });
});

describe('Noise', () => {
  it('draws one frame and starts no loop when still', () => {
    const { ctx } = fakeContext();
    const put = vi.fn();
    ctx.putImageData = put;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    const raf = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => 1);
    render(<Noise still />);
    expect(put).toHaveBeenCalledTimes(1);
    expect(raf).not.toHaveBeenCalled();
  });

  it('loops when not still', () => {
    const { ctx } = fakeContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    const raf = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => 1);
    render(<Noise />);
    expect(raf).toHaveBeenCalled();
  });
});
