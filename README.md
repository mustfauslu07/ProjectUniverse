# Project Universe — Experience Collection + Studio MVP

A customizable digital-gift platform concept with one shared memory model and multiple presentation templates.

## Experience templates

- `cosmic-timeline` — the original Three.js two-comet experience. Keep exactly two moving comet actors.
- `cinematic-story` — full-screen cinematic cover and chapter-based memory storytelling.
- `memory-journal` — a book-cover opening, polaroid memories and a nostalgic paper-like layout.

All experiences consume the same typed `UniverseConfig` and `UniverseMemory` model.

## Demo routes

- `/u/demo-turkce` — Cosmic Timeline, Turkish.
- `/u/demo-english` — Cosmic Timeline, English.
- `/u/demo-cinematic` — Cinematic Story, Turkish.
- `/u/demo-journal` — Memory Journal, Turkish.
- `/studio` — Universe Studio editor with browser-local draft and authenticated cloud draft save.

## Universe Studio MVP

The Studio currently lets a visitor:

- Choose one of the three experiences.
- Set locale, title, slug, intro copy, labels and milestone text.
- Choose White Gold, Violet or Rose theme.
- Set the Cosmic Timeline comet duration.
- Add, edit, delete and reorder memories.
- Set each memory's date, title, body, alt text and `appearAt` seconds.
- Add compressed photo previews (JPEG, max source file 8 MB; total local draft cap approximately 1.9 MB of encoded photo data).
- Choose a draft hosting duration (90, 180, 365, 730 or 1095 days).
- Preview the draft through the same experience components.
- Save the draft in this browser's `localStorage` or export it as JSON.
- When Supabase is configured and the customer is signed in, save text and settings to the authenticated account using the `save_universe_draft` RPC.
- Reopen cloud-saved drafts from `/dashboard` using `/studio?universe=<id>`.

**Important limitations:** the current cloud save persists universe text/settings, selected draft hosting duration and memory metadata only. Photo previews remain in the current browser's local draft; they are not uploaded to Supabase yet. The Studio does not publish a public URL, create a production QR code, process payments, or enforce paid hosting plans. The password-protected access option is deliberately disabled until server-side verification and protected media delivery are implemented. The Studio interface is currently Turkish; the created experience content supports Turkish and English.

## Requirements and local development

- Node.js 22 or newer.
- npm.

On Windows PowerShell, if execution policy blocks `npm.ps1`, use the command shim:

```powershell
npm.cmd install
npm.cmd run typecheck
npm.cmd run dev
```

Open `http://localhost:3000`.

## Supabase setup

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local`.
3. Fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
4. Run migrations in order: `0001_project_universe.sql`, `0002_add_experience_templates.sql`, then `0003_save_universe_draft.sql`.
5. Configure Email/Password and Google OAuth in Supabase Auth; set local callback URL to `http://localhost:3000/auth/callback`.
6. Start the app, create an account at `/auth`, open `/studio`, then use **Buluta kaydet**. Saved drafts appear at `/dashboard`.

The `save_universe_draft` function runs as the signed-in user (security invoker), validates the editable content and writes the universe plus memory rows atomically. It does not allow customers to set paid hosting fields or publish status. Photos remain local until the private Storage upload stage. Do not put a Supabase service-role key in a `NEXT_PUBLIC_` variable. Do not make the `universe-media` bucket public.

## Architecture

```text
src/
  app/
    page.tsx                         Marketing / experience collection
    auth/                            Email/password and Google OAuth flow
    dashboard/page.tsx               Authenticated list of cloud drafts
    studio/page.tsx                  Local Studio MVP route
    u/[slug]/page.tsx                Shared public universe resolver
  components/
    auth/auth-form.tsx
    studio/
      universe-studio.tsx            Editor, local save/export and authenticated cloud draft save
      universe-preview.tsx           Preview using the actual experience renderers
    universe/
      universe-experience.tsx        Public experience selector
      cosmic-timeline.tsx            Three.js two-comet template
      cinematic-story.tsx            Cinematic Story template
      memory-journal.tsx              Memory Journal template
  lib/
    supabase/                         Supabase client/server helpers
    universe/
      demo-data.ts                    Sample universes
      repository.ts                   Demo and Supabase public lookup
  types/
    universe.ts                       Shared content model
    database.ts
    json.ts
supabase/migrations/
  0001_project_universe.sql
  0002_add_experience_templates.sql
  0003_save_universe_draft.sql
```

## Product decisions

- Target markets: Türkiye and international.
- Experience content locales: Turkish and English.
- Sales model: hybrid — DIY self-serve plus done-for-you custom service.
- Personalization: standard controls plus premium bespoke customization.
- Access choice: unlisted link or password-protected page (password access not implemented yet).
- Hosting: package-specific/custom duration.
- Accounts: email/password and Google OAuth.
- Brand: undecided; Project Universe is a working name.
- Shared content model: one `UniverseConfig` and `UniverseMemory` model for every experience.
- Later idea: Infinite Constellation is not implemented.

## Still required before real customer orders

- Server-side validation and ownership checks for all writes.
- Private Storage upload, signed-media delivery and cleanup.
- Password-gated page access and signed access grant.
- Draft/preview/publish/version workflow.
- Package definitions, payment checkout and verified webhooks.
- Hosting expiry/renewal automation.
- Admin order/custom-work queue.
- Data export/deletion/retention controls and legal review.

Never put a Supabase service-role key in a `NEXT_PUBLIC_` variable. Do not make the `universe-media` bucket public. An unlisted URL is not equivalent to password protection.

## Current development stage

Cloud draft persistence is implemented at the code level. Configure Supabase and test create/update/reopen from `/dashboard`. The immediate next milestone is private photo upload and signed-media delivery; do not start publishing or payments before media access is secure.

## Son düzeltme — tasarım seçim kartları

Ana sayfadaki Cinematic Story ve Memory Journal kart görselleri, Cosmic Timeline kartıyla daha dengeli görünmeleri için küçültüldü. Fotoğraf kartları ve defter görseli aynı önizleme alanı içinde daha kompakt konumlandırıldı. Bu değişiklik yalnızca kart önizleme CSS'ini etkiler; deneyimlerin tam ekran sayfaları ve Universe Studio seçici küçük illüstrasyonları değiştirilmedi.
