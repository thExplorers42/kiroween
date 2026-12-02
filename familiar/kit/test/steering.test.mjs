import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSteering, buildManifest, DEFAULT_QUIPS } from '../src/compile.mjs';

const persona = (src, name = 'ghost-voice.md') => parseSteering([{ name, src }]);

test('a non-persona file contributes only glossary bullets', () => {
  const r = parseSteering([{ name: 'tech.md', src: '# Tech\n\n## Voice\n\n- be loud\n\n## Never\n\n- swear\n\n## Quips\n\n- "hi"\n\n## Glossary\n\n- **API**: a way in\n' }]);
  assert.deepEqual([r.voice, r.never, r.quips], [[], [], []]);
  assert.deepEqual(r.glossary, [{ term: 'API', definition: 'A way in.' }]);
});

test('persona is recognised by `familiar: persona` front matter and by a ghost* or familiar* file name', () => {
  const body = '## Voice\n\n- dry\n';
  assert.deepEqual(persona('---\nfamiliar: persona\n---\n' + body, 'anything.md').voice, ['dry']);
  assert.deepEqual(persona(body, 'ghost-voice.md').voice, ['dry']);
  assert.deepEqual(persona(body, 'Familiar-notes.md').voice, ['dry']);
  assert.deepEqual(persona(body, 'notes.md').voice, []);
});

test('heading matching two sections uses glossary, persona, voice, never, quip, tour order in that order', () => {
  // "Voice terms" matches glossary and voice: glossary wins.
  let r = persona('## Voice terms\n\n- **Boo**: a greeting\n');
  assert.equal(r.glossary.length, 1);
  assert.deepEqual(r.voice, []);
  // "Persona voice" matches persona and voice: persona wins.
  r = persona('## Persona voice\n\n- Name: Edith\n');
  assert.equal(r.persona.name, 'Edith');
  assert.deepEqual(r.voice, []);
  // "Voice: never avoid" matches voice and never: voice wins.
  r = persona('## Voice never\n\n- soft\n');
  assert.deepEqual([r.voice, r.never], [['soft'], []]);
  // "Never quips" matches never and quip: never wins.
  r = persona('## Never quips\n\n- rude\n');
  assert.deepEqual([r.never, r.quips], [['rude'], []]);
  // "Quip order" matches quip and tour order: quip wins.
  r = persona('## Quip order\n\n- "Boo"\n');
  assert.deepEqual([r.quips, r.tourOrder], [['Boo'], []]);
});

test('persona keys are lowercased and quip quotes are removed', () => {
  const r = persona('## Persona\n\n- **Name**: Edith\n- Tagline: Your guide\n\n## Quips\n\n- "Tea first."\n');
  assert.deepEqual(r.persona, { name: 'Edith', tagline: 'Your guide' });
  assert.deepEqual(r.quips, ['Tea first.']);
});

test('app name and description come from `app` and `description` front matter, else heading and first paragraph', () => {
  let r = parseSteering([{ name: 'product.md', src: '---\napp: Front App\ndescription: From front matter\n---\n# Product: Heading App\n\nParagraph.\n' }]);
  assert.deepEqual(r.app, { name: 'Front App', description: 'From front matter' });
  r = parseSteering([{ name: 'product.md', src: '# Product: Heading App\n\nFirst paragraph here.\n\n## More\n\ntext\n' }]);
  assert.deepEqual(r.app, { name: 'Heading App', description: 'First paragraph here.' });
  r = parseSteering([{ name: 'other.md', src: '# Other\n\nText\n' }]);
  assert.deepEqual(r.app, { name: '', description: '' });
});

test('defaults: Wisp, it, Your mischievous guide, six default quips, This app', () => {
  const m = buildManifest({ specs: [], steering: parseSteering([]) });
  assert.equal(m.persona.name, 'Wisp');
  assert.equal(m.persona.pronoun, 'it');
  assert.equal(m.persona.tagline, 'Your mischievous guide');
  assert.equal(m.persona.quips.length, 6);
  assert.deepEqual(m.persona.quips, DEFAULT_QUIPS);
  assert.equal(m.app.name, 'This app');
});

test('persona headings route by unanchored substring: `Invoice` lands in voice (pinned: design lists substring routing as unintended)', () => {
  assert.deepEqual(persona('## Invoice notes\n\n- Be kind\n').voice, ['Be kind']);
  assert.deepEqual(persona('## Standard tone\n\n- Be brief\n').voice, ['Be brief']);
  // The design also names `Guidelines` as routed to quips. It is not: the quips pattern is \b(quips?|lines|greetings?)\b
  // and `lines` inside `Guidelines` has no word boundary, so nothing is collected.
  const g = persona('## Guidelines\n\n- Be kind\n');
  assert.deepEqual([g.quips, g.voice, g.never], [[], [], []]);
});
