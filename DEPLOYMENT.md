# Project Universe V2.1 — delivery, creator tools and release checklist

V2.1 is an integrated delivery/creation feature release. It adds scheduled release, sealed/riddle opening, recipient replies, private voice letters, playlists, shared-photo gallery, memory map, creator templates/crop/reordering/autosave/revisions and dashboard lifecycle controls. External provider services are not assumed to exist.

## 1. Before the first production deployment

- [ ] Confirm the intended Git branch and inspect the diff; do not deploy backups or `.env.local`.
- [ ] Use Node.js 22+ and npm 10+.
- [ ] Set `NEXT_PUBLIC_SITE_URL` to the final HTTPS origin (no trailing slash).
- [ ] Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- [ ] Set `SUPABASE_SERVICE_ROLE_KEY` as a server-only deployment secret.
- [ ] Set `ADMIN_USER_IDS` to intended Auth UUIDs; leave blank to disable admin access.
- [ ] Enable Supabase email/password auth. Enable Google provider only after configuring OAuth client credentials and redirect URLs.
- [ ] Add local/prod callback URLs to Supabase Auth redirect allow-list: `/auth/callback`.
- [ ] Add `/account/reset-password` as an allowed redirect target for password recovery.
- [ ] Keep the `universe-media` Storage bucket private.
- [ ] Complete the database migration sequence below; do not rerun migrations already applied.
- [ ] Run `scripts/audit-rls.sql` in Supabase SQL Editor as postgres and retain the PASS/NOTICE output.
- [ ] Complete `/privacy` and `/terms` with actual business/data-controller details and legal review before public paid launch.

## 2. Database migration sequence

For a new Supabase project, apply all SQL files in `supabase/migrations` in filename order from `0001` through `0018`.

For an existing project:

- If it is at `0015`, apply `0016_allow_cosmic_feature_edits_on_published.sql`, `0017_gift_delivery_replies_and_revisions.sql`, then `0018_memory_journal_fireworks.sql` once each.
- If it is already at `0016`, apply `0017_gift_delivery_replies_and_revisions.sql` and then `0018_memory_journal_fireworks.sql` once each.
- If it is already at `0017`, apply only `0018_memory_journal_fireworks.sql` once.
- If it is already at `0018`, do not rerun any migration.

Run each complete file in Supabase SQL Editor. `0017` requires the `pgcrypto` extension, which the migration checks before creating answer hashing functions. Migration `0018` adds the Studio-controlled Memory Journal fireworks count (8–100) and updates the public read/save RPCs. It adds columns/RPCs but does not delete existing universes or memories. Never apply it to production before taking a Supabase backup. The app installer never runs SQL automatically.

## 3. Local verification (Windows PowerShell 5.1)

```powershell
npm.cmd ci
npm.cmd run release-check
npm.cmd run typecheck
npm.cmd run build
```

The installer runs the same checks after taking backups. It does not run database migrations, write `.env.local`, commit, push or deploy.

## 4. Required smoke tests

### Creator Studio

- [ ] Choose each of the four experiences and apply each starter theme/template.
- [ ] Add, remove and reorder memories with drag-and-drop and the keyboard-accessible up/down buttons.
- [ ] Crop, rotate, zoom and reposition a photo; confirm the original remains unchanged until the edited copy is saved.
- [ ] Add a location label and a valid latitude/longitude pair; confirm an incomplete pair is rejected.
- [ ] Switch desktop/mobile preview and compare with the actual viewport.
- [ ] Change a cloud draft, wait for autosave, refresh and verify the latest content returns.
- [ ] Restore a previous revision and verify memories and media references return.
- [ ] Upload a private voice letter and verify it is not reachable without the gift's access conditions.

### Delivery and opening

- [ ] Schedule a gift at least five minutes in the future. Open its public URL in a signed-out private browser and verify only the title/countdown is shown.
- [ ] Check the countdown through the release boundary; content should appear without an operator or cron job.
- [ ] Verify sealed-envelope opening creates a short-lived HttpOnly session.
- [ ] Verify a correct riddle answer opens the gift, wrong answers are throttled and the raw answer never appears in a public response.
- [ ] For password + riddle gifts, confirm the teaser/puzzle hint is hidden until the password session exists and the opening endpoint rejects attempts without that password session.
- [ ] Verify a password-protected + scheduled + riddle combination in sequence: countdown, password, opening gate, then content.
- [ ] Verify hosting expiry and link expiry both prevent the page and media from resolving.
- [ ] Verify media paths, including voice audio and gallery images, remain protected until all access gates have passed.

### Recipient replies and dashboard lifecycle

- [ ] Send a text-only reply and a photo/audio reply; verify only the owner sees the inbox items.
- [ ] Confirm the reply endpoint limits repeated submissions and rejects unsupported files / oversized attachments, including a file whose extension/MIME label does not match its binary signature.
- [ ] Delete a reply and verify its private media file and metadata are cleaned up.
- [ ] Duplicate a universe with photographs, playlist and voice audio; verify the copy is a draft with independent media files.
- [ ] Archive a published universe, confirm its old link is closed, restore it to draft, then republish.
- [ ] Rotate a published link and verify the old URL and QR no longer resolve; regenerate/share the new URL.
- [ ] Set/remove link expiry and verify the date is enforced by the database and media paths.
- [ ] Verify dashboard tabs: Drafts, Published, Scheduled and Archive.

### Existing application and mobile

- [ ] `/` loads; desktop/mobile navigation links work; separate Login and Register links open their correct auth modes.
- [ ] `/studio`, `/dashboard`, `/account`, `/admin`, `/auth`, `/birthday`, `/privacy` and `/terms` work as expected.
- [ ] Four experiences render, including keyboard navigation, reduced-motion behavior and mobile layout.
- [ ] Photo gallery opens, navigates with arrows, closes with Escape and works by touch.
- [ ] QR/A6 card uses the final canonical HTTPS origin.
- [ ] `/account` JSON export contains the new delivery settings, map coordinates and recipient replies without password hashes, sessions or storage paths.
- [ ] `/admin` is denied to user IDs not in `ADMIN_USER_IDS`.
- [ ] `robots.txt` blocks private routes; `sitemap.xml` contains only public informational pages.

## 5. Production hosting

For Vercel, import the intended branch, configure env variables in Preview and Production separately, deploy a Preview, complete the smoke tests, then attach the production domain. Update `NEXT_PUBLIC_SITE_URL` and Supabase Auth redirect allow-list and redeploy. A scheduled release is enforced by database time checks and does not require a scheduled hosting job.

## 6. Commerce and external services are intentionally not live

No payment provider has been selected or configured in this source. Until a provider-specific checkout and signature-verified webhook are implemented and tested, do not accept card/payment details, mark orders as paid, promise automatic hosting renewal, or advertise automated refunds/invoices. No outbound transactional email provider is assumed. Music URLs must be HTTPS URLs that the creator is entitled to share; private voice letters should use the upload path.

## 7. Legal and operational go-live gate

The policy pages in this source are explicit drafts. Fill the real data controller/business identity, support/contact route, data location/sub-processors, retention periods, deletion procedure, cookies/analytics details, consumer terms, prices, delivery, cancellation/refunds and licensing. Arrange qualified legal review. Set up monitoring, restore-tested backups and incident response before opening to the public.
