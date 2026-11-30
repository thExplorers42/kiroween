# Skills

Shared agent skills for the Kiroween 2026 entries. Folder names under “Used by” are the entry directories at the repository root.

Skills with no license, or only a frontmatter license and no LICENSE file, are third-party or local copies included as found. Check the `SOURCE.txt` (and `LICENSE` / `NOTICE` when present) in each folder before redistributing further.

## Horror (found for this hackathon)

| Skill | What it does | Source / license | Used by |
| --- | --- | --- | --- |
| [analog-occultism](analog-occultism/) | Near-black archival CRT art direction with one cold accent and scanlines in the layout | [magnus919/agent-skills](https://github.com/magnus919/agent-skills/tree/main/analog-occultism), MIT | doppel, familiar, twin-kit |
| [crt-shader](crt-shader/) | WebGL CRT shader (React and three.js) | [OutThisLife/crt-shader](https://github.com/OutThisLife/crt-shader/tree/main/skills/crt-shader), MIT | doppel, familiar, twin-kit, it-follows |
| [footage-effects](footage-effects/) | Tested CRT, glitch, chromatic-split and photocopy recipes for video; short glitch hits | [vargHQ/skills](https://github.com/vargHQ/skills/tree/main/footage-effects), MIT | unmatch, it-follows, demo videos |
| [horror-style](horror-style/) | Familiar things made wrong; sickly greens and analog props (written for Blender, useful for app mood) | [arjun988/blender-skills](https://github.com/arjun988/blender-skills/tree/main/.claude/skills/horror-style), MIT | house-spirit, it-follows, general look |
| [analog-found-footage-horror](analog-found-footage-horror/) | VHS found-footage look (thin skill) | [arjun988/blender-skills](https://github.com/arjun988/blender-skills/tree/main/.claude/skills/analog-found-footage-horror), MIT | it-follows |
| [horror-design](horror-design/) | Film-prompt pack with ready horror colour palettes | [62656456/ai-film-skills](https://github.com/62656456/ai-film-skills/tree/main/skills/horror-design), Apache-2.0 | general look, demo films |

## Visual style and UI

| Skill | What it does | Source / license | Used by |
| --- | --- | --- | --- |
| [papercraft](papercraft/) | Die-cut cardstock worlds, tilt-shift macro look, three.js | [xikhar/papercraft](https://github.com/xikhar/papercraft), MIT | house-spirit, feed-it |
| [taste-skill](taste-skill/) | Art-directs a page away from template slop; named palettes, type pairs, effects | Local copy (`design-taste-frontend`); license not stated; `metadata.internal: true` | doppel, body-signal-kit, general UI |
| [hyperframes](hyperframes/) | HTML-to-video render contract and frame presets (BlockFrame, Broadside, Code Editorial, and others) | Local Claude skill; license not stated; bundled fonts are OFL | twin-kit (BlockFrame), doppel and it-follows (Broadside), familiar (Code Editorial), demo videos |
| [hyperframes-registry](hyperframes-registry/) | About 450 HyperFrames blocks: glitch, grain, kinetic type, map overlays | Local Claude skill; license not stated | unmatch (glitch at reveal), it-follows (map overlay), demo videos |
| [uizze-anti-ui-slop](uizze-anti-ui-slop/) | Product-specific UI from real-app patterns; design contract and finish gate | [UIZZE](https://uizze.com), Apache-2.0 (NOTICE credits impeccable and platform-design-skills) | unmatch, all app UIs |
| [uizze-image-to-ui](uizze-image-to-ui/) | Recreate a screenshot or mockup as a 1:1 UI | [UIZZE](https://uizze.com), MIT | unmatch |
| [product-ui-studio](product-ui-studio/) | Research, direction, and a polish rubric for app and SaaS UI | Local agent workflow; license not stated | all entries |
| [ui-ux-pro-max-2](ui-ux-pro-max-2/) | UI/UX pass for pages, components, tokens, accessibility, and motion | Local agent workflow; license not stated | all entries |
| [ui-interaction-polish](ui-interaction-polish/) | Hover, press, popover origin, tooltip timing, micro-interactions | Local agent workflow; license not stated | all entries |
| [unslop-ui](unslop-ui/) | Strip AI-looking UI copy and decorative chrome | Local Claude skill; MIT in frontmatter (no LICENSE file). Cites [pstack unslop](https://github.com/cursor/plugins/tree/main/pstack) | all entries |
| [unslop-writing](unslop-writing/) | Cut AI tells from any writing | Local Claude skill; license not stated | write-ups and video scripts |

## Motion

| Skill | What it does | Source / license | Used by |
| --- | --- | --- | --- |
| [emil-animate](emil-animate/) | Build an animation in the order that decides whether it feels right | Local Claude skill, Emil Kowalski animation philosophy; license not stated | all app UIs |
| [emil-choreograph](emil-choreograph/) | Coordinate several elements so they read as one motion; useful for slow reveals | Same set; license not stated | familiar, unmatch, it-follows, demo videos |
| [emil-gestures](emil-gestures/) | Drag, swipe, and sheet interactions that track the finger | Same set; license not stated | unmatch, mobile UIs |
| [emil-apple-design](emil-apple-design/) | Apple-like interface and physical motion, translated for the web | Same set; license not stated | mobile UIs |
| [emil-mobile-native](emil-mobile-native/) | Make a web app feel installed on a phone (hover, 100vh, zoom, safe area) | Same set; license not stated | all phone-first entries |
| [emil-animation-performance](emil-animation-performance/) | Keep motion on composite properties and inside the frame budget | Same set; license not stated | all animated UIs |
| [motion-doctrine](motion-doctrine/) | HyperFrames motion law: seams, vector continuity, no idle wobble | Local Claude skill; `metadata.internal: true`; license not stated | demo videos |

## Demo, launch, and process

| Skill | What it does | Source / license | Used by |
| --- | --- | --- | --- |
| [cap-product-demo](cap-product-demo/) | Plan, record, and edit a product demo in Cap | Local agent workflow; license not stated | demo videos |
| [product-teaser-video](product-teaser-video/) | Short product teaser or launch film (script, VO, visuals) | Local agent workflow; license not stated | demo videos |
| [captions-overlay](captions-overlay/) | Caption overlay doctrine for HyperFrames (drop / rail / embed) | Local Claude skill; `metadata.internal: true`; license not stated | demo videos |
| [app-launch-playbook](app-launch-playbook/) | Naming, social, waitlists, and launch content | Local agent workflow; license not stated | post-build launch |
| [living-project-handoff-docs](living-project-handoff-docs/) | Living docs/ handoff so a later agent can take over a repo | Local agent workflow; license not stated | all entries |
| [webmcp-workbench-qa-walk](webmcp-workbench-qa-walk/) | QA a WebMCP site in Chrome with Nekuda Workbench | Local agent workflow; license not stated | entries that ship WebMCP |

## Not included

| Requested | Reason |
| --- | --- |
| synced | Found at `~/.claude/skills/synced` (about 9.3MB). It is a sync bucket of unrelated office and browser utilities (pdf, docx, xlsx, chrome-browser, computer-use, and others), with no `SKILL.md` at the bucket root. Not a visual or product skill for these entries. |
| taste-skill `assets/` | About 38MB of stand-in photographs and demo scenes was omitted to keep the repository light. `SKILL.md`, `library/`, `references/`, and `scripts/` are included. No single file in `assets/` was over 5MB. |

No requested skill was missing except that `synced` was skipped as above. No copied file was over 5MB. `hyperframes-registry` is included (about 80KB).
