// Re-run the vision model on every bundled sample photo and save the analyses that
// demo mode uses offline. Usage (Node 22+):
//   AZURE_FOUNDRY_OPENAI_V1=... AZURE_FOUNDRY_KEY=... node --experimental-strip-types scripts/cache-samples.mts [name ...]
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { analyzeImage } from '../api/analyze.ts'

const root = new URL('..', import.meta.url).pathname
const outFile = `${root}src/data/sample-analyses.json`
const out: Record<string, unknown> = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : {}
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['breakfast', 'lunch', 'snack', 'dinner', 'latenight', 'dal']
const { AZURE_FOUNDRY_OPENAI_V1: base, AZURE_FOUNDRY_KEY: key } = process.env
if (!base || !key) throw new Error('Set AZURE_FOUNDRY_OPENAI_V1 and AZURE_FOUNDRY_KEY')

for (const n of names) {
  const img = readFileSync(`${root}public/samples/${n}.jpg`).toString('base64')
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const r = await analyzeImage(`data:image/jpeg;base64,${img}`, base, key)
      out[n] = { ...r, source: 'sample' }
      writeFileSync(outFile, JSON.stringify(out, null, 1))
      console.log(n, r.estimateKcal, 'kcal,', r.items.length, 'items')
      break
    } catch (e) {
      console.log(n, String(e), '- retrying in 15s')
      await new Promise((res) => setTimeout(res, 15_000))
    }
  }
}
