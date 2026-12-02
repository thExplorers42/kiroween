import { Icon } from './Icon'
import type { Screen } from '../app/App'

const TABS: { id: Screen; label: string; icon: 'cards' | 'chat' | 'shield' | 'user' }[] = [
  { id: 'discover', label: 'Discover', icon: 'cards' },
  { id: 'chats', label: 'Matches', icon: 'chat' },
  { id: 'safety', label: 'Scam check', icon: 'shield' },
  { id: 'profile', label: 'Profile', icon: 'user' },
]

export function TabBar({ current, onGo, unread }: { current: Screen; onGo: (s: Screen) => void; unread: boolean }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((t) => (
        <button key={t.id} className="tab" aria-current={current === t.id ? 'page' : undefined} onClick={() => onGo(t.id)}>
          <Icon name={t.icon} size={24} stroke={current === t.id ? 2.4 : 1.9} />
          {t.label}
          {t.id === 'chats' && unread && <span className="dot" aria-label="New match" />}
        </button>
      ))}
    </nav>
  )
}
