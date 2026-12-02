import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'

export type CameraStatus = 'idle' | 'starting' | 'live' | 'denied' | 'unavailable'

const DENIED = new Set(['NotAllowedError', 'SecurityError', 'PermissionDeniedError'])

export function classifyCameraError(err: unknown): CameraStatus {
  try {
    const name = typeof err === 'object' && err !== null ? (err as { name?: unknown }).name : undefined
    return typeof name === 'string' && DENIED.has(name) ? 'denied' : 'unavailable'
  } catch {
    return 'unavailable'
  }
}

export function cameraSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  return !!window.isSecureContext && !!navigator.mediaDevices?.getUserMedia
}

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop())
}

export function useCamera(opts?: { autoStart?: boolean }): {
  status: CameraStatus
  videoRef: RefObject<HTMLVideoElement>
  start(): Promise<void>
  stop(): void
  capture(): Promise<Blob | null>
} {
  const autoStart = !!opts?.autoStart
  const [status, setStatus] = useState<CameraStatus>('idle')
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const aliveRef = useRef(true)
  const genRef = useRef(0)
  const startingRef = useRef(false)
  const resumeRef = useRef(false)

  const attach = useCallback(async (stream: MediaStream) => {
    const video = videoRef.current
    if (!video) return
    video.muted = true
    video.playsInline = true
    video.srcObject = stream
    try {
      await video.play()
    } catch {
      // A play() interrupted by a new load is not a camera failure.
    }
  }, [])

  const release = useCallback(() => {
    stopStream(streamRef.current)
    streamRef.current = null
    const video = videoRef.current
    if (video) video.srcObject = null
  }, [])

  const start = useCallback(async () => {
    if (startingRef.current || streamRef.current) return
    if (!cameraSupported()) {
      setStatus('unavailable')
      return
    }
    const gen = ++genRef.current
    startingRef.current = true
    resumeRef.current = false
    setStatus('starting')
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
        audio: false,
      })
    } catch (err) {
      if (gen === genRef.current && aliveRef.current) {
        startingRef.current = false
        setStatus(classifyCameraError(err))
      }
      return
    }
    if (gen !== genRef.current || !aliveRef.current) {
      stopStream(stream)
      return
    }
    streamRef.current = stream
    startingRef.current = false
    await attach(stream)
    if (gen !== genRef.current || !aliveRef.current) return
    setStatus('live')
  }, [attach])

  const stop = useCallback(() => {
    genRef.current++
    startingRef.current = false
    resumeRef.current = false
    release()
    if (aliveRef.current) setStatus('idle')
  }, [release])

  // Mount, unmount, and the page going to the background.
  useEffect(() => {
    aliveRef.current = true
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (streamRef.current || startingRef.current) {
          resumeRef.current = true
          genRef.current++
          startingRef.current = false
          release()
          setStatus('idle')
        }
      } else if (resumeRef.current) {
        resumeRef.current = false
        void start()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      aliveRef.current = false
      genRef.current++
      startingRef.current = false
      resumeRef.current = false
      document.removeEventListener('visibilitychange', onVisibility)
      release()
    }
  }, [release, start])

  // The <video> may mount after the stream arrived.
  useEffect(() => {
    const video = videoRef.current
    if (status === 'live' && streamRef.current && video && video.srcObject !== streamRef.current) {
      void attach(streamRef.current)
    }
  }, [status, attach])

  useEffect(() => {
    if (!autoStart) return
    let cancelled = false
    void (async () => {
      try {
        const res = await navigator.permissions?.query({ name: 'camera' as PermissionName })
        if (!cancelled && res?.state === 'granted') await start()
      } catch {
        // Firefox and Safari may throw: stay idle and let the shutter ask.
      }
    })()
    return () => {
      cancelled = true
    }
  }, [autoStart, start])

  const capture = useCallback(async (): Promise<Blob | null> => {
    const video = videoRef.current
    if (!streamRef.current || !video) return null
    const w = video.videoWidth
    const h = video.videoHeight
    if (!w || !h) return null
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(video, 0, 0, w, h)
    return new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9))
  }, [])

  return { status, videoRef, start, stop, capture }
}
