import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const required = [
  'src/app/page.tsx', 'src/app/layout.tsx', 'src/app/studio/page.tsx',
  'src/app/dashboard/page.tsx', 'src/app/account/page.tsx', 'src/app/admin/page.tsx',
  'src/app/auth/page.tsx', 'src/app/auth/callback/route.ts', 'src/app/account/reset-password/page.tsx',
  'src/app/u/[slug]/page.tsx', 'src/app/rabia-editor/page.tsx', 'src/app/api/media/[assetId]/route.ts',
  'src/app/api/universe-access/[slug]/route.ts', 'src/app/api/account/export/route.ts',
  'src/app/api/universe-opening/[slug]/route.ts', 'src/app/api/universe-replies/[slug]/route.ts',
  'src/app/api/universe-replies/by-id/[replyId]/route.ts', 'src/app/api/universe-voice/[slug]/route.ts',
  'src/app/api/universes/[id]/duplicate/route.ts', 'src/app/api/universes/[id]/voice/route.ts',
  'src/app/privacy/page.tsx', 'src/app/terms/page.tsx', 'src/app/robots.ts', 'src/app/sitemap.ts',
  'src/components/studio/photo-crop-editor.tsx', 'src/components/studio/revision-history-panel.tsx',
  'src/components/dashboard/dashboard-universe-list.tsx', 'src/components/dashboard/universe-management-actions.tsx',
  'src/components/universe/scheduled-gift-page.tsx', 'src/components/universe/opening-gate.tsx',
  'src/components/universe/recipient-reply-form.tsx', 'src/components/universe/universe-media-extras.tsx',
  'src/components/universe/rabia-cosmic-book.tsx', 'src/components/universe/rabia-entry.tsx',
  'scripts/audit-rls.sql', 'supabase/migrations/0016_allow_cosmic_feature_edits_on_published.sql',
  'supabase/migrations/0017_gift_delivery_replies_and_revisions.sql', 'supabase/migrations/0018_memory_journal_fireworks.sql',
  'supabase/migrations/0019_reserve_rabia_public_slug.sql',
];
let failed = false;
function check(label, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
  if (!ok) failed = true;
}
for (const file of required) check(file, existsSync(join(root, file)));

const envExample = readFileSync(join(root, '.env.example'), 'utf8');
check('server-only service-role environment example', envExample.includes('SUPABASE_SERVICE_ROLE_KEY=') && !envExample.includes('NEXT_PUBLIC_SUPABASE_SERVICE_ROLE'));
const ignoreRules = existsSync(join(root, '.gitignore')) ? readFileSync(join(root, '.gitignore'), 'utf8') : '';
check('.env.local protected by .gitignore while .env.example stays shareable', /(?:^|\r?\n)\.env\*(?:\s|$)/.test(ignoreRules) && /(?:^|\r?\n)!\.env\.example(?:\s|$)/.test(ignoreRules));

const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
check('Node.js 22+ runtime requirement', packageJson.engines?.node?.includes('22'));
check('release scripts defined', Boolean(packageJson.scripts?.['release-check'] && packageJson.scripts?.typecheck && packageJson.scripts?.build));

const migration = readFileSync(join(root, 'supabase/migrations/0017_gift_delivery_replies_and_revisions.sql'), 'utf8');
const migrationChecks = [
  ['RLS enabled on private delivery/reply/revision tables', /ALTER TABLE public\.universe_replies ENABLE ROW LEVEL SECURITY/i.test(migration) && /ALTER TABLE public\.universe_opening_secrets ENABLE ROW LEVEL SECURITY/i.test(migration) && /ALTER TABLE public\.universe_revisions ENABLE ROW LEVEL SECURITY/i.test(migration)],
  ['riddle answer hashing with pgcrypto', /crypt\(lower\(btrim\(p_answer\)\)/i.test(migration) && /gen_salt\('bf', 12\)/i.test(migration)],
  ['scheduled release enforced at database read paths', /release_at IS NULL OR u\.release_at <= now\(\)/i.test(migration)],
  ['opening-session gate on public media and universe reads', /universe_opening_sessions/i.test(migration) && /p_opening_token_hash/i.test(migration)],
  ['password session required before protected gift teaser and riddle', /get_universe_teaser_by_slug\([\s\S]*?p_session_token_hash text DEFAULT NULL[\s\S]*?u\.access_mode = 'password'[\s\S]*?universe_access_sessions/i.test(migration) && /p_access_token_hash text/i.test(migration)],
  ['upload MIME is checked against file signatures', /hasValidSignature\(signature, file\.type\)/i.test(readFileSync(join(root, 'src/app/api/universe-replies/[slug]/route.ts'), 'utf8')) && /hasValidAudioSignature\(signature, candidate\.type\)/i.test(readFileSync(join(root, 'src/app/api/universes/[id]/voice/route.ts'), 'utf8'))],
  ['studio autosave preserves edits made during an in-flight save', /draftRef\.current/.test(readFileSync(join(root, 'src/components/studio/universe-studio.tsx'), 'utf8')) && /changedWhileSaving/.test(readFileSync(join(root, 'src/components/studio/universe-studio.tsx'), 'utf8'))],
  ['duplicate preserves cosmic feature settings', /save_cosmic_features/.test(readFileSync(join(root, 'src/app/api/universes/[id]/duplicate/route.ts'), 'utf8'))],
  ['recipient reply server authorization and rate limiting', /authorize_universe_reply/i.test(migration) && /universe_reply_rate_limits/i.test(migration)],
  ['revision history capped at 20 versions', /LIMIT 20/i.test(migration)],
  ['custom post-open welcome message', /welcome_message/i.test(migration)],
  ['memory map coordinates constrained', /memories_coordinates_pair_check/i.test(migration) && /latitude BETWEEN -90 AND 90/i.test(migration)],
];
for (const [label, ok] of migrationChecks) check(label, ok);

const entryShell = readFileSync(join(root, 'src/components/universe/universe-experience.tsx'), 'utf8');
const cosmicExperience = readFileSync(join(root, 'src/components/universe/cosmic-timeline.tsx'), 'utf8');
const cinematicExperience = readFileSync(join(root, 'src/components/universe/cinematic-story.tsx'), 'utf8');
const journalExperience = readFileSync(join(root, 'src/components/universe/memory-journal.tsx'), 'utf8');
const birthdayExperience = readFileSync(join(root, 'src/components/universe/birthday-page.tsx'), 'utf8');
const rabiaExperience = readFileSync(join(root, 'src/components/universe/rabia-cosmic-book.tsx'), 'utf8');
check('document scroll and page overflow stay locked before explicit entry', entryShell.includes("body.style.overflow = 'hidden'") && entryShell.includes("data-entry-state={started ? 'started' : 'waiting'}") && entryShell.includes("height: '100svh', overflow: 'hidden'"));
check('media extras and recipient replies wait for entry; birthday waits for letter opening', /const extrasUnlocked = started && \(universe\.experience !== 'birthday-page' \|\| letterOpened\)/.test(entryShell));
check('cosmic animation clock starts only after universe:start', cosmicExperience.includes('new THREE.Clock(false)') && /const onStart = \(\) => \{[\s\S]*?clock\.start\(\)/.test(cosmicExperience) && !/onResize\(\);\s*animate\(\);/.test(cosmicExperience));
check('cinematic story start action dispatches universe:start', /const begin = async \(\) => \{[\s\S]*?dispatchEvent\(new Event\('universe:start'\)\)/.test(cinematicExperience));
check('memory journal start action dispatches universe:start', /const openJournal = async \(\) => \{[\s\S]*?dispatchEvent\(new Event\('universe:start'\)\)/.test(journalExperience));
check('birthday cannot start from fireworks settings; main CTA starts experience', /const replayFireworks = \(\) => \{\s*if \(!opened\) return;/.test(birthdayExperience) && /const beginCelebration = async \(\) => \{\s*if \(opened\) return;[\s\S]*?dispatchEvent\(new Event\('universe:start'\)\)/.test(birthdayExperience));
check('birthday wish and recipient extras remain gated until letter is opened', birthdayExperience.includes("new Event('universe:letter-opened')") && /\{letterSeen \? <section className=\{`birthday-wish/.test(birthdayExperience));
check('birthday experience uses the new cosmic-book sequence and letter gate', entryShell.includes('<RabiaCosmicBookExperience universe={universe} />') && rabiaExperience.includes("new Event('universe:letter-opened')") && rabiaExperience.includes("setScene(\'finale\')"));
check('entry sound controls are disabled before experience start', cosmicExperience.includes('disabled={!started}') && cinematicExperience.includes('disabled={!started}') && journalExperience.includes('disabled={!opened}') && birthdayExperience.includes('disabled={!opened}'));
const studioSource = readFileSync(join(root, 'src/components/studio/universe-studio.tsx'), 'utf8');
const repositorySource = readFileSync(join(root, 'src/lib/universe/repository.ts'), 'utf8');
const rabiaRouteSource = readFileSync(join(root, 'src/app/u/[slug]/page.tsx'), 'utf8');
const rabiaEntrySource = readFileSync(join(root, 'src/components/universe/rabia-entry.tsx'), 'utf8');
const rabiaEditorSource = readFileSync(join(root, 'src/app/rabia-editor/page.tsx'), 'utf8');
const rabiaSlugMigration = readFileSync(join(root, 'supabase/migrations/0019_reserve_rabia_public_slug.sql'), 'utf8');
check('Memory Journal fireworks are delayed two seconds after candles are blown', journalExperience.includes("setTimeout(() => setBirthdayStep('fireworks'), 2000)"));
check('Memory Journal fireworks are portaled above the page and spread across the viewport', journalExperience.includes('createPortal(') && journalExperience.includes('journal-fireworks-fullscreen') && journalExperience.includes('0.618033988749895') && journalExperience.includes('0.4142135623730951') && !journalExperience.includes('(i * 47 + 11) % 94'));
const globalStyles = readFileSync(join(root, 'src/app/globals.css'), 'utf8');
check('Memory Journal fireworks use smooth parametric heart and capital-R silhouettes with soft colored sparks', journalExperience.includes('heartSparkPoints') && journalExperience.includes('Math.pow(Math.sin(t), 3)') && journalExperience.includes('letterRSparkPoints') && journalExperience.includes('is-heart-burst') && journalExperience.includes('is-letter-r-burst') && globalStyles.includes('@keyframes journal-shaped-spark') && globalStyles.includes('journal-fireworks-fullscreen>i.is-heart-burst'));
check('Studio exposes and persists fireworks count', studioSource.includes('Final havai fişek sayısı') && studioSource.includes('p_fireworks_count') && studioSource.includes('Math.max(8, Math.min(100'));
check('Memory Journal fireworks count respects the database 8–100 range', journalExperience.includes('Math.max(8, Math.min(100'));
check('Memory Journal fireworks delay is cleaned up when leaving the blown state', journalExperience.includes("if (birthdayStep !== 'blown') return;") && journalExperience.includes('return () => window.clearTimeout(timer)'));
check('public universe maps stored fireworks count', repositorySource.includes('birthdayFireworksCount: Number(record.birthday_fireworks_count ?? 32)'));
check('Rabia password gate is checked before teaser or content reads', /isRabiaPage && !\(await hasPasswordAccess\(slug, accessToken\)\)/.test(rabiaRouteSource));
check('Rabia visitor sees the requested greeting after password verification', rabiaEntrySource.includes('Merhaba,') && rabiaEntrySource.includes('Canımın İçi.') && rabiaEntrySource.includes('Çevrimiçi Ortamımıza Hoş Geldin.'));
check('Rabia editor is restricted to site administrators', rabiaEditorSource.includes('requireAdminContext()'));
check('Rabia editor loads the owner's fixed journal slug and lets them add/delete/reorder pages', studioSource.includes("rabiaMode ? 'demo-journal' : params.get('slug')") && studioSource.includes('Yeni sayfa ekle') && studioSource.includes('removeMemory') && studioSource.includes('reorderMemory'));
check('Rabia page cannot fall back to the unprotected local demo', repositorySource.includes("slug === 'demo-journal' ? null : demoFallback"));
check('Rabia public alias is reserved during publish', /when v_row\.slug = 'demo-journal' then 'demo-journal'/i.test(rabiaSlugMigration));

if (failed) process.exit(1);
console.log('Static release checks passed. This does not replace TypeScript/build or live Supabase RLS, storage, and schedule tests.');
