import { useEffect, useRef, useState } from 'react'
import { TEMPLATE_EYES } from './PhotoCrop'

type Reason = 'denied' | 'none' | 'error'

interface Props {
  onCapture(url: string): void
  onUnavailable(reason: Reason): void
  onCancel(): void
}

const OUT_W = 768
const OUT_H = 1024

function reasonFor(err: unknown): Reason {
  const name = err instanceof DOMException || err instanceof Error ? err.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'none'
  return 'error'
}

export default function SelfieCamera({ onCapture, onUnavailable, onCancel }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [ready, setReady] = useState(false)
  const unavailableRef = useRef(onUnavailable)
  unavailableRef.current = onUnavailable

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }

  useEffect(() => {
    let cancelled = false
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      unavailableRef.current('none')
      return
    }
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        const v = videoRef.current
        if (v) {
          v.srcObject = stream
          void v.play().catch(() => undefined)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) unavailableRef.current(reasonFor(err))
      })
    return () => {
      cancelled = true
      stop()
    }
  }, [])

  const capture = () => {
    const v = videoRef.current
    if (!v || !v.videoWidth || !v.videoHeight) return
    const canvas = document.createElement('canvas')
    canvas.width = OUT_W
    canvas.height = OUT_H
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      unavailableRef.current('error')
      return
    }
    // cover-fit the source into 3:4
    const target = OUT_W / OUT_H
    const vw = v.videoWidth
    const vh = v.videoHeight
    let sw = vw
    let sh = vh
    if (vw / vh > target) sw = vh * target
    else sh = vw / target
    const sx = (vw - sw) / 2
    const sy = (vh - sh) / 2
    ctx.translate(OUT_W, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(v, sx, sy, sw, sh, 0, 0, OUT_W, OUT_H)
    canvas.toBlob(
      (blob) => {
        stop()
        if (!blob) {
          unavailableRef.current('error')
          return
        }
        onCapture(URL.createObjectURL(blob))
      },
      'image/jpeg',
      0.9,
    )
  }

  const ex = TEMPLATE_EYES.l[0] * 100
  const ex2 = TEMPLATE_EYES.r[0] * 100
  const ey = TEMPLATE_EYES.l[1] * 100

  return (
    <div style={{ display: 'grid', gap: 0 }}>
      <div className="cam">
        <video ref={videoRef} playsInline muted autoPlay onPlaying={() => setReady(true)} />
        {!ready && <p className="cam-wait">Allow the camera to take a selfie</p>}
        <svg
          className="cam-guide"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <ellipse cx="50" cy="46" rx="30" ry="38" />
          <line x1={ex - 4} y1={ey} x2={ex + 4} y2={ey} />
          <line x1={ex2 - 4} y1={ey} x2={ex2 + 4} y2={ey} />
        </svg>
      </div>
      <div className="cam-bar">
        <button type="button" className="cam-cancel" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="shutter" aria-label="Take photo" onClick={capture} disabled={!ready} />
        <span style={{ width: 64 }} aria-hidden="true" />
      </div>
    </div>
  )
}
