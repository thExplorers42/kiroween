import { useEffect, useState } from 'react'
import { place, type Face } from './CompositeFace'

/**
 * A profile photo that is never quite one person. Several faces, aligned on the eyes,
 * cross-fade so slowly that at almost any moment you are looking at a blend.
 * Nothing is labelled; you only notice if you keep looking.
 */
export function DriftFace({ faces, hold = 5200, alt, className }: { faces: Face[]; hold?: number; alt: string; className?: string }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (faces.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setI((n) => (n + 1) % faces.length), hold)
    return () => clearInterval(t)
  }, [faces.length, hold])
  return (
    <div className={`drift${className ? ' ' + className : ''}`} role="img" aria-label={alt}>
      <div className="drift-in">
        {faces.map((f, n) => (
          <img key={f.src} src={f.src} alt="" draggable={false} style={{ ...place(f), opacity: n === i ? 1 : 0 }} />
        ))}
      </div>
    </div>
  )
}
