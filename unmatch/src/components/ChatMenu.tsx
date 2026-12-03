import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'

/** The "..." menu in a chat header. Unmatch asks once, then does it. */
export function ChatMenu({ name, onUnmatch }: { name: string; onUnmatch: () => void }) {
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) {
        setOpen(false)
        setConfirm(false)
      }
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && (setOpen(false), setConfirm(false))
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [open])
  return (
    <div className="chat-menu" ref={ref}>
      <button className="iconbtn" aria-label={`More options for ${name}`} aria-expanded={open} onClick={() => { setOpen((o) => !o); setConfirm(false) }}>
        <Icon name="more" size={26} stroke={3.2} />
      </button>
      {open && (
        <div className="chat-pop" role="menu">
          {confirm ? (
            <>
              <p>Unmatch {name}? This chat will be deleted.</p>
              <button role="menuitem" className="danger" onClick={() => { setOpen(false); setConfirm(false); onUnmatch() }} autoFocus>
                Unmatch
              </button>
              <button role="menuitem" onClick={() => setConfirm(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button role="menuitem" className="danger" onClick={() => setConfirm(true)} autoFocus>
              Unmatch {name}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
