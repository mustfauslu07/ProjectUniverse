# Project Universe — Launch V1 release notes

This release candidate consolidates the current project snapshot rather than layering another sequence of one-off PowerShell patches.

## Product surface

- Retains four experience renderers: Cosmic Timeline, Cinematic Story, Memory Journal and Birthday Page.
- Retains Studio, dashboard, account, admin, authentication, password access, private media delivery and publish controls.
- Cosmic Timeline includes the twin DNA-style helix, pointer/touch hold-to-merge interaction, merge bloom and rings, approximate historical sky chart, Moon-phase estimate and time capsule.
- The sky chart ornament is custom SVG linework; platform-dependent zodiac glyphs have been removed from the sky-chart decoration.

## Reliability and launch preparation

- Added migration `0016_allow_cosmic_feature_edits_on_published.sql`. It widens only the owner-checked Cosmic settings RPC from draft-only to draft/published and continues to reject archived records. It is required after `0015` because Studio saves Cosmic settings for both drafts and published pages.
- Added client-side pre-save validation for the capsule and sky-chart fields to avoid persisting ordinary draft changes before a special-feature validation failure.
- Fixed the countdown's first render so server rendering and browser hydration start from the same state.
- Fixed the Dashboard's birthday experience label encoding.
- Removed a global canonical URL that would otherwise cause child pages to inherit the homepage canonical; the homepage owns its own canonical URL.
- Added Turkish site metadata and a custom SVG app icon.
- Included a stable `next-env.d.ts` and stopped ignoring it, so a fresh checkout can run `typecheck` before Next has generated its `.next` type files.
- Added baseline security headers in `next.config.ts`.
- Expanded `.env.example` with server-only service-role and optional admin configuration placeholders.
- Added a launch preflight script and deployment/smoke-test checklist.

## Verification performed while preparing this bundle

- Parsed 42 TypeScript/TSX source files with the TypeScript parser: no syntax diagnostics.
- Parsed `src/app/globals.css` with PostCSS: successful.
- Reviewed the 0015/0016 function guard and Studio call path statically.
- A full `npm ci` could not complete in the packaging environment (npm exited with `Exit handler never called!`). Therefore this bundle has **not** been claimed to pass `tsc --noEmit` or `next build` here. Run the project checks on the target Windows machine after installing dependencies.

## Not included in this release

- Payment checkout, payment webhooks, refunds, receipts or automatic order fulfillment.
- Subscription/hosting renewal automation or notification emails.
- Formal legal review, privacy/retention workflow, incident response or production monitoring.

Treat this as a controlled beta release candidate until deployment smoke tests have passed.

## Birthday Fireworks V1.1

- Added a canvas-based, particle fireworks sequence when the visitor opens the birthday surprise.
- Added a second fireworks sequence when the visitor sends a wish.
- Uses champagne, pearl, dusty rose and lavender particles with soft trails and gravity.
- Canvas is non-interactive, high-DPI aware, cleans up timers/animation frames, and respects `prefers-reduced-motion`.
- No database migration or environment variable changes.

## V1.2 — Helix-only cosmic scene and cinematic memory book

- Removed the old left/right incoming comet actors and their side name labels; the two pearl stars in the DNA helix are now the only moving star actors. Background stars, nebula, hold-to-merge, flash, sky map, time capsule and memory timing remain.
- Replaced the static Memory Journal grid with a two-page book reader: cover opening, frontispiece, paired memory spreads, closing spread, page navigation/progress, photo detail modal, and four alternating transitions (curl, film, dissolve, ink reveal).
- Kept Birthday V1.1 fireworks on surprise-open and wish-send actions. No database migration is required for this UI/animation update.

## V1.2 — Helix-only cosmic scene and cinematic memory book

- Removed the old left/right incoming comet actors and their floating side labels. The twin pearl stars in the DNA helix are now the only moving star actors; background starfield, nebula, camera exploration, press-and-hold merge, merge flash, historical sky and time capsule remain.
- Replaced the static Memory Journal collage with a two-page book reader: opening frontispiece, paired memory spreads, closing spread, physical page sheet, page controls and progress indicator.
- Added four alternating page transition styles: 3D page curl, cinematic film slide, soft-focus dissolve and ink reveal. Photo detail modal and background music remain.
- Included the Birthday V1.1 fireworks on surprise-open and wish-send interactions in the combined update.
- No database migration is required for this visual/interaction release.
