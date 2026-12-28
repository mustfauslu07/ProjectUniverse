# Project Universe — V2.1 Gift Delivery & Creator Studio

Project Universe turns personal photos, dates, letters and memories into shareable digital-gift experiences. V2.1 adds scheduled delivery, sealed/riddle opening, recipient replies, a post-open welcome note, a shared photo gallery, playlists, private voice letters, memory locations, creator templates/crop/reorder/autosave/revision restore, and dashboard lifecycle management.

## Routes

- `/` — public home page
- `/studio` — create/edit, crop/reorder, desktop/mobile preview, delivery setup, autosave and revision restore
- `/dashboard` — Drafts / Published / Scheduled / Archive; share QR/A6 card, duplicate, archive, link rotation and expiry; private reply inbox
- `/account` — profile and complete account data export
- `/account/reset-password` — Supabase password reset completion
- `/admin` — read-only admin dashboard for IDs in `ADMIN_USER_IDS`
- `/auth` — sign in by default; `/auth?mode=register` opens registration
- `/u/[slug]` — scheduled countdown, opening gate or published gift experience
- `/privacy`, `/terms` — pre-launch legal information drafts; must be completed before public paid launch

## Experiences

- `cosmic-timeline` — Three.js celestial journey and memory locations.
- `cinematic-story` — photo-led chapter storytelling.
- `memory-journal` — tactile book with single-leaf page turns and responsive reading.
- `birthday-page` — configurable celebration with age-count fireworks and soft/vivid palettes.

## Requirements and local setup

- Node.js 22+
- npm 10+
- Supabase project

PowerShell 5.1:

```powershell
Copy-Item .env.example .env.local
# Fill .env.local with real values; never commit or share it.
npm.cmd ci
npm.cmd run release-check
npm.cmd run typecheck
npm.cmd run build
npm.cmd run dev
```

## Environment

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable/anon key |
| `NEXT_PUBLIC_SITE_URL` | Final HTTPS site origin, without trailing slash |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only operations, never exposed client-side |
| `ADMIN_USER_IDS` | Comma-separated Auth user UUIDs allowed into `/admin` |

Never prefix the service-role key with `NEXT_PUBLIC_`. Do not include `.env.local` in ZIPs or Git.

## Database setup

Apply migrations `0001` through `0019` in filename order to a new Supabase project. On an existing database at `0015`, apply `0016` through `0019` once each. At `0016`, apply `0017`–`0019`; at `0017`, apply `0018` and `0019`; at `0018`, apply only `0019`. If already at `0019`, do not rerun migrations. Migration `0019` reserves the permanent `demo-journal` public URL for the Rabia gift. Back up the database first. Migration `0017` requires pgcrypto and fails early if it is unavailable. Run `scripts/audit-rls.sql` in Supabase SQL Editor with the postgres role after migration; it checks RLS on delivery/reply/revision tables, service-role-only security RPCs and private Storage.

## Delivery and access model

- Scheduled gifts remain published but their page, content and media RPCs remain time-gated in the database until `release_at`.
- Sealed/riddle opening produces a short-lived HttpOnly session. Riddle answers are bcrypt-hashed in PostgreSQL and are never part of public gift JSON.
- Password gates and opening gates are additive; a visitor must pass every configured gate. For password + riddle combinations, even teaser text and the opening-verification endpoint require the password session.
- Reply and voice uploads use private Storage, MIME plus file-signature validation, size limits and per-IP reply throttling. Replies can be read/deleted only by the gift owner.
- Public URL rotation invalidates the old slug and existing access sessions. Regenerate QR/A6 cards after rotation.
- Link/hosting expiry are checked on public page and media paths, not only in the UI.

## Creator and account safety

- Studio local recovery is browser-local. Cloud drafts are autosaved after a short pause once a cloud universe is loaded; cloud saving still requires a signed-in owner.
- Revision restore keeps up to 20 versions per universe. Photos retained by those revisions are preserved during ordinary photo cleanup.
- Account export includes delivery settings, memory coordinates, media metadata and recipient replies. It does not embed private original media, password hashes, or access sessions.
- The `universe-media` Storage bucket must remain private. Voice and reply media are delivered through short-lived signed URLs after access checks.
- The owner can archive/restore a gift, duplicate it into a new draft, rotate its public URL and set an access expiry.

## Release checks

```powershell
npm.cmd run release-check
npm.cmd run typecheck
npm.cmd run build
npm.cmd run test:publish-security
```

Security integration tests require disposable Supabase accounts and test data; never run them against real customer content. Follow the test script instructions and clean up its test users/universes.

## Launch limitations

This source is a launch candidate, not an activated paid-commerce service. Live payment checkout, provider-signed webhooks, refunds, invoices, automatic hosting renewals, outbound transactional email, account deletion/retention jobs, production monitoring and restore-tested backups still require provider accounts, secrets, operational policies and live verification. Do not mark orders as paid from the browser. No payment endpoint is exposed in this release.

## Explicit experience entry (V2.1.3)

All published experience pages now wait for the visitor's primary entry action before document scrolling, audio, or the shared media/reply extras are unlocked. Cosmic Timeline's animation clock is held until **Evrene Gir** is pressed. Birthday's wish, closing footer, media extras and recipient reply area remain gated until the letter is opened once. See `V2.1.3_SOURCE_AUDIT.md` and `V2.1.3_TEST_REPORT.md` for the static source audit and verification limits.
