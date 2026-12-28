// Two real Supabase Auth sessions (A = owner, B = other customer) + one anonymous client.
// Run from the project root:
//   node --env-file=.env.local scripts/test-publish-security.mjs
// Required env: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
//               TEST_A_EMAIL, TEST_A_PASSWORD, TEST_B_EMAIL, TEST_B_PASSWORD
// The script leaves one test universe behind (it prints its id) for manual cleanup.

import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { TEST_A_EMAIL, TEST_A_PASSWORD, TEST_B_EMAIL, TEST_B_PASSWORD } = process.env;

if (!url || !key || !TEST_A_EMAIL || !TEST_A_PASSWORD || !TEST_B_EMAIL || !TEST_B_PASSWORD) {
  console.error('Eksik ortam değişkeni. Gerekli: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, TEST_A_EMAIL, TEST_A_PASSWORD, TEST_B_EMAIL, TEST_B_PASSWORD');
  process.exit(2);
}

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures++;
}

const options = { auth: { persistSession: false, autoRefreshToken: false } };

async function login(email, password) {
  const client = createClient(url, key, options);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Giriş başarısız (${email}): ${error.message}`);
  return client;
}

function draftPayload(slug, title) {
  return {
    slug,
    title,
    experience: 'cosmic-timeline',
    locale: 'tr',
    access_mode: 'unlisted',
    theme: { id: 'white-gold', background: '#03040a', star: '#efe6d8', accent: '#e7c98c', secondary: '#f3eee5' },
    comet_duration: 18,
    music_enabled: false,
    draft_hosting_days: 90,
  };
}

function memoriesPayload() {
  return [{ id: randomUUID(), event_date: '1 Ocak', title: 'Test anısı', body: 'Test', appear_at: 0, sort_order: 1 }];
}

const anon = createClient(url, key, options);
const a = await login(TEST_A_EMAIL, TEST_A_PASSWORD);
const b = await login(TEST_B_EMAIL, TEST_B_PASSWORD);
const aUser = (await a.auth.getUser()).data.user;
const bUser = (await b.auth.getUser()).data.user;
check('A ve B farklı kullanıcılar', !!aUser && !!bUser && aUser.id !== bUser.id);

// A creates a draft.
const slug = `test-pub-${Date.now().toString(36)}`;
const { data: universeId, error: createError } = await a.rpc('save_universe_draft', {
  p_universe_id: null,
  p_universe_data: draftPayload(slug, 'Yayın testi'),
  p_memories: memoriesPayload(),
});
check('A taslak oluşturabilir', !createError && typeof universeId === 'string', createError?.message);
if (createError || typeof universeId !== 'string') process.exit(1);
console.log(`      test evreni id: ${universeId}`);

// B cannot read A's draft.
const { data: bRead } = await b.from('universes').select('id').eq('id', universeId);
check('B, A taslağını okuyamaz', (bRead ?? []).length === 0);

// B cannot overwrite A's draft.
const { error: bSaveError } = await b.rpc('save_universe_draft', {
  p_universe_id: universeId,
  p_universe_data: draftPayload(slug, 'Ele geçirildi'),
  p_memories: [],
});
check('B, A taslağını düzenleyemez', !!bSaveError, bSaveError?.code);

// B cannot publish A's draft; anonymous cannot publish anything.
const { error: bPublishError } = await b.rpc('publish_universe', { p_universe_id: universeId });
check('B, A evrenini yayınlayamaz', !!bPublishError, bPublishError?.code);
const { error: anonPublishError } = await anon.rpc('publish_universe', { p_universe_id: universeId });
check('Anonim kullanıcı yayınlayamaz', !!anonPublishError, anonPublishError?.code);

// A publishes.
const { data: publicSlug, error: publishError } = await a.rpc('publish_universe', { p_universe_id: universeId });
check('A yayınlayabilir', !publishError && typeof publicSlug === 'string' && publicSlug.startsWith(`${slug}-`), publishError?.message);
if (publishError || typeof publicSlug !== 'string') { console.log(`Sonuç: ${failures} hata`); process.exit(1); }

// Legacy slug is no longer a public link; the published link works for anyone, including B.
const { data: legacyData } = await anon.rpc('get_universe_by_slug', { p_slug: slug, p_session_token_hash: null, p_opening_token_hash: null });
check('Eski slug ile sayfa açılmaz', legacyData == null);
const { data: publicData } = await b.rpc('get_universe_by_slug', { p_slug: publicSlug, p_session_token_hash: null, p_opening_token_hash: null });
check('Yayın bağlantısı B tarafından açılabilir', publicData != null && publicData.slug === publicSlug);
check('Genel yanıtta owner_id ve iç alanlar yok', publicData != null && !('owner_id' in publicData) && !('draft_hosting_days' in publicData));

// B cannot unpublish A's universe.
const { error: bUnpublishError } = await b.rpc('unpublish_universe', { p_universe_id: universeId });
check('B, A evrenini yayından kaldıramaz', !!bUnpublishError, bUnpublishError?.code);

// Record first-publish values.
const { data: first } = await a.from('universes').select('public_slug, hosting_expires_at, published_at').eq('id', universeId).single();

// A unpublishes: link closes, values remain.
const { error: unpublishError } = await a.rpc('unpublish_universe', { p_universe_id: universeId });
check('A yayından kaldırabilir', !unpublishError, unpublishError?.message);
const { data: closedData } = await anon.rpc('get_universe_by_slug', { p_slug: publicSlug, p_session_token_hash: null, p_opening_token_hash: null });
check('Yayından kaldırınca bağlantı kapanır', closedData == null);

// A republishes: same link, same expiry, same first-publish time.
const { data: republishSlug, error: republishError } = await a.rpc('publish_universe', { p_universe_id: universeId });
check('Yeniden yayınlama başarılı', !republishError, republishError?.message);
check('Yeniden yayında public_slug aynı kalır', republishSlug === publicSlug);
const { data: second } = await a.from('universes').select('public_slug, hosting_expires_at, published_at').eq('id', universeId).single();
check('Yeniden yayında hosting_expires_at uzamaz', second?.hosting_expires_at === first?.hosting_expires_at, `${first?.hosting_expires_at} -> ${second?.hosting_expires_at}`);
check('Yeniden yayında published_at korunur', second?.published_at === first?.published_at);

// Back to draft so the test universe is not left public.
await a.rpc('unpublish_universe', { p_universe_id: universeId });

console.log(`\nSonuç: ${failures === 0 ? 'tüm kontroller geçti' : `${failures} kontrol başarısız`}`);
console.log(`Temizlik: test evreni (${universeId}) Supabase SQL Editor'dan silinmeli; test hesaplarını Authentication → Users'tan kaldırın.`);
process.exit(failures === 0 ? 0 : 1);
