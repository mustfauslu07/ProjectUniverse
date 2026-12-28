# Project Universe — Product and release decisions (V2.0)

| Area | Current decision/status |
|---|---|
| Market | Turkish + English |
| Selling model | Hybrid: self-serve Studio and custom done-for-you option |
| Experiences | Cosmic Timeline, Cinematic Story, Memory Journal, Birthday Page |
| Account | Supabase email/password; Google OAuth is available when enabled in Supabase |
| Cloud persistence | Authenticated save RPC; private media bucket; owner-scoped reads/writes |
| Public access | Unlisted link or password-protected link |
| Hosting | 90/180/365/730/1095 day draft selection; live expiry must be extended through a verified business process |
| Local recovery | Debounced browser-local Studio recovery; not a cloud backup |
| Data portability | Authenticated JSON export for account-owned text/config/order/asset metadata |
| Admin | Read-only overview, restricted by `ADMIN_USER_IDS` |
| Payment | Not integrated; do not accept or confirm paid orders automatically |
| Brand/domain | Working name; final business identity and production domain still need confirmation |

## Architecture rules

All customer experiences share one `UniverseConfig` / `UniverseMemory` content model; the `experience` field selects a presentation. Customer data, not template source, supplies names, photographs, text, theme, locale, dates, sound settings and access configuration.

Secrets remain server-only. Public visitors access data through narrow RPC functions and short-lived signed media URLs; they do not receive direct database table enumeration rights. Unlisted links must not be described as password-secure.

## V2.0 included

- Reassembled full route tree with Home, Studio, Dashboard, Account, Admin, Auth, Birthday redirect and `/u/[slug]` routes.
- Studio local browser recovery with recovery status and reset cleanup; cloud saves remain explicit.
- Password reset email flow and reset-password completion route.
- Authenticated account JSON export route and account UI.
- Same-origin/fetch-site hardening for password unlock API.
- Auth session refresh coverage for Studio, account, admin and dashboard.
- Robots/sitemap, route loading/error boundaries, policy drafts and focus styling.
- Read-only RLS audit script and release file checks.

## Still external / not represented as live

- Payment provider checkout, signed webhook processing, refunds and invoices.
- Hosting renewal automation and renewal notifications.
- Transactional email campaigns/support ticketing.
- Account deletion and fully automated retention cleanup.
- Production observability, scheduled verified backups and disaster recovery.
- Final KVKK/privacy and consumer-contract review.

These are not implemented with fake success states. They require provider choice, live secrets, business policy and explicit operational tests.
