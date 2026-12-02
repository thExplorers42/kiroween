import { useEffect, useRef, useState } from 'react'
import type { Eyes } from '../lib/types'

/** Where the guide asks you to put your eyes. The face shader aligns on these. */
export const TEMPLATE_EYES: Eyes = { l: [0.4, 0.4], r: [0.6, 0.4] }
const OUT_W = 768
const OUT_H = 1024

type Props = { src: string; onDone: (url: string) => void; onCancel: () => void }

/** On-device crop: drag to move, slider or wheel to zoom. Output is a new blob URL; nothing is uploaded. */
export function PhotoCrop({ src, onDone, onCancel }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null)
  const [size, setSize] = useState({ w: 300, h: 400 })
  const [zoom, setZoom] = useState(1.2)
  const [t, setT] = useState({ x: 0, y: 0 })
  const drag = useRef<{ id: number; x: number; y: number; tx: number; ty: number } | null>(null)

  useEffect(() => {
    const el = frame.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const base = nat ? Math.max(size.w / nat.w, size.h / nat.h) : 1
  const s = base * zoom
  const clamp = (x: number, y: number) => {
    if (!nat) return { x, y }
    const mx = Math.max(0, (nat.w * s - size.w) / 2)
    const my = Math.max(0, (nat.h * s - size.h) / 2)
    return { x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) }
  }
  const pos = clamp(t.x, t.y)

  const exportCrop = () => {
    const img = imgRef.current
    if (!img || !nat) return
    const c = document.createElement('canvas')
    c.width = OUT_W
    c.height = OUT_H
    const g = c.getContext('2d')!
    const f = OUT_W / size.w
    g.drawImage(img, (size.w / 2 + pos.x - (nat.w * s) / 2) * f, (size.h / 2 + pos.y - (nat.h * s) / 2) * f, nat.w * s * f, nat.h * s * f)
    c.toBlob((b) => b && onDone(URL.createObjectURL(b)), 'image/jpeg', 0.9)
  }

  const ex = (TEMPLATE_EYES.l[0] * 100).toFixed(1)
  const ex2 = (TEMPLATE_EYES.r[0] * 100).toFixed(1)
  const ey = (TEMPLATE_EYES.l[1] * 100).toFixed(1)

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div
        ref={frame}
        className="crop"
        onPointerDown={(e) => {
          ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: pos.x, ty: pos.y }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d || d.id !== e.pointerId) return
          setT({ x: d.tx + e.clientX - d.x, y: d.ty + e.clientY - d.y })
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onWheel={(e) => setZoom((z) => Math.max(1, Math.min(4, z - e.deltaY * 0.002)))}
        role="application"
        aria-label="Photo crop area. Drag to move your photo."
        tabIndex={0}
        onKeyDown={(e) => {
          const step = 12
          if (e.key === 'ArrowLeft') setT({ x: pos.x - step, y: pos.y })
          if (e.key === 'ArrowRight') setT({ x: pos.x + step, y: pos.y })
          if (e.key === 'ArrowUp') setT({ x: pos.x, y: pos.y - step })
          if (e.key === 'ArrowDown') setT({ x: pos.x, y: pos.y + step })
        }}
      >
        <img
          ref={imgRef}
          src={src}
          alt=""
          onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          style={nat ? { width: nat.w * s, height: nat.h * s, transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))` } : { opacity: 0 }}
        />
        <svg viewBox="0 0 100 133.33" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <mask id="oval">
              <rect width="100" height="133.33" fill="white" />
              <ellipse cx="50" cy="62" rx="27" ry="37" fill="black" />
            </mask>
          </defs>
          <rect width="100" height="133.33" fill="rgba(0,0,0,0.45)" mask="url(#oval)" />
          <ellipse cx="50" cy="62" rx="27" ry="37" fill="none" stroke="white" strokeWidth="0.6" strokeDasharray="2 1.5" />
          <circle cx={ex} cy={Number(ey) * 1.3333} r="1.6" fill="none" stroke="white" strokeWidth="0.6" />
          <circle cx={ex2} cy={Number(ey) * 1.3333} r="1.6" fill="none" stroke="white" strokeWidth="0.6" />
        </svg>
        <div className="crop-hint">Drag so your eyes sit in the two circles</div>
      </div>
      <label className="field">
        <span className="small muted">Zoom</span>
        <input className="zoom" type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
      </label>
      <div className="grid2">
        <button className="btn ghost" onClick={onCancel}>
          Choose another
        </button>
        <button className="btn" onClick={exportCrop} disabled={!nat}>
          Use this photo
        </button>
      </div>
    </div>
  )
}
