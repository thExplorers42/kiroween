// Generate one image with FLUX.2-pro on Azure AI Foundry.
// usage: node scripts/art/flux.mjs <out.png> <width> <height> <prompt-file> [reference.png ...]
// Reads AZURE_FOUNDRY_RESOURCE / AZURE_FOUNDRY_KEY from the environment (source ~/.config/azure-burst/foundry.env).
import { readFileSync, writeFileSync } from 'node:fs'
const [out, w, h, promptFile, ...refs] = process.argv.slice(2)
const { AZURE_FOUNDRY_RESOURCE: res, AZURE_FOUNDRY_KEY: key } = process.env
if (!res || !key) throw new Error('Foundry env not set')
const body = { model: 'FLUX.2-pro', prompt: readFileSync(promptFile, 'utf8').trim(), width: Number(w), height: Number(h), ...JSON.parse(process.env.FLUX_EXTRA || '{}') }
refs.forEach((r, i) => (body[i ? `input_image_${i + 1}` : 'input_image'] = readFileSync(r).toString('base64')))
const r = await fetch(`https://${res}.services.ai.azure.com/providers/blackforestlabs/v1/flux-2-pro?api-version=preview`, {
  method: 'POST',
  headers: { 'api-key': key, 'content-type': 'application/json' },
  body: JSON.stringify(body),
})
const j = await r.json().catch(() => ({}))
if (!r.ok || !j.data?.[0]?.b64_json) {
  console.error('FLUX failed', r.status, JSON.stringify(j).slice(0, 400))
  process.exit(1)
}
writeFileSync(out, Buffer.from(j.data[0].b64_json, 'base64'))
console.log('wrote', out)
