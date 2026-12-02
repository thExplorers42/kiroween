/**
 * Every figure here carries the source URL it was verified against (checked 2026-12-02).
 * See .kiro/steering/scam-facts.md before adding or changing a number.
 */
export type Fact = { figure: string; text: string; source: string; url: string }

export const FACTS: Fact[] = [
  {
    figure: '$929M',
    text: 'lost to confidence and romance fraud in the US in 2025, across 23,159 complaints to the FBI.',
    source: 'FBI IC3 Internet Crime Report 2025',
    url: 'https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf',
  },
  {
    figure: '$7.7B',
    text: 'lost to internet crime in 2025 by people aged 60 and over, more than any other age group. That is 37% of all reported losses.',
    source: 'FBI IC3 Internet Crime Report 2025',
    url: 'https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf',
  },
  {
    figure: '£102M',
    text: 'lost to romance fraud in the UK in 2025. Reports rose 29%, and the average loss was about £9,500.',
    source: 'Report Fraud, City of London Police',
    url: 'https://www.reportfraud.police.uk/romance-fraud-costs-uk-victims-102-million/',
  },
  {
    figure: '24%',
    text: 'of people who lost money to a romance scam in 2022 paid with gift cards. Crypto and bank wires made up over 60% of the money lost.',
    source: 'FTC Data Spotlight, Feb 2023',
    url: 'https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2023/02/romance-scammers-favorite-lies-exposed',
  },
]

export const FTC_ADVICE_URL = 'https://consumer.ftc.gov/articles/what-you-need-know-about-romance-scams'

export type Region = 'US' | 'UK' | 'IN' | 'AU' | 'CA'
export type Resource = { name: string; what: string; url: string; phone?: string }

export const REGIONS: { id: Region; label: string }[] = [
  { id: 'US', label: 'United States' },
  { id: 'UK', label: 'United Kingdom' },
  { id: 'IN', label: 'India' },
  { id: 'AU', label: 'Australia' },
  { id: 'CA', label: 'Canada' },
]

export const RESOURCES: Record<Region, Resource[]> = {
  US: [
    { name: 'FTC ReportFraud', what: 'Report any scam to the Federal Trade Commission.', url: 'https://reportfraud.ftc.gov/' },
    { name: 'FBI IC3', what: 'Report internet crime, especially if you sent money or crypto.', url: 'https://www.ic3.gov/' },
  ],
  UK: [
    { name: 'Report Fraud', what: 'Replaced Action Fraud in December 2025. England, Wales and Northern Ireland.', url: 'https://www.reportfraud.police.uk/', phone: '0300 123 2040' },
  ],
  IN: [
    { name: 'National Cyber Crime Reporting Portal', what: 'Report online fraud to the Government of India.', url: 'https://cybercrime.gov.in/' },
    { name: 'Cyber fraud helpline', what: 'Call straight away if you lost money. Fast reports help freeze transfers.', url: 'tel:1930', phone: '1930' },
  ],
  AU: [
    { name: 'Scamwatch', what: 'Report a scam to the ACCC.', url: 'https://www.scamwatch.gov.au/report-a-scam' },
    { name: 'ReportCyber', what: 'If you lost money or personal details, report to police here.', url: 'https://www.cyber.gov.au/report-and-recover/report' },
  ],
  CA: [
    { name: 'Canadian Anti-Fraud Centre', what: 'Report fraud online or by phone.', url: 'https://reportcyberandfraud.canada.ca/', phone: '1-888-495-8501' },
  ],
}

export function guessRegion(): Region {
  const langs = (navigator.languages || [navigator.language || 'en-US']).map((l) => l.toUpperCase())
  for (const l of langs) {
    if (l.endsWith('-GB')) return 'UK'
    if (l.endsWith('-IN') || l.startsWith('HI')) return 'IN'
    if (l.endsWith('-AU')) return 'AU'
    if (l.endsWith('-CA')) return 'CA'
    if (l.endsWith('-US')) return 'US'
  }
  return 'US'
}

export const REVERSE_IMAGE = [
  { name: 'Google Lens', url: 'https://lens.google.com/' },
  { name: 'TinEye', url: 'https://tineye.com/' },
  { name: 'Bing Visual Search', url: 'https://www.bing.com/visualsearch' },
]

export const HARDEN_STEPS = [
  'Use photos that are not also on your Instagram, LinkedIn or Facebook.',
  'Crop out street signs, shop fronts, your car and your front door.',
  'Remove times and places from your prompts.',
  "Leave out pets' and family names. They answer security questions.",
  'Use a general job title, not your employer.',
  "Don't link other social accounts from your profile.",
  'Video call before you meet, and meet somewhere public.',
  "Never send money, gift cards or crypto to someone you haven't met.",
]
