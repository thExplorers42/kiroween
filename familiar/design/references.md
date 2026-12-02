# Design references

Ten references, each opened on 2 Dec 2026 (screens at 1440px wide), with what Familiar should take from them.

## 1. Clerk — clerk.com
- **First screen:** 6-word headline "Everything you need for authentication", one subline, no big CTA button (just "Copy prompt" plus Sign in/Sign up in nav). Below it, a real, working sign-up card centred in a tabbed product frame, with blurred side cards.
- **Look:** off-white `#F7F7F8` page, near-black `#131316` text, Suisse 56px bold, tight tracking, a small violet dot on the active tab.
- **Take:** (1) Put one real form card in the centre of a large framed panel, with tabs above it ("Error rewrite · Tour · Stuck help") that switch the live demo. (2) Fade the surrounding cards so the eye lands on the ghost + form.

## 2. Linear — linear.app
- **First screen:** 8-word headline, one subline, nav "Sign up" pill as the only CTA. Half the fold is a full app window (sidebar, issue, activity feed) shown in real data.
- **Look:** near-black `#08090A`, Inter 64px at weight 510, hairline borders.
- **Take:** (1) Use real-looking content in the demo (a real postcode, a real error code), not lorem. (2) Medium weight (500) for big headlines looks expensive; avoid heavy 800.

## 3. Resend — resend.com
- **First screen:** 3-word headline "Email for developers" in Domaine serif at 96px, 2-line subline, two CTAs ("Get started", "Ask your agent").
- **Look:** pure black, soft spotlight, serif headline + sans body.
- **Take:** (1) A serif display headline over a sans UI gives warmth without looking like a toy; good fit for a "paper" brand. (2) Two CTAs max: "Get started" + "Copy install command".

## 4. Frigade — frigade.com (closest competitor)
- **First screen:** 6-word headline with one word in brand blue, 2-line subline, two CTAs (Get Started, Watch video). Below, a dark chat pill "How can I invite a new member…" floats over a line-drawn app wireframe.
- **Look:** white, navy text `#1A233C`, bright blue `#0055FF`, Atkinson Hyperlegible Next.
- **Take:** (1) Show the user's question/problem as a floating pill on top of the app, then the answer. For us: the raw error pill, then the ghost's rewrite. (2) Accent one word of the headline only.

## 5. Sonner — sonner.emilkowal.ski
- **First screen:** 1-word title, 1-line description, "Render a toast" + "GitHub" buttons, then `npm install sonner` right below.
- **Look:** white, Inter, stacked-card motif behind the title, monochrome.
- **Take:** (1) The main CTA should *trigger the product* ("Break the form" → ghost appears). (2) Show the install line in the first scroll; open-source kits win on "it's one line".

## 6. Driver.js — driverjs.com
- **First screen:** one-line pitch, feature chips (MIT, TypeScript, No dependencies), logos, "4M+ monthly downloads", then clickable examples.
- **Take:** (1) A grid of "click to try" demos (Tour, Highlight, Fix a field) instead of static feature cards. (2) Short chip row of trust facts under the hero.

## 7. GOV.UK error message + validation pattern — design-system.service.gov.uk/components/error-message
- **What it shows:** error summary box ("There is a problem", red `#D4351C` 5px border, linked errors) plus red-bordered fields with the message above the input. GDS Transport type.
- **Rules:** say what happened and how to fix it, plainly and specifically; hidden "Error:" prefix for screen readers; no error messages for things the user can't fix.
- **Take:** (1) The benefits demo should use this exact anatomy (summary at top, focus moves to it, message above field), so the ghost's rewrite sits *inside* a pattern people trust. (2) Use the instruction form for the fix line: "Enter a UK postcode, like SW1A 1AA".

## 8. Mailchimp voice and tone — styleguide.mailchimp.com/voice-and-tone
- **Rules:** plainspoken, dry humour, "if unsure, keep a straight face". On their mascot: "Freddie smiles, winks, and sometimes high-fives, but he does not talk. Don't write in his voice."
- **Take:** (1) The ghost's copy is calm and clear; the personality is in the ghost's pose, not in puns. (2) Tone drops to zero-jokes on money/benefits errors.

## 9. Stripe Checkout demo — checkout.stripe.dev
- **What it shows:** toggles on the left, a browser-framed live checkout on the right (SAVE10 chip, subtotal/tax/total, Apple Pay). Violet `#635BFF`, system sans.
- **Take:** (1) Shop demo: two-column checkout, order summary with line items and a discount chip, express pay button on top, card fields below. (2) Copy the "settings left, live product right" layout for a playground page.

## 10. Shopify Checkout — shopify.com/checkout
- **What it shows:** express checkout first, address autocomplete, exact delivery dates, discount field.
- **Take:** add autocomplete and a delivery-date line so the shop reads as real; a card-declined error is the ghost's moment.

## Mascot in SaaS — Mascot Engine guide (mascotengine.com/blog/saas-onboarding-interactive-mascot) + Mailchimp Freddie
(Dribbble blocked automated access, so these are written rules instead.)
- **Take:** (1) A motion ladder: quiet idle → small nod → guidance → rare celebration. (2) Appear only at high-value moments (first visit, error, stuck, success); all instructions also exist as plain text; respect reduced motion.

## Things to avoid
1. Halloween palette (orange/purple/black), drippy fonts, cobwebs. Spooky = the ghost's shape and one wink, nothing else.
2. A ghost that talks in puns ("Boo! Your postcode is spooky!"). Mascot gestures; text stays plain.
3. Wireframe or lorem demos. Every hero shows real fields, real codes, real totals.
4. More than two CTAs, or a headline over 8 words.
5. Demo apps that wear Familiar's brand. The benefits form must look like GOV.UK-style, the shop like Stripe/Shopify; the ghost is the only Familiar element on them.

## Takeaways for Familiar

**(A) Crisp dev-tool (Clerk/Linear/Sonner).** Off-white `#F7F7F8`, near-black text, Inter or Geist at weight 500. Headline e.g. "Errors your users actually understand." Centre: a framed, tabbed live product window with the benefits form; the raw error pill appears, the ghost floats in and rewrites it. CTAs: "Break the form" + `npm i familiar`. Safest, most "funded".

**(B) Warm paper, still crisp (Resend serif + GOV.UK clarity).** Warm white `#FBFAF7` paper, serif display headline (Instrument Serif or Newsreader) with sans UI, ink-black text, one soft accent (sage or ink blue), subtle paper grain only behind the hero. The ghost is drawn like folded paper; the demo window has a real sharp UI. Most distinctive while still serious.

**(C) Bold mascot-led (Frigade energy, Duolingo restraint).** White page, one saturated accent (electric blue or mint), big friendly ghost beside a large form card, chunky rounded UI, a colourful highlight on the headline word. Most memorable, but highest risk of looking like a toy; keep the motion ladder and plain copy strict.
