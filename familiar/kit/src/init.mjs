// familiar init: make an existing Kiro project ghost-ready.
// Writes steering for the ghost's voice and the spec conventions, plus a v1 hooks file
// that recompiles the ghost when specs change. Never overwrites existing files.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export function initProject({ dir = '.', name = 'Wisp', src = 'src', out = 'public', kitCmd = 'npx familiar' } = {}) {
  const root = resolve(dir);
  const kiro = join(root, '.kiro');
  const files = {
    'steering/ghost-voice.md': `---
inclusion: fileMatch
fileMatchPattern: ["**/requirements.md", "**/bugfix.md", "familiar.rewrites.json"]
familiar: persona
---

# Ghost voice: ${name}

Familiar reads this file to set the ghost's name, voice and fallback lines. Kiro reads it when you edit specs or error copy.

## Persona

- Name: ${name}
- Pronoun: they
- Tagline: Haunts this app. Knows where the creaky floorboards are.
- Greeting: Boo. I'm ${name}. I read this app's specs so you don't have to.

## Voice

- Mischievous but kind. The joke is on the app, never on the user.
- Short sentences. Plain words.
- The fix is literal: the exact format, button or example.

## Never

- Blame the user or say "simply" or "just".
- Joke about money, health or anything the user cannot change.

## Quips

- That one flickered out. Let's relight it.
- A draft got into the form.
- Spooky, but fixable.
`,
    'steering/error-copy.md': `---
inclusion: fileMatch
fileMatchPattern: ["**/requirements.md", "**/bugfix.md"]
---

# Familiar spec conventions

The ghost guide is compiled from specs by \`familiar build\`. Write specs so it can read them:

- Under each \`### Requirement N: Title\` add \`<!-- familiar: anchor="#element-id" title="Friendly title" -->\`. Add \`when="you chose X"\` for parts that appear conditionally, and \`tour="off"\` for requirements that should give contextual hints but not be a tour stop.
- Each user-facing error is an EARS criterion that quotes the exact string: \`IF <condition>, THEN THE <System> SHALL show the error "<CODE>: <message>"\`.
- Under it: \`- Fix: <what the user should do, with an example>\` and \`- Field: #input-id\`. Optional \`- Hint: <tip>\` becomes a tour tip.
- Plain-language terms in a steering file's \`## Glossary\` (\`- **Term**: definition\`) become the ghost's jargon decoder.
`,
    'hooks/familiar.json': JSON.stringify({
      version: 'v1',
      hooks: [
        {
          name: `Recompile ${name} when a spec or steering file changes`,
          description: 'Keep familiar.manifest.json in step with the specs so the ghost never says something the spec no longer says.',
          trigger: 'PostFileSave',
          matcher: '\\.kiro/(specs|steering)/.*\\.md$',
          action: { type: 'command', command: `${kitCmd} build --kiro .kiro --out ${out}` },
          timeout: 60,
        },
        {
          name: 'Audit error strings on save',
          description: 'List coded error strings in the source that no spec describes, so the ghost does not have to guess their fix.',
          trigger: 'PostFileSave',
          matcher: `^${src.replace(/[.*+?^$()|[\]\\]/g, '\\$&')}/.*\\.(js|ts|tsx|jsx|html|vue|svelte)$`,
          action: { type: 'command', command: `${kitCmd} audit --kiro .kiro --src ${src}` },
          timeout: 30,
        },
      ],
    }, null, 2) + '\n',
  };
  const created = [];
  const skipped = [];
  for (const [rel, body] of Object.entries(files)) {
    const p = join(kiro, rel);
    if (existsSync(p)) { skipped.push(p); continue; }
    mkdirSync(join(p, '..'), { recursive: true });
    writeFileSync(p, body);
    created.push(p);
  }
  const snippet = `<familiar-ghost manifest="/familiar.manifest.json" endpoint="/api/familiar"></familiar-ghost>\n<script src="/familiar.js" defer></script>`;
  return { created, skipped, snippet };
}
