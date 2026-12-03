type Name =
  | 'cards' | 'chat' | 'shield' | 'user' | 'heart' | 'x' | 'back' | 'send' | 'lock' | 'check'
  | 'share' | 'camera' | 'pin' | 'briefcase' | 'sliders' | 'refresh' | 'external' | 'download' | 'image' | 'more'

const P: Record<Name, string> = {
  cards: 'M7 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm-4 3v10M21 7v10',
  chat: 'M4 5h16v11H9l-5 4V5Z',
  shield: 'M12 3 5 6v6c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6l-7-3Zm-3 9 2 2 4-4',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8c.8-3.4 3.6-5.5 7-5.5s6.2 2.1 7 5.5',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z',
  x: 'M6 6l12 12M18 6 6 18',
  back: 'M15 5l-7 7 7 7',
  send: 'M5 12h13M13 6l6 6-6 6',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z',
  check: 'M5 12.5 10 17l9-10',
  share: 'M12 4v11M7 9l5-5 5 5M5 14v5h14v-5',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4V8Zm8 9a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z',
  pin: 'M12 21s6-5.4 6-11a6 6 0 1 0-12 0c0 5.6 6 11 6 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  briefcase: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  sliders: 'M5 7h9M18 7h1M5 17h3M12 17h7M16 5v4M10 15v4',
  refresh: 'M19 8a7.5 7.5 0 1 0 1 6M19 4v4h-4',
  external: 'M14 5h5v5M19 5l-8 8M17 14v5H5V7h5',
  download: 'M12 4v11M7 10l5 5 5-5M5 19h14',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9.5a1.5 1.5 0 1 0 0-.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
}

export function Icon({ name, size = 24, stroke = 2, fill = 'none', className }: { name: Name; size?: number; stroke?: number; fill?: string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={P[name]} />
    </svg>
  )
}
