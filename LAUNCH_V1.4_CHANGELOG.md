# Project Universe Launch V1.4 — Birthday Celebration

## Birthday fireworks
- Added a celebration settings menu to the birthday experience.
- Select 1–100 bursts so the display can match the recipient's age. Each selected count schedules one distinct firework burst.
- Added two color moods: Soft (champagne, pearl, rose and lilac) and Colorful (bright multicolor).
- Added start/replay action so the selected settings can be previewed and replayed.
- Kept the existing surprise-opening and wish actions connected to the fireworks.
- Reworked rendering to group trails and particles into canvas paths; removed per-particle shadow blur.
- Limited backing-canvas pixel ratio, bounded active particle counts, stopped animation in hidden tabs, and respected reduced-motion preference.
- Improved the settings panel for keyboard focus, mobile positioning, and narrow screens.

## Other launch fixes
- Fixed the memory journal's `finalPage` declaration order.
- Separated browser `KeyboardEvent` from React's keyboard event type.
- Added Next.js `data-scroll-behavior="smooth"` to the root HTML element to resolve the route-transition warning.

## Safety of the update
- The installer updates `birthday-page.tsx`, appends birthday styles to `globals.css`, and applies the memory-journal and root-layout fixes.
- No database schema, Supabase data, environment variables, or authentication settings are changed.
- No SQL migration is required.
- Installer creates a timestamped backup and runs TypeScript check and production build.
