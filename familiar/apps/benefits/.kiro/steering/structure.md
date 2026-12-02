---
inclusion: always
---

# Structure

```
apps/benefits/
  .kiro/                  specs and steering; the ghost is compiled from these
    specs/<section>/      one spec per form section: requirements.md, design.md, tasks.md
    steering/             product, tech, structure, ghost-voice, copy rules
    hooks/                regenerate the manifest when specs change, lint error copy
  public/
    index.html            the claim form, one page, sections in order
    app.js                conditional sections, validation, address lookup mock
    styles.css            Rentwise design tokens
    familiar.js           generated, the ghost runtime
    familiar.manifest.json generated, compiled from .kiro
  api/
    familiar.js           serverless rewrite endpoint for errors the specs do not know
    _familiar/            generated, copied from the kit
  familiar.rewrites.json  cached LLM rewrites of spec'd errors, committed so builds are deterministic
```

Section ids in `index.html` match the `anchor` in each requirement's familiar comment: `#s-about`, `#s-eligibility`, `#s-household`, `#s-partner`, `#s-nondeps`, `#s-home`, `#s-rent`, `#s-money`, `#s-employment`, `#s-declare`.
