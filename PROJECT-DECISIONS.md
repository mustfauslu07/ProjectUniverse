# Project Universe — Product decisions

| Decision | Current choice |
|---|---|
| Market | Turkish + English |
| Selling model | Hybrid: self-serve studio + custom done-for-you service |
| Personalization | Standard options + premium bespoke customization |
| Public page access | Customer chooses unlisted link or password protection |
| Hosting duration | Package-specific; expiry stored per universe |
| Account methods | Email/password + Google OAuth |
| Brand | Temporary working name only; final brand undecided |
| Experience templates | Cosmic Timeline, Cinematic Story, Memory Journal; Infinite Constellation planned |

## Product architecture rule

All customer universes use the same `UniverseConfig` and `UniverseMemory` content model. The `experience` field selects the presentation template. Customer data controls text, media paths, locale, theme, timing, access mode and hosting expiry. A template must not contain customer-specific names, photos or copy.

## Template status

- `cosmic-timeline`: implemented; original two-comet Three.js renderer.
- `cinematic-story`: first responsive template implemented; chapter layout and timed memory reveal.
- `memory-journal`: first responsive template implemented; cover-opening interaction, polaroid cards and timed memory reveal.

## Studio MVP status (8 December 2026)

The `/studio` page now provides a local-browser editor for selecting one of the three experiences, changing text/theme/language, creating and reordering memories, compressing photo previews, setting `appearAt` seconds, selecting a draft hosting duration, previewing via the real renderer, saving in localStorage and exporting JSON. It is a prototype only: no cloud persistence, real customer publishing, protected media, password access, payment or hosting enforcement.

## Unfinished capabilities (do not sell as live yet)

- Authenticated/server-backed customer editor and dashboard (a browser-local Studio MVP now exists at `/studio`; it is not connected to Supabase persistence).
- Server-backed Studio save/load with owner-scoped RLS.
- Upload pipeline to private object storage and signed media URL route.
- Password verification and unlock session.
- Password reset and account recovery configuration.
- Order checkout and provider webhook.
- Automated publish/unpublish based on hosting expiry.
- Data export/deletion tooling and retention jobs.


## Current implementation milestone

- Authenticated cloud draft persistence via `save_universe_draft` RPC.
- Dashboard listing and reopen flow for owned draft records.
- Cloud save currently persists text/settings and memory metadata only; photo previews remain in local browser storage until private Storage upload is implemented.
- Next required customer-data step: private photo upload, media metadata records, signed media delivery, and safe cleanup.
