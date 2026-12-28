# Project Universe V2.0 — Complete launch candidate

## Integrated application
- Reconstructed the complete Next.js App Router route tree (home, Studio, dashboard, account, admin, auth, password reset, birthday redirect and public universe page). This corrects missing route files in the earlier V1.5 source ZIP.
- Carried forward V1.5 visual updates: tactile Memory Journal page turns, restrained homepage motion, helix-only Cosmic Timeline, birthday celebration palettes and batched fireworks drawing, and responsive styling.
- Studio now has debounced local-browser recovery for new local drafts. Cloud save remains explicit; cloud-owned records are not copied into shared-browser local storage.
- Added email password recovery through Supabase Auth and a reset-password completion route.
- Added authenticated account JSON export for profile, universe text/configuration, memories, order rows and media metadata. Raw private media files, password hashes and access-session tokens are excluded.
- Expanded auth session refresh coverage to Studio, account, admin and dashboard routes.

## Security and release quality
- Password unlock API rejects cross-site requests in addition to the existing database-side attempt throttling.
- Added security response headers, noindex metadata for private app routes, robots.txt and a minimal sitemap.
- Added route loading and error boundaries, keyboard focus styling and policy information pages.
- Added a read-only SQL RLS/grant audit script and a static release-file preflight check.
- Updated operational documentation to match the actual implementation and to avoid claiming payment/renewal features that are not live.

## External go-live blockers (intentionally not faked)
- Payment checkout, signed payment webhooks, refunds and invoicing require choosing/configuring a payment provider and handling its live secrets.
- Automatic hosting renewal/notifications require a verified payment and email provider workflow.
- Account deletion and retention jobs require a defined retention policy and operational safeguards.
- Privacy/terms pages are visibly marked as drafts and need actual business/data-controller details and legal review.
- Production monitoring and restore-tested backups need hosting/provider configuration.

## Database
- No new migration is introduced by V2.0.
- New installations use migrations 0001–0016 in order. Existing installations through 0015 should apply only 0016.
- Run `scripts/audit-rls.sql` after migrations. The audit is read-only.

## Verification performed for this package
- Static release-file checks passed.
- TypeScript/TSX syntax transpilation passed for all source/script files.
- CSS parser validation passed.
- Full `npm ci`, `typecheck`, production build, live Supabase/RLS tests and browser/device E2E tests could not be completed in the package-building environment. Run the deployment checklist on the target project before release.
