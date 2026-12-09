'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';
import Link from 'next/link';
import { demoUniverses } from '@/lib/universe/demo-data';
import type { ExperienceId, Locale, ThemeId, UniverseConfig, UniverseMemory } from '@/types/universe';
import { UniversePreview } from '@/components/studio/universe-preview';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import type { Json } from '@/types/json';

const STORAGE_KEY = 'project-universe:studio-draft:v1';
const MAX_LOCAL_DRAFT_CHARS = 1_900_000;

type StudioDraft = {
  universe: UniverseConfig;
  hostingDays: number;
  slugSuffix?: string;
  savedAt?: string;
};

const experienceOptions: Array<{ id: ExperienceId; name: string; description: string }> = [
  { id: 'cosmic-timeline', name: 'Cosmic Timeline', description: 'İki kuyruklu yıldız, 3D uzay ve ışıklı anı durakları.' },
  { id: 'cinematic-story', name: 'Cinematic Story', description: 'Tam ekran fotoğraflar ve film gibi bölüm geçişleri.' },
  { id: 'memory-journal', name: 'Memory Journal', description: 'Polaroid fotoğraflar ve nostaljik anı defteri.' },
];

const themes: Record<ThemeId, UniverseConfig['theme']> = {
  'white-gold': { id: 'white-gold', background: '#03040a', star: '#efe6d8', accent: '#e7c98c', secondary: '#f3eee5' },
  violet: { id: 'violet', background: '#05040b', star: '#e8e0f4', accent: '#c7a8ff', secondary: '#f1edf8' },
  rose: { id: 'rose', background: '#09050b', star: '#f5dce7', accent: '#e8a9c6', secondary: '#faedf3' },
};

function makeId() {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return uuid;

  // Eski tarayıcılar için güvenlik amaçlı olmayan yedek ID üretimi.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

function createInitialDraft(): StudioDraft {
  const base = demoUniverses['demo-turkce'];
  const slugSuffix = makeId().replace(/[^a-z0-9]/gi, '').slice(0, 6).toLowerCase().padEnd(6, '0');
  return {
    hostingDays: 365,
    slugSuffix,
    universe: {
      ...base,
      id: 'local-studio-draft',
      slug: `benim-evrenim-${slugSuffix}`,
      title: 'Bizim Küçük Evrenimiz',
      status: 'draft',
      accessMode: 'unlisted',
      hostingExpiresAt: null,
      musicUrl: undefined,
      musicEnabled: false,
      memories: [
        {
          id: makeId(),
          date: '30 Aralık',
          title: 'Her şeyin başladığı gün',
          body: 'Hikâyenizin başlangıcını birkaç cümleyle anlatın.',
          photo: undefined,
          photoAlt: '',
          appearAt: 0,
          sortOrder: 1,
        },
        {
          id: makeId(),
          date: '12 Haziran',
          title: 'Unutamadığımız bir gün',
          body: 'Bu alana anınızı ve yalnızca size özel detayları yazın.',
          photo: undefined,
          photoAlt: '',
          appearAt: 34,
          sortOrder: 2,
        },
      ],
    },
  };
}

function slugify(value: string) {
  return value
    .toLocaleLowerCase('tr-TR')
    .replaceAll('ı', 'i')
    .replaceAll('ğ', 'g')
    .replaceAll('ü', 'u')
    .replaceAll('ş', 's')
    .replaceAll('ö', 'o')
    .replaceAll('ç', 'c')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

async function compressImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Lütfen bir görsel dosyası seçin.');
  if (file.size > 8 * 1024 * 1024) throw new Error('Fotoğraf 8 MB sınırını aşıyor.');

  const bitmap = await createImageBitmap(file);
  const maxDimension = 1440;
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Fotoğraf işlenemedi.');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => result ? resolve(result) : reject(new Error('Fotoğraf sıkıştırılamadı.')), 'image/jpeg', 0.78);
  });

  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Fotoğraf okunamadı.'));
    reader.onerror = () => reject(new Error('Fotoğraf okunamadı.'));
    reader.readAsDataURL(blob);
  });
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UniverseStudio() {
  const [draft, setDraft] = useState<StudioDraft>(() => createInitialDraft());
  const [ready, setReady] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [noticeError, setNoticeError] = useState(false);
  const [photoBusyId, setPhotoBusyId] = useState<string | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [loginRequired, setLoginRequired] = useState(false);

  const { universe } = draft;
  const imageBytes = useMemo(
    () => universe.memories.reduce((total, memory) => total + (memory.photo?.length ?? 0), 0),
    [universe.memories],
  );

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const isNewProject = params.get('new') === '1';
      const stored = isNewProject ? null : window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as StudioDraft;
        if (parsed?.universe?.memories && parsed.universe.experience) {
          setDraft(parsed);
        }
      }
    } catch {
      setNotice('Önceki taslak okunamadı. Yeni bir taslakla devam edebilirsiniz.');
      setNoticeError(true);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const cloudUniverseId = new URLSearchParams(window.location.search).get('universe');
    if (!cloudUniverseId) return;

    let cancelled = false;
    const loadCloudDraft = async () => {
      const supabase = createBrowserSupabaseClient();
      if (!supabase) {
        setNotice('Bulut taslağını açmak için Supabase bağlantısı yapılandırılmalı.');
        setNoticeError(true);
        return;
      }
      setCloudBusy(true);
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!authData.user) {
          setLoginRequired(true);
          throw new Error('Bu taslağı açmak için hesabınıza giriş yapın.');
        }

        const { data: row, error: universeError } = await supabase
          .from('universes')
          .select('*')
          .eq('id', cloudUniverseId)
          .eq('owner_id', authData.user.id)
          .single();
        if (universeError) throw universeError;

        const { data: memoryRows, error: memoriesError } = await supabase
          .from('memories')
          .select('*')
          .eq('universe_id', row.id)
          .order('sort_order', { ascending: true });
        if (memoriesError) throw memoriesError;
        const { data: mediaRows, error: mediaError } = await supabase
          .from('media_assets').select('id, storage_path').eq('universe_id', row.id).eq('media_kind', 'photo');
        if (mediaError) throw mediaError;
        const mediaPaths = mediaRows ?? [];
        const signedResult = mediaPaths.length
          ? await supabase.storage.from('universe-media').createSignedUrls(mediaPaths.map((asset) => asset.storage_path), 3600)
          : { data: [], error: null };
        if (signedResult.error) throw signedResult.error;
        const signedByPath = new Map((signedResult.data ?? []).map((item) => [item.path, item.signedUrl]));
        const signedByAsset = new Map(mediaPaths.map((asset) => [asset.id, signedByPath.get(asset.storage_path)]));
        if (cancelled) return;
        setDraft((current) => {
          const hasMatchingLocalDraft = current.universe.id === row.id;
          const localPhotos = new Map<string, string | undefined>();
          if (hasMatchingLocalDraft) {
            current.universe.memories.forEach((memory) => {
              if (memory.photo?.startsWith('data:image/')) localPhotos.set(memory.id, memory.photo);
            });
          }
          const locale: Locale = row.locale;
          const loadedUniverse: UniverseConfig = {
            id: row.id,
            experience: row.experience,
            slug: row.slug,
            locale,
            title: row.title,
            introEyebrow: row.intro_eyebrow,
            introLineOne: row.intro_line_one,
            introLineTwo: row.intro_line_two,
            enterLabel: row.enter_label,
            personOneLabel: row.person_one_label,
            personTwoLabel: row.person_two_label,
            meetingDate: row.meeting_date,
            meetingCaption: row.meeting_caption,
            memoriesLabel: row.memories_label,
            scrollHint: row.scroll_hint,
            soundOnLabel: locale === 'tr' ? 'Sesi aç' : 'Sound on',
            soundOffLabel: locale === 'tr' ? 'Sesi kapat' : 'Sound off',
            theme: row.theme as unknown as UniverseConfig['theme'],
            cometDuration: Number(row.comet_duration),
            musicUrl: row.music_url ?? undefined,
            musicEnabled: row.music_enabled,
            accessMode: row.access_mode,
            status: row.status,
            hostingExpiresAt: row.hosting_expires_at,
            memories: (memoryRows ?? []).map((memory) => ({
              id: memory.id,
              date: memory.event_date,
              title: memory.title,
              body: memory.body,
              photo: localPhotos.get(memory.id) ?? (memory.photo_asset_id ? signedByAsset.get(memory.photo_asset_id) ?? undefined : undefined),
              photoAssetId: memory.photo_asset_id ?? undefined,
              photoAlt: memory.photo_alt ?? '',
              appearAt: Number(memory.appear_at),
              sortOrder: memory.sort_order,
            })),
          };
          return { ...current, hostingDays: row.draft_hosting_days, universe: loadedUniverse };
        });
        setNotice(row.status === 'draft' ? 'Bulut taslağı hesabınızdan yüklendi.' : 'Bu evren taslak değil; yayınlanan sürümlerin düzenlenmesi henüz etkin değil.');
        setNoticeError(row.status !== 'draft');
      } catch (error) {
        if (!cancelled) {
          setNotice(error instanceof Error ? error.message : 'Bulut taslağı yüklenemedi.');
          setNoticeError(true);
        }
      } finally {
        if (!cancelled) setCloudBusy(false);
      }
    };

    void loadCloudDraft();
    return () => { cancelled = true; };
  }, [ready]);

  const updateUniverse = <K extends keyof UniverseConfig,>(key: K, value: UniverseConfig[K]) => {
    setDraft((current) => ({ ...current, universe: { ...current.universe, [key]: value } }));
  };

  const updateMemory = (id: string, changes: Partial<UniverseMemory>) => {
    setDraft((current) => ({
      ...current,
      universe: {
        ...current.universe,
        memories: current.universe.memories.map((memory) => memory.id === id ? { ...memory, ...changes } : memory),
      },
    }));
  };

  const addMemory = () => {
    setDraft((current) => {
      const nextOrder = current.universe.memories.length + 1;
      return {
        ...current,
        universe: {
          ...current.universe,
          memories: [...current.universe.memories, {
            id: makeId(),
            date: 'Yeni tarih',
            title: 'Yeni anımız',
            body: 'Bu anıyı birkaç cümleyle anlatın.',
            photoAlt: '',
            appearAt: nextOrder === 1 ? 0 : (current.universe.memories[nextOrder - 2]?.appearAt ?? 0) + 20,
            sortOrder: nextOrder,
          }],
        },
      };
    });
  };

  const removeMemory = (id: string) => {
    setDraft((current) => ({
      ...current,
      universe: {
        ...current.universe,
        memories: current.universe.memories
          .filter((memory) => memory.id !== id)
          .map((memory, index) => ({ ...memory, sortOrder: index + 1 })),
      },
    }));
  };

  const moveMemory = (id: string, direction: -1 | 1) => {
    setDraft((current) => {
      const memories = [...current.universe.memories].sort((a, b) => a.sortOrder - b.sortOrder);
      const index = memories.findIndex((memory) => memory.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= memories.length) return current;
      [memories[index], memories[target]] = [memories[target], memories[index]];
      return {
        ...current,
        universe: { ...current.universe, memories: memories.map((memory, sortOrder) => ({ ...memory, sortOrder: sortOrder + 1 })) },
      };
    });
  };

  const handlePhoto = async (id: string, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhotoBusyId(id);
    setNotice('Fotoğraf hazırlanıyor…');
    setNoticeError(false);
    try {
      const dataUrl = await compressImage(file);
      const currentOtherPhotoBytes = universe.memories
        .filter((memory) => memory.id !== id)
        .reduce((total, memory) => total + (memory.photo?.length ?? 0), 0);
      if (currentOtherPhotoBytes + dataUrl.length > MAX_LOCAL_DRAFT_CHARS) {
        throw new Error('Bu tarayıcıdaki demo taslağı için toplam fotoğraf boyutu yaklaşık 1,9 MB ile sınırlı. Daha küçük görseller deneyin.');
      }
      updateMemory(id, { photo: dataUrl, photoAssetId: undefined, photoAlt: file.name.replace(/\.[^.]+$/, '') });
      setNotice('Fotoğraf hazırlandı. Buluta kaydettiğinde özel depoya yüklenecek.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Fotoğraf eklenemedi.');
      setNoticeError(true);
    } finally {
      setPhotoBusyId(null);
    }
  };

  const saveDraft = () => {
    try {
      const payload: StudioDraft = { ...draft, savedAt: new Date().toISOString() };
      const serialized = JSON.stringify(payload);
      if (serialized.length > MAX_LOCAL_DRAFT_CHARS) {
        throw new Error('Taslak tarayıcıda saklanamayacak kadar büyük. Fotoğrafları küçültün veya bazılarını kaldırın.');
      }
      window.localStorage.setItem(STORAGE_KEY, serialized);
      setNotice('Taslak bu tarayıcıya kaydedildi. Supabase hesabına henüz senkronize edilmedi.');
      setNoticeError(false);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Taslak kaydedilemedi.');
      setNoticeError(true);
    }
  };

  const saveDraftToCloud = async () => {
    setLoginRequired(false);
    setNotice('');
    setNoticeError(false);

    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setNotice('Bulut kaydı henüz yapılandırılmadı. Önce Supabase bağlantısı ve 0003 migration kurulmalı.');
      setNoticeError(true);
      return;
    }

    if (!/^[a-z0-9][a-z0-9-]{2,48}$/.test(universe.slug)) {
      setNotice('Bağlantı adı en az 3 karakter olmalı; küçük harf, rakam ve tire kullanın.');
      setNoticeError(true);
      return;
    }

    if (universe.accessMode !== 'unlisted') {
      setNotice('Şifreli erişim henüz etkin değil. Şimdilik bağlantıyı bilenler seçeneğini kullanın.');
      setNoticeError(true);
      return;
    }

    setCloudBusy(true);
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) {
        setLoginRequired(true);
        setNotice('Buluta kaydetmek için önce giriş yapın veya hesap oluşturun.');
        setNoticeError(true);
        return;
      }

      const universePayload: Json = {
        slug: universe.slug,
        experience: universe.experience,
        locale: universe.locale,
        title: universe.title,
        intro_eyebrow: universe.introEyebrow,
        intro_line_one: universe.introLineOne,
        intro_line_two: universe.introLineTwo,
        enter_label: universe.enterLabel,
        person_one_label: universe.personOneLabel,
        person_two_label: universe.personTwoLabel,
        meeting_date: universe.meetingDate,
        meeting_caption: universe.meetingCaption,
        memories_label: universe.memoriesLabel,
        scroll_hint: universe.scrollHint,
        theme: universe.theme as unknown as Json,
        comet_duration: universe.cometDuration,
        music_enabled: universe.musicEnabled,
        music_url: universe.musicUrl?.trim() || null,
        access_mode: universe.accessMode,
        draft_hosting_days: draft.hostingDays,
      };
      const memoriesPayload: Json = universe.memories
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((memory, index) => ({
          id: memory.id,
          event_date: memory.date,
          title: memory.title,
          body: memory.body,
          photo_alt: memory.photoAlt ?? null,
          appear_at: memory.appearAt,
          sort_order: index + 1,
        }));

      const { data: savedId, error: saveError } = await supabase.rpc('save_universe_draft', {
        p_universe_id: isUuid(universe.id) ? universe.id : null,
        p_universe_data: universePayload,
        p_memories: memoriesPayload,
      });
      if (saveError) throw saveError;
      if (typeof savedId !== 'string') throw new Error('Bulut kaydı tamamlandı ancak evren kimliği alınamadı.');

      const attachmentRows: Array<{ memory_id: string; asset_id: string | null }> = [];
      const memoriesWithAssets = [...universe.memories].sort((a, b) => a.sortOrder - b.sortOrder);
      for (const memory of memoriesWithAssets) {
        let assetId = memory.photoAssetId ?? null;
        if (memory.photo?.startsWith('data:image/')) {
          const blob = await (await fetch(memory.photo)).blob();
          const storagePath = `${authData.user.id}/${savedId}/${makeId()}.jpg`;
          const { error: uploadError } = await supabase.storage.from('universe-media').upload(storagePath, blob, {
            contentType: 'image/jpeg', cacheControl: '3600', upsert: false,
          });
          if (uploadError) throw uploadError;
          const { data: registeredId, error: registerError } = await supabase.rpc('register_universe_photo', {
            p_universe_id: savedId, p_storage_path: storagePath, p_original_filename: memory.photoAlt || 'photo.jpg',
          });
          if (registerError) {
            await supabase.storage.from('universe-media').remove([storagePath]);
            throw registerError;
          }
          if (typeof registeredId !== 'string') throw new Error('Fotoğraf medya kimliği alınamadı.');
          assetId = registeredId;
        }
        attachmentRows.push({ memory_id: memory.id, asset_id: assetId });
      }

      const { error: attachError } = await supabase.rpc('attach_universe_photos', {
        p_universe_id: savedId, p_attachments: attachmentRows as unknown as Json,
      });
      if (attachError) throw attachError;

      const keepAssetIds = attachmentRows.flatMap((item) => item.asset_id ? [item.asset_id] : []);
      const { data: orphanPaths, error: cleanupError } = await supabase.rpc('cleanup_universe_photo_assets', {
        p_universe_id: savedId, p_keep_asset_ids: keepAssetIds,
      });
      if (cleanupError) throw cleanupError;
      if (orphanPaths?.length) {
        const { error: removeError } = await supabase.storage.from('universe-media').remove(orphanPaths);
        if (removeError) console.error('Project Universe orphan photo cleanup:', removeError);
      }

      const { data: refreshedMedia, error: refreshedMediaError } = await supabase
        .from('media_assets').select('id, storage_path').eq('universe_id', savedId).eq('media_kind', 'photo');
      if (refreshedMediaError) throw refreshedMediaError;
      const refreshedPaths = refreshedMedia ?? [];
      const refreshedSigned = refreshedPaths.length
        ? await supabase.storage.from('universe-media').createSignedUrls(refreshedPaths.map((asset) => asset.storage_path), 3600)
        : { data: [], error: null };
      if (refreshedSigned.error) throw refreshedSigned.error;
      const refreshedSignedByPath = new Map((refreshedSigned.data ?? []).map((item) => [item.path, item.signedUrl]));
      const refreshedSignedByAsset = new Map(refreshedPaths.map((asset) => [asset.id, refreshedSignedByPath.get(asset.storage_path)]));

      const savedUniverse: UniverseConfig = {
        ...universe, id: savedId,
        memories: universe.memories.map((memory) => {
          const assetId = attachmentRows.find((item) => item.memory_id === memory.id)?.asset_id;
          return { ...memory, photoAssetId: assetId ?? undefined, photo: assetId ? refreshedSignedByAsset.get(assetId) ?? undefined : undefined };
        }),
      };
      const savedDraft: StudioDraft = { ...draft, universe: savedUniverse, savedAt: new Date().toISOString() };
      setDraft(savedDraft);
      window.history.replaceState({}, '', `/studio?universe=${encodeURIComponent(savedId)}`);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(savedDraft));
      } catch {
        // The server save is already complete; a local cache failure must not report it as failed.
      }
      setNotice('Taslak ve fotoğraflar özel bulut deposuna kaydedildi.');
      setNoticeError(false);
    } catch (error) {
      const errorObject = error !== null && typeof error === 'object'
  ? (error as Record<string, unknown>)
  : null;
const errorMessage =
  error instanceof Error
    ? error.message
    : typeof errorObject?.message === 'string'
      ? errorObject.message
      : String(error);
const errorCode = typeof errorObject?.code === 'string' ? ` [${errorObject.code}]` : '';
const errorDetails = typeof errorObject?.details === 'string' ? ` — ${errorObject.details}` : '';
const errorHint = typeof errorObject?.hint === 'string' ? ` — ${errorObject.hint}` : '';
console.error('Project Universe cloud save error:', error);
setNotice(`Bulut kaydı başarısız: ${errorMessage}${errorCode}${errorDetails}${errorHint}`);
setNoticeError(true);
} finally {
      setCloudBusy(false);
    }
  };

  const exportDraft = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${universe.slug || 'universe'}-draft.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice('JSON taslağı indirildi. Fotoğraflar da dosyaya dahil edildi.');
    setNoticeError(false);
  };

  const resetDraft = () => {
    if (!window.confirm('Mevcut taslağı silip örnek bilgilerle yeniden başlatmak istiyor musunuz?')) return;
    window.localStorage.removeItem(STORAGE_KEY);
    setDraft(createInitialDraft());
    window.history.replaceState({}, '', '/studio?new=1');
    setNotice('Yeni örnek taslak oluşturuldu.');
    setNoticeError(false);
  };

  const updateLocale = (locale: Locale) => {
    updateUniverse('locale', locale);
    if (locale === 'en') {
      updateUniverse('enterLabel', 'Enter our universe');
      updateUniverse('soundOnLabel', 'Sound on');
      updateUniverse('soundOffLabel', 'Sound off');
      updateUniverse('memoriesLabel', 'MOMENTS IN OUR STORY');
      updateUniverse('scrollHint', 'Scroll to explore · Drag to look around');
    } else {
      updateUniverse('enterLabel', 'Evrenimize gir');
      updateUniverse('soundOnLabel', 'Sesi aç');
      updateUniverse('soundOffLabel', 'Sesi kapat');
      updateUniverse('memoriesLabel', 'HİKÂYEMİZDEN ANLAR');
      updateUniverse('scrollHint', 'Kaydırarak keşfet · Sürükleyerek bak');
    }
  };

  const handleTitleChange = (value: string) => {
    setDraft((current) => ({
      ...current,
      universe: {
        ...current.universe,
        title: value,
        slug: current.slugSuffix && (
          current.universe.slug === `${slugify(current.universe.title) || 'benim-evrenim'}-${current.slugSuffix}`
          || current.universe.slug === `benim-evrenim-${current.slugSuffix}`
        )
          ? `${slugify(value) || 'benim-evrenim'}-${current.slugSuffix}`
          : current.universe.slug === slugify(current.universe.title)
            ? slugify(value) || 'benim-evrenim'
            : current.universe.slug,
      },
    }));
  };

  const setExperience = (experience: ExperienceId) => updateUniverse('experience', experience);
  const setTheme = (themeId: ThemeId) => updateUniverse('theme', themes[themeId]);

  if (previewOpen) {
    return <UniversePreview universe={{ ...universe, status: 'published' }} onClose={() => setPreviewOpen(false)} />;
  }

  return (
    <main className="studio-shell">
      <header className="studio-topbar">
        <Link className="studio-brand" href="/">PROJECT <span>UNIVERSE</span></Link>
        <div className="studio-topbar-right"><span>STUDIO · TASLAK MODU</span><Link href="/dashboard">Hesabım</Link><Link href="/">Ana sayfa</Link></div>
      </header>

      <div className="studio-layout">
        <aside className="studio-sidebar">
          <div className="studio-sidebar-kicker">YOUR CREATIVE SPACE</div>
          <h1>Evrenini<br /><em>oluştur.</em></h1>
          <p>Hikâyenizin görünümünü seçin, anılarınızı ekleyin ve sonucu önizleyin.</p>
          <nav className="studio-step-nav" aria-label="Düzenleme bölümleri">
            <a href="#experience">01 <span>Tasarım</span></a>
            <a href="#story">02 <span>Hikâye</span></a>
            <a href="#memories">03 <span>Anılar</span></a>
            <a href="#settings">04 <span>Yayın ayarları</span></a>
          </nav>
          <div className="studio-local-note"><span>ⓘ</span> Fotoğraflar buluta kaydedildiğinde özel depoda tutulur; ziyaretçiler yalnızca yayınlanmış evrenlerdeki görsellere erişebilir.</div>
        </aside>

        <section className="studio-editor">
          <div className="studio-heading-row">
            <div><div className="eyebrow">UNIVERSE BUILDER</div><h2>Yeni bir hikâye</h2></div>
            <span className="studio-status">● TASLAK</span>
          </div>

          <section className="studio-section" id="experience">
            <div className="studio-section-heading"><span>01</span><div><h3>Deneyimini seç</h3><p>Aynı anılar, farklı bir anlatım.</p></div></div>
            <div className="studio-experience-options">
              {experienceOptions.map((option) => (
                <button type="button" key={option.id} className={`studio-experience-option ${universe.experience === option.id ? 'is-selected' : ''}`} onClick={() => setExperience(option.id)}>
                  <span className={`studio-option-art studio-option-art-${option.id}`} aria-hidden="true"><i /><b /><em /></span>
                  <span className="studio-option-copy"><strong>{option.name}</strong><small>{option.description}</small></span>
                  <span className="studio-option-check">{universe.experience === option.id ? '✓' : '+'}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="studio-section" id="story">
            <div className="studio-section-heading"><span>02</span><div><h3>Hikâyenin kimliği</h3><p>İlk ekranda ve deneyim boyunca görünecek metinler.</p></div></div>
            <div className="studio-form-grid">
              <label className="studio-field"><span>Dil</span><select value={universe.locale} onChange={(event) => updateLocale(event.target.value as Locale)}><option value="tr">Türkçe</option><option value="en">English</option></select></label>
              <label className="studio-field"><span>Sayfa başlığı</span><input value={universe.title} maxLength={70} onChange={(event) => handleTitleChange(event.target.value)} /></label>
              <label className="studio-field"><span>Bağlantı adı (slug)</span><input value={universe.slug} maxLength={48} onChange={(event) => updateUniverse('slug', slugify(event.target.value))} /><small>Örnek: mert-elif</small></label>
              <label className="studio-field"><span>Açılış üst yazısı</span><input value={universe.introEyebrow} maxLength={80} onChange={(event) => updateUniverse('introEyebrow', event.target.value)} /></label>
              <label className="studio-field"><span>Açılış başlığı · 1. satır</span><input value={universe.introLineOne} maxLength={55} onChange={(event) => updateUniverse('introLineOne', event.target.value)} /></label>
              <label className="studio-field"><span>Açılış başlığı · 2. satır</span><input value={universe.introLineTwo} maxLength={55} onChange={(event) => updateUniverse('introLineTwo', event.target.value)} /></label>
              <label className="studio-field"><span>Başlatma butonu</span><input value={universe.enterLabel} maxLength={45} onChange={(event) => updateUniverse('enterLabel', event.target.value)} /></label>
              <label className="studio-field"><span>İki kişinin kısa etiketi</span><div className="studio-inline-fields"><input aria-label="Birinci kişi etiketi" value={universe.personOneLabel} maxLength={18} onChange={(event) => updateUniverse('personOneLabel', event.target.value)} /><input aria-label="İkinci kişi etiketi" value={universe.personTwoLabel} maxLength={18} onChange={(event) => updateUniverse('personTwoLabel', event.target.value)} /></div></label>
              <label className="studio-field"><span>Özel tarih</span><input value={universe.meetingDate} maxLength={35} onChange={(event) => updateUniverse('meetingDate', event.target.value)} /></label>
              <label className="studio-field"><span>Tarihin alt yazısı</span><input value={universe.meetingCaption} maxLength={85} onChange={(event) => updateUniverse('meetingCaption', event.target.value)} /></label>
            </div>
          </section>

          <section className="studio-section" id="memories">
            <div className="studio-section-heading"><span>03</span><div><h3>Anılarını ekle</h3><p>Fotoğraflar, tarihler ve görünme zamanları.</p></div></div>
            <div className="studio-memory-list">
              {universe.memories.slice().sort((a, b) => a.sortOrder - b.sortOrder).map((memory, index) => (
                <article className="studio-memory-card" key={memory.id}>
                  <div className="studio-memory-card-head"><div><span>ANI {String(index + 1).padStart(2, '0')}</span><strong>{memory.title || 'Yeni anı'}</strong></div><div className="studio-memory-actions"><button type="button" aria-label="Yukarı taşı" disabled={index === 0} onClick={() => moveMemory(memory.id, -1)}>↑</button><button type="button" aria-label="Aşağı taşı" disabled={index === universe.memories.length - 1} onClick={() => moveMemory(memory.id, 1)}>↓</button><button type="button" aria-label="Anıyı sil" onClick={() => removeMemory(memory.id)}>×</button></div></div>
                  <div className="studio-memory-grid">
                    <label className="studio-field"><span>Tarih</span><input value={memory.date} maxLength={40} onChange={(event) => updateMemory(memory.id, { date: event.target.value })} /></label>
                    <label className="studio-field"><span>Başlık</span><input value={memory.title} maxLength={70} onChange={(event) => updateMemory(memory.id, { title: event.target.value })} /></label>
                    <label className="studio-field studio-field-wide"><span>Anı metni</span><textarea rows={3} maxLength={700} value={memory.body} onChange={(event) => updateMemory(memory.id, { body: event.target.value })} /></label>
                    <label className="studio-field"><span>Görünme zamanı (saniye)</span><input type="number" min={0} max={3600} value={memory.appearAt} onChange={(event) => updateMemory(memory.id, { appearAt: Math.max(0, Math.min(3600, Number(event.target.value) || 0)) })} /></label>
                    <label className="studio-field"><span>Fotoğraf açıklaması (alt metin)</span><input value={memory.photoAlt ?? ''} maxLength={140} onChange={(event) => updateMemory(memory.id, { photoAlt: event.target.value })} /></label>
                    <label className="studio-field"><span>Fotoğraf</span><span className="studio-upload-control"><input type="file" accept="image/*" onChange={(event) => void handlePhoto(memory.id, event)} disabled={photoBusyId === memory.id} /><small>{photoBusyId === memory.id ? 'Hazırlanıyor…' : memory.photo ? 'Fotoğraf değiştir' : 'Fotoğraf seç'}</small></span></label>
                  </div>
                  {memory.photo ? <div className="studio-memory-photo-preview"><img src={memory.photo} alt={memory.photoAlt || memory.title} /><div><span>{memory.photoAlt || 'Yüklenen fotoğraf'}</span><button type="button" onClick={() => updateMemory(memory.id, { photo: undefined, photoAssetId: undefined, photoAlt: '' })}>Fotoğrafı kaldır</button></div></div> : null}
                </article>
              ))}
            </div>
            <button className="studio-add-memory" type="button" onClick={addMemory}>＋ Yeni anı ekle</button>
          </section>

          <section className="studio-section" id="settings">
            <div className="studio-section-heading"><span>04</span><div><h3>Görünüm ve yayın ayarları</h3><p>Renk, hareket, erişim ve yayın süresi.</p></div></div>
            <div className="studio-form-grid">
              <label className="studio-field"><span>Renk teması</span><select value={universe.theme.id} onChange={(event) => setTheme(event.target.value as ThemeId)}><option value="white-gold">White Gold</option><option value="violet">Violet Dream</option><option value="rose">Rose Romance</option></select></label>
              <label className="studio-field"><span>Kuyruklu yıldız süresi (saniye)</span><input type="number" min={5} max={90} value={universe.cometDuration} onChange={(event) => updateUniverse('cometDuration', Math.max(5, Math.min(90, Number(event.target.value) || 18)))} /></label>
              <label className="studio-field"><span>Hosting süresi (gün)</span><select value={draft.hostingDays} onChange={(event) => setDraft((current) => ({ ...current, hostingDays: Number(event.target.value) }))}><option value={90}>90 gün</option><option value={180}>180 gün</option><option value={365}>365 gün</option><option value={730}>730 gün</option><option value={1095}>1095 gün</option></select></label>
              <label className="studio-field"><span>Erişim türü</span><select value={universe.accessMode} onChange={(event) => updateUniverse('accessMode', event.target.value as UniverseConfig['accessMode'])}><option value="unlisted">Bağlantıyı bilenler</option><option value="password" disabled>Şifreli erişim · sonraki geliştirme</option></select></label>
              <label className="studio-field studio-field-wide"><span>Müzik bağlantısı (isteğe bağlı)</span><input type="url" placeholder="https://.../music.mp3" value={universe.musicUrl ?? ''} onChange={(event) => { updateUniverse('musicUrl', event.target.value || undefined); updateUniverse('musicEnabled', Boolean(event.target.value)); }} /><small>Yalnızca kullanma hakkınız bulunan ses dosyalarının bağlantısını ekleyin.</small></label>
            </div>
            <label className="studio-check-row"><input type="checkbox" checked={universe.musicEnabled} disabled={!universe.musicUrl} onChange={(event) => updateUniverse('musicEnabled', event.target.checked)} /><span><strong>Arka plan müziği açık</strong><small>Müzik, ziyaretçinin ilk dokunuşundan sonra başlatılır.</small></span></label>
          </section>

          <section className="studio-save-panel">
            <div><span>{isUuid(universe.id) ? 'CLOUD DRAFT' : 'LOCAL DRAFT'}</span><strong>{universe.memories.length} anı · {formatBytes(imageBytes)} fotoğraf verisi</strong><small>Bulut kaydı fotoğrafları özel depoya yükler ve anılarla güvenli biçimde eşleştirir.</small></div>
            <div className="studio-save-actions"><button type="button" className="studio-quiet-button" onClick={resetDraft}>Sıfırla</button><button type="button" className="studio-quiet-button" onClick={exportDraft}>JSON indir</button><button type="button" className="studio-preview-button" onClick={() => setPreviewOpen(true)}>Önizle ↗</button><button type="button" className="studio-save-button" onClick={saveDraft}>Yerel kaydet</button><button type="button" className="studio-cloud-save-button" onClick={saveDraftToCloud} disabled={cloudBusy || !ready}>{cloudBusy ? 'Bulut işlemi…' : 'Buluta kaydet ↗'}</button></div>
          </section>
          {notice ? <p className={`studio-notice ${noticeError ? 'is-error' : ''}`} role="status">{notice}{loginRequired ? <> <Link href="/auth?next=%2Fstudio">Giriş yap / hesap oluştur ↗</Link></> : null}</p> : null}
          {!ready ? <p className="studio-notice">Önceki taslak yükleniyor…</p> : null}
        </section>
      </div>
    </main>
  );
}
