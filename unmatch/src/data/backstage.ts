import type { StageId } from '../lib/beats'
import type { FlagId } from '../lib/redflags'

export type Citation = {
  id: 'debruine2002' | 'debruine2005' | 'pankajakshan2026'
  authors: string
  title: string
  journal: string
  year: number
  volume: string
  pages: string
  doi: string
  url: string
  /** ISO date the URL was last read. Must be on or after the last edit of the claim text that uses it. */
  checked: string
}

export const CITATIONS: Citation[] = [
  {
    id: 'debruine2002',
    authors: 'DeBruine LM',
    title: 'Facial resemblance enhances trust',
    journal: 'Proceedings of the Royal Society B',
    year: 2002,
    volume: '269(1498)',
    pages: '1307-1312',
    doi: '10.1098/rspb.2002.2034',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC1691034/',
    checked: '2026-12-02',
  },
  {
    id: 'debruine2005',
    authors: 'DeBruine LM',
    title: 'Trustworthy but not lust-worthy: context-specific effects of facial resemblance',
    journal: 'Proceedings of the Royal Society B',
    year: 2005,
    volume: '272(1566)',
    pages: '919-922',
    doi: '10.1098/rspb.2004.3003',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC1564091/',
    checked: '2026-12-02',
  },
  {
    id: 'pankajakshan2026',
    authors: 'Interviews with 145 scam insiders',
    title: "Love, Lies, and Language Models: Investigating AI's Role in Romance-Baiting Scams",
    journal: 'arXiv preprint 2512.16280',
    year: 2025,
    volume: '',
    pages: '',
    doi: '10.48550/arXiv.2512.16280',
    url: 'https://arxiv.org/abs/2512.16280',
    checked: '2026-12-02',
  },
]

export const FACE_EXPLANATION = {
  lead: 'The match face is a stranger blended with you. In lab studies, faces edited to look like the viewer were rated as more trustworthy.',
  findings: {
    debruine2002: 'In a two-person trust game, partners whose faces were edited to resemble the player were trusted more often.',
    debruine2005: 'Faces edited to resemble the viewer were judged more trustworthy, but less attractive for a short-term relationship.',
  },
  readingLine: 'What that means for a con: trust matters more than attraction.',
  ownReadingTag: 'A con needs trust more than it needs attraction.',
  scopeNote: 'Both studies used edited photographs in a lab. They were not about scammers.',
  madeOnDevice: 'Made on this device from your photo. Nothing was uploaded.',
} as const

export const STAGE_FLAG_IDS: Record<StageId, FlagId[]> = {
  mirroring: ['mirroring'],
  love_bombing: ['love_bombing'],
  isolation: ['off_platform', 'secrecy'],
  emergency: ['emergency'],
  money: ['money_request', 'gift_cards'],
}

export const STAT_LABELS = {
  builtIn: 'Built in',
  measuredOn: 'Measured on this device',
  detailsUsed: 'Public details used',
  photosUploaded: 'Photos uploaded',
  photoNeverLeft: 'Your photo never left this device.',
} as const

export const PRECOGNITION_COPY = {
  explainStaged:
    'The early timestamps are a staged effect made by Unmatch. A real match cannot know your message before you send it.',
  explainPlanned:
    'The match could "answer" before you because every line came from a plan built in advance from your public profile.',
  /** Dropped by `getScriptedClaim` if the citation is missing or unchecked. */
  scriptedClaim: {
    citationId: 'pankajakshan2026' as const,
    text: 'Researchers who interviewed 145 insiders found that 87% of scam labor was systematized conversational tasks.',
  },
  closingFlagId: 'mirroring' as FlagId,
} as const

export const UI = {
  title: 'How the con was built',
  intro: 'Here is the raw material, the plan and the tricks, in the order they ran.',
  headings: {
    stats: 'Build stats',
    face: 'The face',
    timeline: 'The playbook',
    precog: 'Before you typed',
  },
  scriptLine: 'Script line',
  sentToYou: 'Sent to you',
  reached: 'You reached this stage',
  notReached: 'Not reached in your chat',
  scriptOnly: 'Script only, no profile detail',
  whatToDo: 'What to do',
  flagsLabel: 'Matching warning signs',
  skippedChat: 'The chat was skipped, so no message was stamped early.',
  leavesSite: 'Opens another site in a new tab. This leaves Unmatch.',
  underOneSecond: 'under 1 s',
  captions: { stranger: 'Stranger', blend: 'Blend', you: 'You' },
  alts: {
    stranger: 'Stranger: the base face the clone starts from',
    blend: 'Blend: the stranger face mixed with yours',
    you: 'You: your own photo, unchanged',
  },
  youMissing: 'Your photo could not be shown',
  primary: 'See what a scammer could copy',
  back: 'Back to the reveal',
  citationsHeading: 'Sources',
} as const

export function stampedBefore(n: number) {
  return n === 1 ? '1 message was stamped before yours.' : `${n} messages were stamped before yours.`
}
export function finishedCount(m: number) {
  return `${m} of them finished your sentence before you sent it.`
}

/** The research claim, or null when its citation is absent or has no checked date (Req 5.9). */
export function getScriptedClaim(citations: Citation[] = CITATIONS) {
  const c = citations.find((x) => x.id === PRECOGNITION_COPY.scriptedClaim.citationId)
  if (!c || !c.checked) return null
  return { text: PRECOGNITION_COPY.scriptedClaim.text, citation: c }
}
