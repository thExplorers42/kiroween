import { useState } from 'react'
import { useStore } from '../lib/store'
import { Morsel } from '../components/Morsel'
import { copy } from '../copy'
import type { Mood } from '../lib/types'

const MOODS: Mood[] = ['content', 'hungry', 'full']
const BAL = [
  { veg: 0, protein: 0, fibre: 0, variety: 0, groups: [] },
  { veg: 0, protein: 0.3, fibre: 0.2, variety: 0.2, groups: [] },
  { veg: 0.8, protein: 0.8, fibre: 0.7, variety: 0.8, groups: ['veg', 'protein', 'grain', 'fruit'] as never },
]

export function Onboarding() {
  const s = useStore()
  const [i, setI] = useState(0)
  const step = copy.onboarding[i]
  const last = i === copy.onboarding.length - 1
  return (
    <main className="onboarding">
      <div className="onb-creature">
        <Morsel mood={MOODS[i]} balance={BAL[i]} size={210} look={i === 1 ? 0.7 : 0} />
      </div>
      <p className="eyebrow">{copy.tagline}</p>
      <h1>{step.title}</h1>
      <p className="onb-body">{step.body}</p>
      <div className="dots" aria-hidden="true">
        {copy.onboarding.map((_, j) => (
          <i key={j} className={j === i ? 'on' : ''} />
        ))}
      </div>
      <div className="onb-actions">
        {!last ? (
          <>
            <button className="btn primary" onClick={() => setI(i + 1)}>
              {i === 0 ? copy.onboardingStart : 'Next'}
            </button>
            <button className="link" onClick={() => s.loadDemo()}>
              Skip to a sample day
            </button>
          </>
        ) : (
          <>
            <button className="btn primary" onClick={() => s.loadDemo()}>
              {copy.onboardingDemo}
            </button>
            <button className="btn" onClick={() => s.updateSettings({ onboarded: true })}>
              {copy.onboardingSkip}
            </button>
          </>
        )}
      </div>
    </main>
  )
}
