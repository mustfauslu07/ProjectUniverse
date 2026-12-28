# Project Universe Launch V1.3 — Editorial finish and mobile release

## Memory Journal
- Rebuilt page navigation around a real single-leaf 3D flip. The current right page turns over to reveal the next left page; reverse navigation flips the opposite leaf.
- Removed the previous animation that moved, blurred or faded the entire spread. The physical leaf owns the transition; the underlying book stays still.
- Kept variation restrained: four page-turn timings/finishes (paper, cinematic, soft, ink) share the same physical page motion rather than using unrelated screen effects.
- Added one-page-at-a-time mobile reading, touch swipe navigation, arrow-key navigation, page-corner controls on desktop, busy-state guards and timer cleanup.
- Preserved memory details, photo modal, localized content and optional background music.

## Cosmic Timeline
- Uses the helix-only renderer from the current V1.2 base: two pearl stars in the DNA helix remain the only moving star actors. The old side-entry comets and floating labels are not reintroduced.
- Preserves background star layers, nebula, hold-to-merge, merge bloom/rings, historical sky panel and time capsule.

## Birthday
- Includes the current Birthday V1.1 fireworks component (surprise-open and wish-send sequences).

## Homepage and mobile
- Updates product copy to describe the helix, personal sky and cinematic page-turn book accurately.
- Adds a native mobile disclosure menu; desktop navigation remains unchanged.
- Removes continuous orbit rotation and constant polaroid bobbing from the hero. Keeps restrained depth and hover response instead.
- Adds responsive rules for narrow phones (including 390px and below), touch-sized controls, wrapping sections and safe-width layouts.
- Reduces unnecessary movement and respects `prefers-reduced-motion`.

## Verification
- TypeScript/TSX transpile syntax checks: passed for the changed React files.
- PostCSS parse: passed for the combined stylesheet.
- Full `npm ci` could not complete in the build container before timeout, so no full `tsc --noEmit` or `next build` result is claimed here. Run both on the Windows project after applying the patch.
- No Supabase schema or data changes; no SQL migration required.
