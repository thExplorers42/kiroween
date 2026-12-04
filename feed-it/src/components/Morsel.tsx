import { POSES, type Pose } from '../lib/pose'
import type { Balance, Mood } from '../lib/types'

export type { Pose }
export { POSES }

interface Props {
  mood: Mood
  /** Kept for callers; Morsel's looks never change with what you eat. */
  balance?: Balance
  chewing?: boolean
  mouthOpen?: boolean
  size?: number
  /** -1..1: leans toward the photos when it has its eye on them */
  look?: number
  label?: string
  className?: string
  /** Set when the moment picks a face. Otherwise the mood chooses. */
  pose?: Pose
}

/** Which clay pose to show. Shape and size never change; only the pose does. */
export function poseFor(mood: Mood, chewing?: boolean, mouthOpen?: boolean): Pose {
  if (chewing) return 'chewing'
  if (mouthOpen) return 'open'
  if (mood === 'hungry' || mood === 'ravenous') return 'hungry'
  if (mood === 'sleepy') return 'sleepy'
  if (mood === 'peckish') return 'peckish'
  return 'content'
}

const LABEL: Record<Pose, string> = {
  content: 'Morsel, sitting happily',
  open: 'Morsel, mouth open, waiting for food',
  chewing: 'Morsel, chewing',
  hungry: 'Morsel, nibbling one of your photos',
  sleepy: 'Morsel, dozing',
  peckish: 'Morsel, wondering',
  kind: 'Morsel, content with the plate',
  pleased: 'Morsel, pleased with an honest plate',
  wary: 'Morsel, unsure the portions match the photo',
  proud: 'Morsel, holding the wax for today’s jar',
  glad: 'Morsel, glad you came back',
}

// Warm the cache so pose swaps never flash.
if (typeof window !== 'undefined') {
  for (const p of POSES) {
    const i = new Image()
    i.src = `/morsel/${p}.webp`
  }
}

/**
 * Morsel, a small clay creature. Cute first, mischievous second: when a plate goes unfed it
 * grabs one of your photos and takes a bite out of it.
 */
export function Morsel({ mood, chewing, mouthOpen, size = 220, look = 0, label, className, pose: poseProp }: Props) {
  const pose = poseProp ?? poseFor(mood, chewing, mouthOpen)
  return (
    <div
      className={`morsel pose-${pose} mood-${mood}${className ? ` ${className}` : ''}`}
      style={{ width: size, height: size, ['--look' as string]: look }}
      role="img"
      aria-label={label ?? LABEL[pose]}
    >
      <img src={`/morsel/${pose}.webp`} alt="" width={size} height={size} draggable={false} />
    </div>
  )
}
