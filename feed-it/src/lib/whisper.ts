import { useCallback, useEffect, useRef, useState } from 'react'
import type { Meal, Photo } from './types'
import { dueNotice, nextNoticeCheck, parseSent, storeSent, type Notice } from './notices'

/**
 * Local notifications and the install prompt.
 * Web Push is intentionally absent: it needs a VAPID key pair and a server
 * this repo does not have. See the README. Do not invent keys.
 */

const SENT_KEY = 'feedit-notices-v1'
const ASKED_KEY = 'feedit-whisper-asked'
const INSTALL_KEY = 'feedit-install-dismissed'

export type NotifyPermission = 'granted' | 'denied' | 'default' | 'unsupported'

interface InstallPrompt extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export interface WhisperUi {
  ask: boolean
  permission: NotifyPermission
  installed: boolean
  installOffer: boolean
  iosHint: boolean
  allow: () => Promise<void>
  dismissAsk: () => void
  install: () => Promise<void>
  dismissInstall: () => void
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Private mode: the ask simply won't persist.
  }
}

export function standalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = navigator as Navigator & { standalone?: boolean }
  const mq = window.matchMedia?.bind(window)
  return !!(mq?.('(display-mode: standalone)').matches || mq?.('(display-mode: fullscreen)').matches || nav.standalone)
}

export function iosDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function readPermission(): NotifyPermission {
  if (typeof Notification === 'undefined') return 'unsupported'
  if (iosDevice() && !standalone()) return 'unsupported'
  return Notification.permission
}

export function loadSent(): ReturnType<typeof parseSent> {
  return parseSent(readStorage(SENT_KEY))
}

export function rememberSent(mark: Notice): void {
  writeStorage(SENT_KEY, JSON.stringify(storeSent(loadSent(), mark)))
}

export function whisperAlreadyAsked(): boolean {
  return readStorage(ASKED_KEY) === '1'
}

/** Show one local notification. The service worker shows it when the page is installed; otherwise the page does. */
export async function showNotice(n: Notice): Promise<boolean> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false
  const tag = `feed-it-${n.kind}-${n.key}`
  try {
    // `ready` never resolves when no worker is registered (dev, or a blocked worker).
    // Only wait when this page is already controlled.
    const reg = navigator.serviceWorker?.controller ? await navigator.serviceWorker.ready : null
    if (reg?.active) {
      reg.active.postMessage({ type: 'feed-it-notify', title: n.title, body: n.body, tag })
      return true
    }
  } catch {
    // Fall through to the page notification.
  }
  try {
    new Notification(n.title, { body: n.body, icon: '/icon-192.png', tag })
    return true
  } catch {
    return false
  }
}

export function useWhispers(ready: boolean, photos: Photo[], meals: Meal[]): WhisperUi {
  const [ask, setAsk] = useState(false)
  const [permission, setPermission] = useState<NotifyPermission>('unsupported')
  const [installed, setInstalled] = useState(false)
  const [installEvent, setInstallEvent] = useState<InstallPrompt | null>(null)
  const [installDismissed, setInstallDismissed] = useState(false)
  const [ios, setIos] = useState(false)
  const photosRef = useRef(photos)
  const mealsRef = useRef(meals)
  photosRef.current = photos
  mealsRef.current = meals
  const busy = useRef(false)

  useEffect(() => {
    setPermission(readPermission())
    setInstalled(standalone())
    setIos(iosDevice())
    setInstallDismissed(readStorage(INSTALL_KEY) === '1')
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setInstallEvent(e as InstallPrompt)
    }
    const onInstalled = () => {
      setInstallEvent(null)
      setInstalled(true)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  useEffect(() => {
    if (!ready) return
    const perm = readPermission()
    setPermission(perm)
    if (perm !== 'default') return
    if (whisperAlreadyAsked()) return
    if (meals.length === 0 && !standalone()) return
    setAsk(true)
  }, [ready, meals.length])

  useEffect(() => {
    if (!ready) return
    let dead = false
    let timer = 0
    const tick = async () => {
      if (dead || busy.current) return
      busy.current = true
      try {
        if (readPermission() === 'granted') {
          const due = dueNotice(photosRef.current, mealsRef.current, Date.now(), loadSent())
          if (due && !dead) {
            const ok = await showNotice(due)
            if (ok) rememberSent(due)
          }
        }
      } finally {
        busy.current = false
      }
      if (dead) return
      const wait = Math.max(1500, nextNoticeCheck(photosRef.current, Date.now()) - Date.now())
      timer = window.setTimeout(tick, wait)
    }
    void tick()
    const onVis = () => {
      if (document.visibilityState !== 'visible') return
      window.clearTimeout(timer)
      void tick()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      dead = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [ready, photos, meals])

  const allow = useCallback(async () => {
    writeStorage(ASKED_KEY, '1')
    setAsk(false)
    if (typeof Notification === 'undefined') {
      setPermission('unsupported')
      return
    }
    try {
      const result = await Notification.requestPermission()
      setPermission(result)
    } catch {
      setPermission('denied')
    }
  }, [])

  const dismissAsk = useCallback(() => {
    writeStorage(ASKED_KEY, '1')
    setAsk(false)
  }, [])

  const dismissInstall = useCallback(() => {
    writeStorage(INSTALL_KEY, '1')
    setInstallDismissed(true)
    setInstallEvent(null)
  }, [])

  const install = useCallback(async () => {
    const ev = installEvent
    if (!ev) return
    try {
      await ev.prompt()
      const choice = await ev.userChoice
      if (choice.outcome === 'accepted') setInstalled(true)
    } catch {
      // The browser refused the prompt. The menu install path still exists.
    }
    setInstallEvent(null)
  }, [installEvent])

  const installOffer = !!installEvent && !installDismissed && !installed
  const iosHint = ios && !installed && !installDismissed && !installOffer

  return { ask: ask && !installOffer && !iosHint, permission, installed, installOffer, iosHint, allow, dismissAsk, install, dismissInstall }
}
