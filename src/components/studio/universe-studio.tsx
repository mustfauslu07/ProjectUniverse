'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import Link from 'next/link';
import { demoUniverses } from '@/lib/universe/demo-data';
import type { ExperienceId, Locale, ThemeId, UniverseConfig, UniverseMemory } from '@/types/universe';
import { UniversePreview } from '@/components/studio/universe-preview';
import { PhotoCropEditor } from '@/components/studio/photo-crop-editor';
import { RevisionHistoryPanel } from '@/components/studio/revision-history-panel';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import type { Json } from '@/types/json';

const MAX_DRAFT_IMAGE_CHARS = 1_900_000;
const LOCAL_DRAFT_KEY = 'project-universe:studio-recovery:v2';

type StudioDraft = {
  universe: UniverseConfig;
  hostingDays: number;
  slugSuffix?: string;
  savedAt?: string;
};

const experienceOptions: Array<{ id: ExperienceId; name: string; description: string }> = [
  { id: 'cosmic-timeline', name: 'Cosmic Timeline', description: 'İki ışıklı yıldızın buluştuğu 3D uzay ve kişisel anı durakları.' },
  { id: 'cinematic-story', name: 'Cinematic Story', description: 'Tam ekran fotoğraflar ve film gibi bölüm geçişleri.' },
  { id: 'memory-journal', name: 'Memory Journal', description: 'Polaroid fotoğraflar ve nostaljik anı defteri.' },
  { id: 'birthday-page', name: 'Doğum Günü Sayfası', description: 'Yıldızlı giriş, açılabilir 3D anı kitabı, kişisel mektup ve galaksi finali.' },
];

const themes: Record<ThemeId, UniverseConfig['theme']> = {
  'white-gold': { id: 'white-gold', background: '#03040a', star: '#efe6d8', accent: '#e7c98c', secondary: '#f3eee5' },
  violet: { id: 'violet', background: '#05040b', star: '#e8e0f4', accent: '#c7a8ff', secondary: '#f1edf8' },
  rose: { id: 'rose', background: '#09050b', star: '#f5dce7', accent: '#e8a9c6', secondary: '#faedf3' },
  emerald: { id: 'emerald', background: '#03100e', star: '#ddf4e9', accent: '#74d8b2', secondary: '#dffaf0' },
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

function createInitialDraft(templateSlug?: 'demo-journal'): StudioDraft {
  const isRabiaTemplate = templateSlug === 'demo-journal';
  const base = demoUniverses[isRabiaTemplate ? 'demo-journal' : 'demo-turkce'];
  const memories = isRabiaTemplate
    ? base.memories.map((memory, index) => ({
        ...memory, id: makeId(), photo: undefined, photoAssetId: undefined,
        photoAlt: '', sortOrder: index + 1,
      }))
    : [
        { id: makeId(), date: '30 Aralık', title: 'Her şeyin başladığı gün', body: 'Hikâyenizin başlangıcını birkaç cümleyle anlatın.', photo: undefined, photoAlt: '', appearAt: 0, sortOrder: 1 },
        { id: makeId(), date: '12 Haziran', title: 'Unutamadığımız bir gün', body: 'Bu alana anınızı ve yalnızca size özel detayları yazın.', photo: undefined, photoAlt: '', appearAt: 34, sortOrder: 2 },
      ];
  const slugSuffix = makeId().replace(/[^a-z0-9]/gi, '').slice(0, 6).toLowerCase().padEnd(6, '0');
  return {
    hostingDays: 365,
    slugSuffix: isRabiaTemplate ? undefined : slugSuffix,
    universe: {
      ...base,
      id: 'local-studio-draft',
      slug: isRabiaTemplate ? 'demo-journal' : `benim-evrenim-${slugSuffix}`,
      title: isRabiaTemplate ? 'Küçük Anılar Defterimiz' : 'Bizim Küçük Evrenimiz',
      status: 'draft', accessMode: isRabiaTemplate ? 'password' : 'unlisted',
      hostingExpiresAt: null, musicUrl: undefined, musicEnabled: false, musicPlaylist: [],
      voiceMessageUrl: '', voiceMessageAssetId: undefined,
      releaseAt: isRabiaTemplate ? '2026-12-30T00:00' : null,
      openingMode: 'direct', openingTitle: 'Sana küçük bir sürprizim var',
      openingMessage: '', welcomeMessage: 'Bu küçük evreni senin için hazırladım. Her köşesinde birlikte biriktirdiğimiz bir an var.',
      openingQuestion: '', openingHint: '', recipientRepliesEnabled: false,
      recipientReplyPrompt: 'Bu küçük evren sende nasıl bir his bıraktı?', linkExpiresAt: null,
      memories,
    },
  };
}

function formatLocalDateTimeInput(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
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

export function UniverseStudio({ rabiaMode = false }: { rabiaMode?: boolean } = {}) {
  const [draft, setDraft] = useState<StudioDraft>(() => createInitialDraft());
  const [ready, setReady] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [noticeError, setNoticeError] = useState(false);
  const [photoBusyId, setPhotoBusyId] = useState<string | null>(null);
  const [photoEditor, setPhotoEditor] = useState<{ memoryId: string; source: string; filename: string } | null>(null);
  const [openingAnswer, setOpeningAnswer] = useState('');
  const [draggingMemoryId, setDraggingMemoryId] = useState<string | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudDraftLoaded, setCloudDraftLoaded] = useState(false);
  const [cloudAutosaveStatus, setCloudAutosaveStatus] = useState<'idle' | 'waiting' | 'saved'>('idle');
  const cloudFingerprintRef = useRef('');
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const saveCloudRef = useRef<(() => Promise<void>) | null>(null);
  const [loginRequired, setLoginRequired] = useState(false);
  const [accessPassword, setAccessPassword] = useState('');
  const [passwordConfigured, setPasswordConfigured] = useState(false);
  const [localRecoveryReady, setLocalRecoveryReady] = useState(false);
  const [localRecoveryEnabled, setLocalRecoveryEnabled] = useState(false);
  const [localRecoveryStatus, setLocalRecoveryStatus] = useState<'ready' | 'saving' | 'saved' | 'unavailable'>('ready');

  const { universe } = draft;
  const imageBytes = useMemo(
    () => universe.memories.reduce((total, memory) => total + (memory.photo?.length ?? 0), 0),
    [universe.memories],
  );

  useEffect(() => {
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const cloudUniverseId = new URLSearchParams(window.location.search).get('universe');
    if (cloudUniverseId || rabiaMode) {
      // Cloud records are loaded from the authenticated database first. Never
      // overwrite them with an unrelated browser-local draft during hydration.
      setLocalRecoveryEnabled(false);
      setLocalRecoveryReady(false);
      return;
    }

    setLocalRecoveryEnabled(true);
    try {
      const raw = window.localStorage.getItem(LOCAL_DRAFT_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && 'universe' in parsed) {
          const candidate = parsed as StudioDraft;
          if (candidate.universe && typeof candidate.universe.slug === 'string'
            && Array.isArray(candidate.universe.memories)
            && ['cosmic-timeline', 'cinematic-story', 'memory-journal', 'birthday-page'].includes(candidate.universe.experience)) {
            setDraft(candidate);
            setNotice('Bu cihazda bulunan son taslağın geri yüklendi. Buluta kaydetmediğin değişiklikleri kaybolmadan düzenlemeye devam edebilirsin.');
            setNoticeError(false);
          }
        }
      }
      setLocalRecoveryStatus('ready');
    } catch (error) {
      console.warn('Project Universe local draft recovery could not be read:', error);
      setLocalRecoveryStatus('unavailable');
    }
    setLocalRecoveryReady(true);
  }, [ready, rabiaMode]);

  useEffect(() => {
    if (!ready || !localRecoveryReady || !localRecoveryEnabled || isUuid(draft.universe.id)) return;
    setLocalRecoveryStatus('saving');
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify({ ...draft, savedAt: new Date().toISOString() }));
        setLocalRecoveryStatus('saved');
      } catch (error) {
        console.warn('Project Universe local draft recovery could not be saved:', error);
        setLocalRecoveryStatus('unavailable');
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [ready, localRecoveryReady, localRecoveryEnabled, draft]);

  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams(window.location.search);
    const cloudUniverseId = params.get('universe');
    const cloudUniverseSlug = rabiaMode ? 'demo-journal' : params.get('slug');
    if (!cloudUniverseId && !cloudUniverseSlug) return;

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

        const { data: row, error: universeError } = cloudUniverseId
          ? await supabase.from('universes').select('*')
            .eq('id', cloudUniverseId).eq('owner_id', authData.user.id).single()
          : await supabase.from('universes').select('*')
            .eq('slug', cloudUniverseSlug as string).eq('owner_id', authData.user.id).single();

        if (universeError?.code === 'PGRST116' && rabiaMode && !cloudUniverseId) {
          setDraft(createInitialDraft('demo-journal'));
          setPasswordConfigured(false);
          setCloudDraftLoaded(false);
          setNotice('Rabia sayfası için ilk taslak hazır. Önce en az 8 karakterli bir erişim şifresi belirle, ardından buluta kaydet.');
          setNoticeError(false);
          return;
        }
        if (universeError) throw universeError;

        const { data: memoryRows, error: memoriesError } = await supabase
          .from('memories')
          .select('*')
          .eq('universe_id', row.id)
          .order('sort_order', { ascending: true });
        if (memoriesError) throw memoriesError;
        const { data: hasPassword, error: passwordStatusError } = await supabase.rpc('get_universe_password_status', {
          p_universe_id: row.id,
        });
        if (passwordStatusError) throw passwordStatusError;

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
            birthdayMessage: row.birthday_message ?? '',
            birthdayLetter: row.birthday_letter ?? '',
            birthdayFireworksCount: Number(row.birthday_fireworks_count ?? 32),
            cosmicMergeMessage: row.cosmic_merge_message ?? '',
            skyEventAt: formatLocalDateTimeInput(row.sky_event_at),
            skyLocation: row.sky_location ?? '',
            skyLatitude: row.sky_latitude ?? undefined,
            skyLongitude: row.sky_longitude ?? undefined,
            capsuleTitle: row.capsule_title ?? '',
            capsuleMessage: row.capsule_message ?? '',
            capsuleUnlockAt: formatLocalDateTimeInput(row.capsule_unlock_at),
            memoriesLabel: row.memories_label,
            scrollHint: row.scroll_hint,
            soundOnLabel: locale === 'tr' ? 'Sesi aç' : 'Sound on',
            soundOffLabel: locale === 'tr' ? 'Sesi kapat' : 'Sound off',
            theme: row.theme as unknown as UniverseConfig['theme'],
            cometDuration: Number(row.comet_duration),
            musicUrl: row.music_url ?? undefined,
            musicEnabled: row.music_enabled,
            musicPlaylist: Array.isArray(row.music_playlist) ? row.music_playlist.filter((item: unknown): item is string => typeof item === 'string') : [],
            voiceMessageUrl: row.voice_message_url ?? '',
            voiceMessageAssetId: row.voice_message_asset_id ?? undefined,
            releaseAt: formatLocalDateTimeInput(row.release_at),
            openingMode: row.opening_mode ?? 'direct',
            openingTitle: row.opening_title ?? '',
            openingMessage: row.opening_message ?? '',
            welcomeMessage: row.welcome_message ?? '',
            openingQuestion: row.opening_question ?? '',
            openingHint: row.opening_hint ?? '',
            recipientRepliesEnabled: row.recipient_replies_enabled ?? false,
            recipientReplyPrompt: row.recipient_reply_prompt ?? '',
            linkExpiresAt: formatLocalDateTimeInput(row.link_expires_at),
            accessMode: row.access_mode,
            status: row.status,
            hostingExpiresAt: row.hosting_expires_at,
            memories: (memoryRows ?? []).map((memory) => ({
              id: memory.id,
              date: memory.event_date,
              title: memory.title,
              body: memory.body,
              photo: localPhotos.get(memory.id) ?? (memory.photo_asset_id ? `/api/media/${memory.photo_asset_id}` : undefined),
              photoAssetId: memory.photo_asset_id ?? undefined,
              photoAlt: memory.photo_alt ?? '',
              locationLabel: memory.location_label ?? '',
              latitude: memory.latitude ?? undefined,
              longitude: memory.longitude ?? undefined,
              appearAt: Number(memory.appear_at),
              sortOrder: memory.sort_order,
            })),
          };
          const restoredDraft = { ...current, hostingDays: row.draft_hosting_days, universe: loadedUniverse };
          cloudFingerprintRef.current = JSON.stringify(restoredDraft);
          return restoredDraft;
        });
        setCloudDraftLoaded(true);
        setPasswordConfigured(Boolean(hasPassword));
        setAccessPassword('');
        setLocalRecoveryEnabled(false);
        setLocalRecoveryReady(true);
        setNotice(row.status === 'published' ? 'Yayındaki evren yüklendi. Kaydettiğiniz değişiklikler mevcut yayın bağlantısında saklanır; yayın süresi uzatılmaz.' : 'Bulut taslağı hesabınızdan yüklendi.');
        setNoticeError(false);
      } catch (error) {
        if (!cancelled) {
          setNotice(error instanceof Error ? error.message : 'Bulut taslağı yüklenemedi.');
          setNoticeError(true);
        }
      } finally {
        if (!cancelled) {
          setCloudBusy(false);
          setLocalRecoveryReady(true);
        }
      }
    };

    void loadCloudDraft();
    return () => { cancelled = true; };
  }, [ready, rabiaMode]);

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

  const reorderMemory = (sourceId: string, targetId: string) => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    setDraft((current) => {
      const memories = [...current.universe.memories].sort((a, b) => a.sortOrder - b.sortOrder);
      const from = memories.findIndex((item) => item.id === sourceId);
      const to = memories.findIndex((item) => item.id === targetId);
      if (from < 0 || to < 0) return current;
      const [moving] = memories.splice(from, 1);
      memories.splice(to, 0, moving);
      return { ...current, universe: { ...current.universe, memories: memories.map((memory, index) => ({ ...memory, sortOrder: index + 1 })) } };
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
      if (currentOtherPhotoBytes + dataUrl.length > MAX_DRAFT_IMAGE_CHARS) {
        throw new Error('Bu tarayıcıdaki demo taslağı için toplam fotoğraf boyutu yaklaşık 1,9 MB ile sınırlı. Daha küçük görseller deneyin.');
      }
      setPhotoEditor({ memoryId: id, source: dataUrl, filename: file.name.replace(/\.[^.]+$/, '') });
      setNotice('Fotoğraf kırpma ve döndürme ekranı açıldı.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Fotoğraf eklenemedi.');
      setNoticeError(true);
    } finally {
      setPhotoBusyId(null);
    }
  };

  const uploadVoiceMessage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!isUuid(universe.id)) {
      setNotice('Önce evreni buluta kaydet; ardından sesli mektubu özel depoya yükleyebilirsin.');
      setNoticeError(true);
      return;
    }
    setCloudBusy(true); setNotice('Sesli mektup özel depoya yükleniyor…'); setNoticeError(false);
    try {
      const body = new FormData(); body.set('file', file);
      const response = await fetch(`/api/universes/${encodeURIComponent(universe.id)}/voice`, { method: 'POST', body, cache: 'no-store' });
      const result = await response.json().catch(() => ({})) as { assetId?: string; error?: string };
      if (!response.ok || !result.assetId) throw new Error(result.error || 'Sesli mektup yüklenemedi.');
      updateUniverse('voiceMessageAssetId', result.assetId);
      updateUniverse('voiceMessageUrl', '');
      setNotice('Sesli mektup özel depoya yüklendi. Alıcıya yalnızca geçerli hediye erişimiyle dinletilecek.');
      setNoticeError(false);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Sesli mektup yüklenemedi.');
      setNoticeError(true);
    } finally { setCloudBusy(false); }
  };

  const removeVoiceMessage = async () => {
    if (!universe.voiceMessageAssetId) return;
    const supabase = createBrowserSupabaseClient();
    if (!supabase || !isUuid(universe.id)) return;
    setCloudBusy(true); setNotice('Sesli mektup bağlantısı kaldırılıyor…');
    const { error } = await supabase.rpc('set_universe_voice_asset', { p_universe_id: universe.id, p_asset_id: null });
    setCloudBusy(false);
    if (error) { setNotice(error.message); setNoticeError(true); return; }
    updateUniverse('voiceMessageAssetId', undefined);
    setNotice('Sesli mektup kaldırıldı. Önceki dosya sürüm geçmişi için özel depoda tutulabilir.');
    setNoticeError(false);
  };

  const saveDraftToCloud = async () => {
    const draftAtSave = draft;
    const openingAnswerAtSave = openingAnswer;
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

    // Validate feature settings before save_universe_draft so a failed special-feature
    // validation can never leave the ordinary universe fields partially saved.
    if (universe.capsuleUnlockAt && !universe.capsuleMessage?.trim()) {
      setNotice('Zaman kapsülüne açılma tarihi verdiysen bir mektup da yazmalısın.');
      setNoticeError(true);
      return;
    }
    if ((universe.skyLatitude == null) !== (universe.skyLongitude == null)) {
      setNotice('Gökyüzü hesabı için enlem ve boylamı birlikte gir.');
      setNoticeError(true);
      return;
    }
    if (universe.skyEventAt && (!universe.skyLocation?.trim() || universe.skyLatitude == null || universe.skyLongitude == null)) {
      setNotice('Gökyüzü haritası için tanışma tarihi, şehir ve koordinatları tamamla.');
      setNoticeError(true);
      return;
    }
    if (universe.memories.some((memory) => (memory.latitude == null) !== (memory.longitude == null))) {
      setNotice('Her anı için enlem ve boylamı birlikte gir veya ikisini de boş bırak.');
      setNoticeError(true);
      return;
    }
    if (universe.releaseAt && universe.linkExpiresAt && new Date(universe.linkExpiresAt).getTime() <= new Date(universe.releaseAt).getTime()) {
      setNotice('Bağlantı, hediye açılmadan önce sona eremez. Bitiş tarihini ileri al.');
      setNoticeError(true);
      return;
    }

    if (universe.accessMode === 'password' && accessPassword.length > 0
      && (accessPassword.length < 8 || new TextEncoder().encode(accessPassword).length > 72)) {
      setNotice('Şifre en az 8 karakter olmalı ve en fazla 72 bayt olmalıdır.');
      setNoticeError(true);
      return;
    }

    if (universe.accessMode === 'password' && !passwordConfigured && accessPassword.length === 0) {
      setNotice('Şifreli erişimi kullanmak için önce en az 8 karakterlik bir şifre belirleyin.');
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
        birthday_message: universe.birthdayMessage ?? '',
        birthday_letter: universe.birthdayLetter ?? '',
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
          location_label: memory.locationLabel ?? '',
          latitude: memory.latitude ?? null,
          longitude: memory.longitude ?? null,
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

      if (universe.experience === 'birthday-page' || universe.experience === 'memory-journal' || universe.birthdayMessage || universe.birthdayLetter) {
        const { error: birthdayContentError } = await supabase.rpc('save_birthday_content', {
          p_universe_id: savedId,
          p_message: universe.birthdayMessage ?? '',
          p_letter: universe.birthdayLetter ?? '',
          p_fireworks_count: Math.max(8, Math.min(100, Math.round(universe.birthdayFireworksCount ?? 32))),
        });
        if (birthdayContentError) throw birthdayContentError;
      }

      const { error: cosmicFeaturesError } = await supabase.rpc('save_cosmic_features', {
        p_universe_id: savedId,
        p_cosmic_merge_message: universe.cosmicMergeMessage ?? '',
        p_sky_event_at: universe.skyEventAt ? new Date(universe.skyEventAt).toISOString() : null,
        p_sky_location: universe.skyLocation ?? '',
        p_sky_latitude: universe.skyLatitude ?? null,
        p_sky_longitude: universe.skyLongitude ?? null,
        p_capsule_title: universe.capsuleTitle ?? '',
        p_capsule_message: universe.capsuleMessage ?? '',
        p_capsule_unlock_at: universe.capsuleUnlockAt ? new Date(universe.capsuleUnlockAt).toISOString() : null,
      });
      if (cosmicFeaturesError) throw cosmicFeaturesError;

      const { error: deliveryError } = await supabase.rpc('save_gift_delivery_settings', {
        p_universe_id: savedId,
        p_release_at: universe.releaseAt ? new Date(universe.releaseAt).toISOString() : null,
        p_opening_mode: universe.openingMode ?? 'direct',
        p_opening_title: universe.openingTitle ?? '',
        p_opening_message: universe.openingMessage ?? '',
        p_welcome_message: universe.welcomeMessage ?? '',
        p_opening_question: universe.openingQuestion ?? '',
        p_opening_hint: universe.openingHint ?? '',
        p_answer: openingAnswer.trim() || null,
        p_recipient_replies_enabled: universe.recipientRepliesEnabled ?? false,
        p_recipient_reply_prompt: universe.recipientReplyPrompt ?? '',
        p_link_expires_at: universe.linkExpiresAt ? new Date(universe.linkExpiresAt).toISOString() : null,
      });
      if (deliveryError) throw deliveryError;

      const { error: mediaSettingsError } = await supabase.rpc('save_universe_media_settings', {
        p_universe_id: savedId,
        p_music_playlist: (universe.musicPlaylist ?? []) as unknown as Json,
        p_voice_message_url: universe.voiceMessageUrl ?? '',
      });
      if (mediaSettingsError) throw mediaSettingsError;
      setOpeningAnswer((current) => current === openingAnswerAtSave ? '' : current);

      if (universe.accessMode === 'password') {
        if (accessPassword.length > 0) {
          const { error: passwordError } = await supabase.rpc('set_universe_password', {
            p_universe_id: savedId,
            p_password: accessPassword,
          });
          if (passwordError) throw passwordError;
          setPasswordConfigured(true);
          setAccessPassword('');
        }
      } else {
        const { error: clearPasswordError } = await supabase.rpc('clear_universe_password', {
          p_universe_id: savedId,
        });
        if (clearPasswordError) throw clearPasswordError;
        setPasswordConfigured(false);
        setAccessPassword('');
      }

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



      const savedUniverse: UniverseConfig = {
        ...universe, id: savedId,
        memories: universe.memories.map((memory) => {
          const assetId = attachmentRows.find((item) => item.memory_id === memory.id)?.asset_id;
          return { ...memory, photoAssetId: assetId ?? undefined, photo: assetId ? `/api/media/${assetId}` : undefined };
        }),
      };
      const savedDraft: StudioDraft = { ...draftAtSave, universe: savedUniverse, savedAt: new Date().toISOString() };
      const latestDraft = draftRef.current;
      const changedWhileSaving = JSON.stringify(latestDraft) !== JSON.stringify(draftAtSave);
      cloudFingerprintRef.current = JSON.stringify(savedDraft);
      if (!changedWhileSaving) {
        setDraft(savedDraft);
        setCloudAutosaveStatus('saved');
        try { window.localStorage.removeItem(LOCAL_DRAFT_KEY); } catch { /* Local recovery is optional. */ }
        setLocalRecoveryEnabled(false);
        setLocalRecoveryStatus('ready');
      } else {
        // Preserve edits made while the network save/upload was in flight. Only
        // replace photo data URLs when they are still the same as the snapshot.
        const savedAssetByMemory = new Map(attachmentRows.map((item) => [item.memory_id, item.asset_id]));
        setDraft((current) => ({
          ...current,
          universe: {
            ...current.universe,
            id: savedId,
            memories: current.universe.memories.map((memory) => {
              const snapshotMemory = draftAtSave.universe.memories.find((item) => item.id === memory.id);
              if (!snapshotMemory || memory.photo !== snapshotMemory.photo) return { ...memory, photoAssetId: undefined };
              const assetId = savedAssetByMemory.get(memory.id) ?? null;
              return { ...memory, photoAssetId: assetId ?? undefined, photo: assetId ? `/api/media/${assetId}` : undefined };
            }),
          },
        }));
        setCloudAutosaveStatus('waiting');
      }
      setCloudDraftLoaded(true);
      window.history.replaceState({}, '', rabiaMode
        ? `/rabia-editor?universe=${encodeURIComponent(savedId)}`
        : `/studio?universe=${encodeURIComponent(savedId)}`);
      setNotice(universe.status === 'published' ? 'Yayındaki evren güncellendi. Mevcut bağlantı korundu; yayın süresi uzatılmadı.' : 'Taslak ve fotoğraflar özel bulut deposuna kaydedildi.');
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

  saveCloudRef.current = saveDraftToCloud;

  useEffect(() => {
    if (!ready || !cloudDraftLoaded || !isUuid(draft.universe.id) || cloudBusy) return;
    const fingerprint = JSON.stringify(draft);
    if (fingerprint === cloudFingerprintRef.current) { setCloudAutosaveStatus('saved'); return; }
    setCloudAutosaveStatus('waiting');
    const timer = window.setTimeout(() => {
      if (saveCloudRef.current) void saveCloudRef.current();
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [draft, ready, cloudDraftLoaded, cloudBusy]);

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
    setDraft(createInitialDraft(rabiaMode ? 'demo-journal' : undefined));
    try { window.localStorage.removeItem(LOCAL_DRAFT_KEY); } catch { /* Storage may be unavailable in private mode. */ }
    setLocalRecoveryStatus('ready');
    setPasswordConfigured(false);
    setAccessPassword('');
    window.history.replaceState({}, '', rabiaMode ? '/rabia-editor?new=1' : '/studio?new=1');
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

  const setExperience = (experience: ExperienceId) => {
    setDraft((current) => {
      const isStarterDraft =
        current.universe.title === 'Bizim Küçük Evrenimiz' &&
        current.universe.introLineOne === 'Bazı yollar' &&
        current.universe.introLineTwo === 'birbirini bulur.';
      if (experience === 'birthday-page' && isStarterDraft) {
        return {
          ...current,
          universe: {
            ...current.universe,
            experience,
            title: 'İyi ki Doğdun',
            introEyebrow: 'BUGÜN SENİN GÜNÜN',
            introLineOne: 'İyi ki',
            introLineTwo: 'doğdun.',
            enterLabel: 'Sürprizi aç',
            meetingDate: 'DOĞUM GÜNÜN',
            meetingCaption: 'Nice güzel yaşlara, birlikte biriktireceğimiz anılara.',
            birthdayMessage: 'Bugün, senin varlığınla güzelleşen bütün anları kutlamak için güzel bir sebep. İyi ki varsın.',
            birthdayLetter: 'Yeni yaşın sana sağlık, huzur, bolca kahkaha ve kalbinden geçen güzellikleri getirsin. Kendinle gurur duyacağın, sevildiğini her gün hissedeceğin ve hayallerine biraz daha yaklaştığın bir yıl olsun.',
            memoriesLabel: 'GÜZEL ANILARIMIZ',
            scrollHint: 'Sürprizini keşfet',
          },
        };
      }
      return { ...current, universe: { ...current.universe, experience } };
    });
  };
  const applyTemplate = (preset: 'classic' | 'cosmic' | 'minimal' | 'celebrate') => {
    const presets = {
      classic: { theme: themes['white-gold'], eyebrow: 'BİZE ÖZEL BİR HİKÂYE', lineOne: 'Bazı anlar', lineTwo: 'hep bizimle kalır.' },
      cosmic: { theme: themes.violet, eyebrow: 'AYNI GÖKYÜZÜNDE', lineOne: 'Küçük bir evren', lineTwo: 'kadar sonsuz.' },
      minimal: { theme: themes.emerald, eyebrow: 'BİRLİKTE', lineOne: 'En güzel şey', lineTwo: 'hatırlamak.' },
      celebrate: { theme: themes.rose, eyebrow: 'BUGÜN SENİN GÜNÜN', lineOne: 'İyi ki', lineTwo: 'varsın.' },
    } as const;
    const selected = presets[preset];
    setDraft((current) => ({ ...current, universe: { ...current.universe, theme: selected.theme, introEyebrow: selected.eyebrow, introLineOne: selected.lineOne, introLineTwo: selected.lineTwo } }));
    setNotice('Hazır atmosfer uygulandı. Önizleyip metinleri kendine göre düzenleyebilirsin.');
    setNoticeError(false);
  };

  const setTheme = (themeId: ThemeId) => updateUniverse('theme', themes[themeId]);

  if (previewOpen) {
    return <UniversePreview universe={{ ...universe, status: 'published' }} onClose={() => setPreviewOpen(false)} />;
  }

  return (
    <main className="studio-shell">
      <header className="studio-topbar">
        <Link className="studio-brand" href="/">PROJECT <span>UNIVERSE</span></Link>
        <div className="studio-topbar-right"><span>{universe.status === 'published' ? 'STUDIO · YAYIN DÜZENLEME' : 'STUDIO · TASLAK MODU'}</span><Link href="/dashboard">Hesabım</Link><Link href="/">Ana sayfa</Link></div>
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
            <a href="#delivery">05 <span>Teslimat ve sürpriz</span></a>
          </nav>
          <div className="studio-local-note"><span>ⓘ</span> Fotoğraflar buluta kaydedildiğinde özel depoda tutulur; ziyaretçiler yalnızca yayınlanmış evrenlerdeki görsellere erişebilir.</div>
        </aside>

        <section className="studio-editor">
          <div className="studio-heading-row">
            <div><div className="eyebrow">{rabiaMode ? 'RABIA · ÖZEL DÜZENLEME' : 'UNIVERSE BUILDER'}</div><h2>{rabiaMode ? (universe.status === 'published' ? 'Rabia’nın sayfasını düzenle' : 'Rabia’nın sayfasını hazırla') : universe.status === 'published' ? 'Yayındaki hikâyeyi düzenle' : 'Yeni bir hikâye'}</h2></div>
            <span className="studio-status">{universe.status === 'published' ? '● YAYINDA' : '● TASLAK'}</span>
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
            <div className="pu-template-picker">
              <div><strong>Hazır atmosferler</strong><small>Tek dokunuşla renk ve açılış tonunu uygula; metinleri sonradan değiştirebilirsin.</small></div>
              <div className="pu-template-grid">
                <button type="button" onClick={() => applyTemplate('classic')}>✦ <span><strong>Romantik Klasik</strong><small>İnci · Şampanya</small></span></button>
                <button type="button" onClick={() => applyTemplate('cosmic')}>☄ <span><strong>Derin Evren</strong><small>Gece · Menekşe</small></span></button>
                <button type="button" onClick={() => applyTemplate('minimal')}>◌ <span><strong>Sade Anılar</strong><small>Temiz · Minimal</small></span></button>
                <button type="button" onClick={() => applyTemplate('celebrate')}>✧ <span><strong>Neşeli Kutlama</strong><small>Gül · Zümrüt</small></span></button>
              </div>
            </div>
          </section>

          <section className="studio-section" id="story">
            <div className="studio-section-heading"><span>02</span><div><h3>Hikâyenin kimliği</h3><p>İlk ekranda ve deneyim boyunca görünecek metinler.</p></div></div>
            <div className="studio-form-grid">
              <label className="studio-field"><span>Dil</span><select value={universe.locale} onChange={(event) => updateLocale(event.target.value as Locale)}><option value="tr">Türkçe</option><option value="en">English</option></select></label>
              <label className="studio-field"><span>Sayfa başlığı</span><input value={universe.title} maxLength={70} onChange={(event) => handleTitleChange(event.target.value)} /></label>
              <label className="studio-field"><span>Bağlantı adı (slug)</span><input value={universe.slug} maxLength={48} disabled={universe.status === 'published'} onChange={(event) => updateUniverse('slug', slugify(event.target.value))} /><small>{universe.status === 'published' ? 'Yayın bağlantısı sabittir ve düzenlerken değişmez.' : 'Örnek: mert-elif'}</small></label>
              <label className="studio-field"><span>Açılış üst yazısı</span><input value={universe.introEyebrow} maxLength={80} onChange={(event) => updateUniverse('introEyebrow', event.target.value)} /></label>
              <label className="studio-field"><span>Açılış başlığı · 1. satır</span><input value={universe.introLineOne} maxLength={55} onChange={(event) => updateUniverse('introLineOne', event.target.value)} /></label>
              <label className="studio-field"><span>Açılış başlığı · 2. satır</span><input value={universe.introLineTwo} maxLength={55} onChange={(event) => updateUniverse('introLineTwo', event.target.value)} /></label>
              <label className="studio-field"><span>Başlatma butonu</span><input value={universe.enterLabel} maxLength={45} onChange={(event) => updateUniverse('enterLabel', event.target.value)} /></label>
              <label className="studio-field"><span>İki kişinin kısa etiketi</span><div className="studio-inline-fields"><input aria-label="Birinci kişi etiketi" value={universe.personOneLabel} maxLength={18} onChange={(event) => updateUniverse('personOneLabel', event.target.value)} /><input aria-label="İkinci kişi etiketi" value={universe.personTwoLabel} maxLength={18} onChange={(event) => updateUniverse('personTwoLabel', event.target.value)} /></div></label>
              <label className="studio-field"><span>Özel tarih</span><input value={universe.meetingDate} maxLength={35} onChange={(event) => updateUniverse('meetingDate', event.target.value)} /></label>
              <label className="studio-field"><span>{universe.experience === 'birthday-page' ? 'Kutlama alt yazısı' : 'Tarihin alt yazısı'}</span><input value={universe.meetingCaption} maxLength={85} onChange={(event) => updateUniverse('meetingCaption', event.target.value)} /></label>
              {(universe.experience === 'birthday-page' || universe.experience === 'memory-journal') ? (
                <>
                  <div className="studio-birthday-copy-note"><strong>Doğum günü metinleri</strong><span>Açılış mesajını ve mektubu buradan kişiselleştir. Değişiklikler önizlemede görünür ve buluta kaydedilir.</span></div>
                  <label className="studio-field studio-field-wide"><span>Açılışta görünecek özel mesaj</span><textarea rows={4} maxLength={420} value={universe.birthdayMessage ?? ''} onChange={(event) => updateUniverse('birthdayMessage', event.target.value)} /><small>En fazla 420 karakter.</small></label>
                  <label className="studio-field studio-field-wide"><span>Açılabilir doğum günü mektubu</span><textarea rows={6} maxLength={1800} value={universe.birthdayLetter ?? ''} onChange={(event) => updateUniverse('birthdayLetter', event.target.value)} /><small>En fazla 1800 karakter. Mektup, ziyaretçi tarafından açıldığında gösterilir.</small></label>
                  {universe.experience === 'memory-journal' ? (
                    <label className="studio-field"><span>Final havai fişek sayısı</span><input type="number" min={8} max={100} step={1} value={universe.birthdayFireworksCount ?? 32} onChange={(event) => updateUniverse('birthdayFireworksCount', Math.max(8, Math.min(100, Number(event.target.value) || 8)))} /><small>8–100 arası. Mumları üfledikten 2 saniye sonra tüm ekranda patlar.</small></label>
                  ) : null}
                </>
              ) : null}
            </div>
          </section>

            {universe.experience === 'cosmic-timeline' ? (
              <div className="studio-cosmic-features">
                <div className="studio-cosmic-features-heading"><span>KOZMİK DENEYİM</span><strong>Birleşme, gökyüzü ve gelecekten gelen not</strong><small>Bu ayarlar ziyaretçinin iki yıldızı birleştirmesinden sonra açılır.</small></div>
                <label className="studio-field studio-field-wide"><span>Yıldızlar birleşince görünecek gizli mesaj</span><textarea rows={3} maxLength={500} value={universe.cosmicMergeMessage ?? ''} onChange={(event) => updateUniverse('cosmicMergeMessage', event.target.value)} placeholder="İki yolun da sonunda birbirini bulması gibi..." /><small>En fazla 500 karakter.</small></label>
                <label className="studio-field studio-field-wide"><span>Tanıştığınız şehir</span><input list="cosmic-city-suggestions" value={universe.skyLocation ?? ''} maxLength={120} onChange={(event) => {
                  const value = event.target.value;
                  updateUniverse('skyLocation', value);
                  const cityPresets: Record<string, [number, number]> = {
                    'antalya, türkiye': [36.8969, 30.7133], 'istanbul, türkiye': [41.0082, 28.9784],
                    'ankara, türkiye': [39.9334, 32.8597], 'izmir, türkiye': [38.4237, 27.1428],
                    'bursa, türkiye': [40.1885, 29.0610], 'adana, türkiye': [36.9914, 35.3308],
                    'gaziantep, türkiye': [37.0662, 37.3833], 'konya, türkiye': [37.8746, 32.4932],
                    'trabzon, türkiye': [41.0027, 39.7168], 'eskisehir, türkiye': [39.7667, 30.5256],
                    'eskişehir, türkiye': [39.7667, 30.5256], 'mersin, türkiye': [36.8121, 34.6415],
                    'muğla, türkiye': [37.2153, 28.3636], 'diyarbakır, türkiye': [37.9144, 40.2306],
                  };
                  const coordinates = cityPresets[value.trim().toLocaleLowerCase('tr-TR')];
                  // Never keep coordinates from the previous city after the location text changes.
                  updateUniverse('skyLatitude', coordinates?.[0]);
                  updateUniverse('skyLongitude', coordinates?.[1]);
                }} placeholder="Antalya, Türkiye" /><datalist id="cosmic-city-suggestions">
                  <option value="Antalya, Türkiye"/><option value="İstanbul, Türkiye"/><option value="Ankara, Türkiye"/><option value="İzmir, Türkiye"/><option value="Bursa, Türkiye"/><option value="Adana, Türkiye"/><option value="Gaziantep, Türkiye"/><option value="Konya, Türkiye"/><option value="Trabzon, Türkiye"/><option value="Eskişehir, Türkiye"/><option value="Mersin, Türkiye"/><option value="Muğla, Türkiye"/>
                </datalist><small>Listeden bir şehir seçersen koordinatlar otomatik dolar. Başka bir şehir için koordinatları elle girebilirsin.</small></label>
                <label className="studio-field"><span>Tanışma tarihi ve saati</span><input type="datetime-local" value={universe.skyEventAt ?? ''} onChange={(event) => updateUniverse('skyEventAt', event.target.value)} /><small>Saat bilinmiyorsa 21.00 seçebilirsin.</small></label>
                <label className="studio-field"><span>Enlem</span><input type="number" min={-90} max={90} step="any" value={universe.skyLatitude ?? ''} onChange={(event) => updateUniverse('skyLatitude', event.target.value === '' ? undefined : Math.max(-90, Math.min(90, Number(event.target.value))))} placeholder="36.8969" /></label>
                <label className="studio-field"><span>Boylam</span><input type="number" min={-180} max={180} step="any" value={universe.skyLongitude ?? ''} onChange={(event) => updateUniverse('skyLongitude', event.target.value === '' ? undefined : Math.max(-180, Math.min(180, Number(event.target.value))))} placeholder="30.7133" /></label>
                <div className="studio-cosmic-divider" />
                <label className="studio-field studio-field-wide"><span>Zaman kapsülü başlığı</span><input value={universe.capsuleTitle ?? ''} maxLength={120} onChange={(event) => updateUniverse('capsuleTitle', event.target.value)} placeholder="Gelecekteki sana..." /></label>
                <label className="studio-field studio-field-wide"><span>Zaman kapsülü mektubu</span><textarea rows={5} maxLength={4000} value={universe.capsuleMessage ?? ''} onChange={(event) => updateUniverse('capsuleMessage', event.target.value)} placeholder="Bu mesajı açtığında..." /><small>En fazla 4000 karakter. Kilitli kapsülün metni açılma tarihinden önce ziyaretçiye gönderilmez.</small></label>
                <label className="studio-field studio-field-wide"><span>Kapsülün açılacağı tarih ve saat</span><input type="datetime-local" value={universe.capsuleUnlockAt ?? ''} onChange={(event) => updateUniverse('capsuleUnlockAt', event.target.value)} /><small>Boş bırakırsan kapsül hemen açılabilir olur.</small></label>
              </div>
            ) : null}
          <section className="studio-section" id="memories">
            <div className="studio-section-heading"><span>03</span><div><h3>{universe.experience === 'memory-journal' ? 'Anı sayfalarını düzenle' : 'Anılarını ekle'}</h3><p>{universe.experience === 'memory-journal' ? `${universe.memories.length} sayfa hazır. Her anı bir defter sayfasıdır; dilediğin kadar ekleyebilir, silebilir ve sıralayabilirsin.` : '15–20 anı sayfası güzel bir uzunluk olur. İstediğin kadar sayfa ekleyebilir, silebilir ve sıralayabilirsin.'}</p></div></div>
            <div className="studio-memory-list">
              {universe.memories.slice().sort((a, b) => a.sortOrder - b.sortOrder).map((memory, index) => (
                <article className={`studio-memory-card${draggingMemoryId === memory.id ? ' is-dragging' : ''}`} key={memory.id} draggable onDragStart={(event) => { setDraggingMemoryId(memory.id); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', memory.id); }} onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; }} onDrop={(event) => { event.preventDefault(); const sourceId = event.dataTransfer.getData('text/plain') || draggingMemoryId; if (sourceId) reorderMemory(sourceId, memory.id); setDraggingMemoryId(null); }} onDragEnd={() => setDraggingMemoryId(null)}>
                  <div className="studio-memory-card-head"><div><span>{universe.experience === 'memory-journal' ? 'SAYFA' : 'ANI'} {String(index + 1).padStart(2, '0')}</span><strong>{memory.title || 'Yeni anı'}</strong></div><div className="studio-memory-actions"><button type="button" aria-label="Yukarı taşı" disabled={index === 0} onClick={() => moveMemory(memory.id, -1)}>↑</button><button type="button" aria-label="Aşağı taşı" disabled={index === universe.memories.length - 1} onClick={() => moveMemory(memory.id, 1)}>↓</button><button type="button" aria-label="Anıyı sil" onClick={() => removeMemory(memory.id)}>×</button></div></div>
                  <div className="studio-memory-grid">
                    <label className="studio-field"><span>Tarih</span><input value={memory.date} maxLength={40} onChange={(event) => updateMemory(memory.id, { date: event.target.value })} /></label>
                    <label className="studio-field"><span>Başlık</span><input value={memory.title} maxLength={70} onChange={(event) => updateMemory(memory.id, { title: event.target.value })} /></label>
                    <label className="studio-field studio-field-wide"><span>Anı metni</span><textarea rows={3} maxLength={700} value={memory.body} onChange={(event) => updateMemory(memory.id, { body: event.target.value })} /></label>
                    <label className="studio-field"><span>Görünme zamanı (saniye)</span><input type="number" min={0} max={3600} value={memory.appearAt} onChange={(event) => updateMemory(memory.id, { appearAt: Math.max(0, Math.min(3600, Number(event.target.value) || 0)) })} /></label>
                    <label className="studio-field"><span>Fotoğraf açıklaması (alt metin)</span><input value={memory.photoAlt ?? ''} maxLength={140} onChange={(event) => updateMemory(memory.id, { photoAlt: event.target.value })} /></label>
                    <label className="studio-field"><span>Anı konumu</span><input value={memory.locationLabel ?? ''} maxLength={120} placeholder="Örn. Antalya sahili" onChange={(event) => updateMemory(memory.id, { locationLabel: event.target.value })} /></label>
                    <label className="studio-field"><span>Enlem / Boylam</span><div className="pu-coordinate-inputs"><input type="number" min={-90} max={90} step="any" value={memory.latitude ?? ''} placeholder="36.8969" onChange={(event) => updateMemory(memory.id, { latitude: event.target.value === '' ? undefined : Math.max(-90, Math.min(90, Number(event.target.value))) })} /><input type="number" min={-180} max={180} step="any" value={memory.longitude ?? ''} placeholder="30.7133" onChange={(event) => updateMemory(memory.id, { longitude: event.target.value === '' ? undefined : Math.max(-180, Math.min(180, Number(event.target.value))) })} /></div><small>İki koordinatı birlikte girersen alıcı haritada görebilir. <a href="https://www.openstreetmap.org" target="_blank" rel="noreferrer">Haritadan koordinat bul ↗</a></small></label>
                    <label className="studio-field"><span>Fotoğraf</span><span className="studio-upload-control"><input type="file" accept="image/*" onChange={(event) => void handlePhoto(memory.id, event)} disabled={photoBusyId === memory.id} /><small>{photoBusyId === memory.id ? 'Hazırlanıyor…' : memory.photo ? 'Fotoğraf değiştir' : 'Fotoğraf seç'}</small></span></label>
                  </div>
                  {memory.photo ? <div className="studio-memory-photo-preview"><img src={memory.photo} alt={memory.photoAlt || memory.title} /><div><span>{memory.photoAlt || 'Yüklenen fotoğraf'}</span><button type="button" onClick={() => updateMemory(memory.id, { photo: undefined, photoAssetId: undefined, photoAlt: '' })}>Fotoğrafı kaldır</button></div></div> : null}
                </article>
              ))}
            </div>
            <button className="studio-add-memory" type="button" onClick={addMemory}>＋ {universe.experience === 'memory-journal' ? 'Yeni sayfa ekle' : 'Yeni anı ekle'}</button>
          </section>

          <section className="studio-section" id="settings">
            <div className="studio-section-heading"><span>04</span><div><h3>Görünüm ve yayın ayarları</h3><p>Renk, hareket, erişim ve yayın süresi.</p></div></div>
            <div className="studio-form-grid">
              <label className="studio-field"><span>Renk teması</span><select value={universe.theme.id} onChange={(event) => setTheme(event.target.value as ThemeId)}><option value="white-gold">White Gold</option><option value="violet">Violet Dream</option><option value="rose">Rose Romance</option><option value="emerald">Emerald Dream</option></select></label>
              <label className="studio-field"><span>Kuyruklu yıldız süresi (saniye)</span><input type="number" min={5} max={90} value={universe.cometDuration} onChange={(event) => updateUniverse('cometDuration', Math.max(5, Math.min(90, Number(event.target.value) || 18)))} /></label>
              <label className="studio-field"><span>Hosting süresi (gün)</span><select value={draft.hostingDays} disabled={universe.status === 'published'} onChange={(event) => setDraft((current) => ({ ...current, hostingDays: Number(event.target.value) }))}><option value={90}>90 gün</option><option value={180}>180 gün</option><option value={365}>365 gün</option><option value={730}>730 gün</option><option value={1095}>1095 gün</option></select></label>
              <label className="studio-field"><span>Erişim türü</span><select value={universe.accessMode} onChange={(event) => updateUniverse('accessMode', event.target.value as UniverseConfig['accessMode'])}><option value="unlisted">Bağlantıyı bilenler</option><option value="password">Şifre korumalı</option></select></label>
              <label className="studio-field studio-field-wide"><span>Evren şifresi</span><input type="password" autoComplete="new-password" maxLength={72} value={accessPassword} disabled={universe.accessMode !== 'password'} placeholder={passwordConfigured ? 'Değiştirmek için yeni şifre girin' : 'En az 8 karakter'} onChange={(event) => setAccessPassword(event.target.value)} /><small>{universe.accessMode !== 'password' ? 'Önce şifre korumalı erişimi seçin.' : passwordConfigured ? 'Bu evren için şifre kayıtlı. Boş bırakırsanız mevcut şifre korunur.' : 'En az 8 karakter girin. Şifre güvenli biçimde hashlenir; düz metin saklanmaz.'}</small></label>
              <label className="studio-field studio-field-wide"><span>Müzik bağlantısı (isteğe bağlı)</span><input type="url" placeholder="https://.../music.mp3" value={universe.musicUrl ?? ''} onChange={(event) => { updateUniverse('musicUrl', event.target.value || undefined); updateUniverse('musicEnabled', Boolean(event.target.value)); }} /><small>Yalnızca kullanma hakkınız bulunan ses dosyalarının bağlantısını ekleyin.</small></label>
            </div>
            <label className="studio-check-row"><input type="checkbox" checked={universe.musicEnabled} disabled={!universe.musicUrl} onChange={(event) => updateUniverse('musicEnabled', event.target.checked)} /><span><strong>Arka plan müziği açık</strong><small>Müzik, ziyaretçinin ilk dokunuşundan sonra başlatılır.</small></span></label>
          </section>

          <section className="studio-section pu-delivery-section" id="delivery">
            <div className="studio-section-heading"><span>05</span><div><h3>Teslimat ve sürpriz açılışı</h3><p>Hediyenin ne zaman ve nasıl açılacağını belirle.</p></div></div>
            <div className="studio-form-grid">
              <label className="studio-field"><span>Hediyenin açılacağı tarih ve saat</span><input type="datetime-local" value={universe.releaseAt ?? ''} onChange={(event) => updateUniverse('releaseAt', event.target.value || null)} /><small>Boş bırakırsan yayınla dediğinde hemen açılır. Zamanlama için en az 5 dakika sonrası seçilmeli.</small></label>
              <label className="studio-field"><span>Özel bağlantı bitiş tarihi (isteğe bağlı)</span><input type="datetime-local" value={universe.linkExpiresAt ?? ''} onChange={(event) => updateUniverse('linkExpiresAt', event.target.value || null)} /><small>Belirlediğin tarihte bağlantı erişimi sona erer.</small></label>
              <label className="studio-field"><span>Açılış deneyimi</span><select value={universe.openingMode ?? 'direct'} onChange={(event) => updateUniverse('openingMode', event.target.value as 'direct' | 'sealed' | 'riddle')}><option value="direct">Doğrudan açılış</option><option value="sealed">Mühürlü zarf</option><option value="riddle">Küçük bir bulmaca</option></select></label>
              <label className="studio-field"><span>Açılış başlığı</span><input maxLength={120} value={universe.openingTitle ?? ''} onChange={(event) => updateUniverse('openingTitle', event.target.value)} placeholder="Sana küçük bir sürprizim var" /></label>
              <label className="studio-field studio-field-wide"><span>Mühür / zarf üzerindeki mesaj</span><textarea rows={3} maxLength={1200} value={universe.openingMessage ?? ''} onChange={(event) => updateUniverse('openingMessage', event.target.value)} placeholder="Bu mektubu açtığında…" /></label>
              <label className="studio-field studio-field-wide"><span>Hediye açıldıktan sonra karşılama notu</span><textarea rows={3} maxLength={600} value={universe.welcomeMessage ?? ''} onChange={(event) => updateUniverse('welcomeMessage', event.target.value)} placeholder="Bu küçük evreni senin için hazırladım…" /><small>Alıcı hediyeyi açtıktan sonra hikâyenin altında bu özel notu görecek.</small></label>
              {universe.openingMode === 'riddle' ? <>
                <label className="studio-field studio-field-wide"><span>Alıcının göreceği soru</span><input maxLength={240} value={universe.openingQuestion ?? ''} onChange={(event) => updateUniverse('openingQuestion', event.target.value)} placeholder="İlk buluştuğumuz yer neresiydi?" /></label>
                <label className="studio-field"><span>İpucu (isteğe bağlı)</span><input maxLength={240} value={universe.openingHint ?? ''} onChange={(event) => updateUniverse('openingHint', event.target.value)} /></label>
                <label className="studio-field"><span>Doğru cevap</span><input type="password" autoComplete="new-password" maxLength={72} value={openingAnswer} onChange={(event) => setOpeningAnswer(event.target.value)} placeholder="Yeni evrende en az 2 karakter" /><small>Boş bırakırsan kayıtlı cevap korunur. Cevap bcrypt ile hashlenir; düz metin saklanmaz.</small></label>
              </> : null}
              <label className="studio-field studio-field-wide"><span>Alıcının yanıt bırakması</span><span className="pu-inline-check"><input type="checkbox" checked={Boolean(universe.recipientRepliesEnabled)} onChange={(event) => updateUniverse('recipientRepliesEnabled', event.target.checked)} /> Yanıt alanını aç</span></label>
              {universe.recipientRepliesEnabled ? <label className="studio-field studio-field-wide"><span>Yanıt alanı sorusu</span><input maxLength={240} value={universe.recipientReplyPrompt ?? ''} onChange={(event) => updateUniverse('recipientReplyPrompt', event.target.value)} placeholder="Bu küçük evren sende nasıl bir his bıraktı?" /></label> : null}
            </div>
            <p className="pu-delivery-note">Bulmaca cevapları sunucuda hashlenir. Zamanı gelmeden hediye içeriği ve medyası herkese açılmaz. Yanıtlar yalnızca bu evrenin sahibinin hesabında görünür.</p>
          </section>

          <section className="studio-section pu-media-settings-section" id="media-settings">
            <div className="studio-section-heading"><span>06</span><div><h3>Müzik ve sesli mektup</h3><p>Hikâyenin atmosferini birkaç parçayla tamamla.</p></div></div>
            <label className="studio-field studio-field-wide"><span>Müzik listesi (her satıra bir HTTPS bağlantısı, en fazla 5)</span><textarea rows={4} value={(universe.musicPlaylist ?? []).join('\n')} onChange={(event) => updateUniverse('musicPlaylist', event.target.value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean).slice(0, 5))} placeholder="https://.../song-one.mp3\nhttps://.../song-two.mp3" /><small>Yalnızca paylaşma ve yayınlama hakkına sahip olduğun dosyaları kullan. İlk parça mevcut ana müziğin yerine geçmez; alıcı ayrıca bu listeden seçim yapabilir.</small></label>
            <div className="studio-field studio-field-wide pu-voice-upload-card"><span>Sesli mektup dosyası (özel depolama · 15 MB)</span><input type="file" accept="audio/mpeg,audio/mp4,audio/ogg,audio/webm,audio/wav" onChange={(event) => void uploadVoiceMessage(event)} disabled={cloudBusy || !isUuid(universe.id)} /><small>{!isUuid(universe.id) ? 'Önce buluta kaydetmelisin. Sonrasında yüklediğin ses yalnızca hediyenin erişim kurallarıyla dinlenir.' : universe.voiceMessageAssetId ? 'Özel ses dosyası yüklü.' : 'MP3, M4A, OGG, WebM veya WAV. Maksimum 15 MB.'}</small>{universe.voiceMessageAssetId ? <div className="pu-voice-upload-actions"><audio controls preload="none" src={`/api/media/${universe.voiceMessageAssetId}`} /><button type="button" className="studio-quiet-button" disabled={cloudBusy} onClick={() => void removeVoiceMessage()}>Sesli mektubu kaldır</button></div> : null}</div>
            <label className="studio-field studio-field-wide"><span>Alternatif: herkese açık ses bağlantısı</span><input type="url" inputMode="url" maxLength={1000} value={universe.voiceMessageUrl ?? ''} onChange={(event) => { updateUniverse('voiceMessageUrl', event.target.value); if (event.target.value.trim()) updateUniverse('voiceMessageAssetId', undefined); }} placeholder="https://.../voice-letter.mp3" /><small>Bağlantı kullanırsan ses dosyası harici sunucuda olur. Özel yükleme önerilir.</small></label>
          </section>

          <section className="studio-save-panel">
            <div><span>{universe.status === 'published' ? 'LIVE EDIT' : isUuid(universe.id) ? 'CLOUD DRAFT' : 'NEW DRAFT'}</span><strong>{universe.memories.length} anı · {formatBytes(imageBytes)} fotoğraf verisi</strong><small>Bulut kaydı fotoğrafları özel depoya yükler ve anılarla güvenli biçimde eşleştirir.</small><small className="studio-local-recovery-status" aria-live="polite">{isUuid(universe.id) ? (cloudAutosaveStatus === 'waiting' ? 'Değişiklikler durduğunda buluta otomatik kaydedilecek…' : cloudAutosaveStatus === 'saved' ? 'Bulut otomatik kaydı etkin · son durum kaydedildi.' : 'Bulut otomatik kaydı hazır.') : localRecoveryStatus === 'saving' ? 'Bu cihazda kurtarma taslağı kaydediliyor…' : localRecoveryStatus === 'saved' ? 'Bu cihazda otomatik kurtarma açık.' : localRecoveryStatus === 'unavailable' ? 'Tarayıcı depolaması kullanılamıyor; JSON yedeği indirmeni öneririz.' : 'Bu cihazda otomatik kurtarma hazır.'}</small></div>
            <div className="studio-save-actions"><button type="button" className="studio-quiet-button" onClick={resetDraft}>Sıfırla</button><button type="button" className="studio-quiet-button" onClick={exportDraft}>JSON indir</button><button type="button" className="studio-preview-button" onClick={() => setPreviewOpen(true)}>Önizle ↗</button><button type="button" className="studio-cloud-save-button" onClick={saveDraftToCloud} disabled={cloudBusy || !ready}>{cloudBusy ? 'Bulut işlemi…' : universe.status === 'published' ? 'Yayını güncelle ↗' : 'Buluta kaydet ↗'}</button></div>
          </section>
          {notice ? <p className={`studio-notice ${noticeError ? 'is-error' : ''}`} role="status">{notice}{loginRequired ? <> <Link href={rabiaMode ? '/auth?next=%2Frabia-editor' : '/auth?next=%2Fstudio'}>Giriş yap / hesap oluştur ↗</Link></> : null}</p> : null}
          {!ready ? <p className="studio-notice">Önceki taslak yükleniyor…</p> : null}
          {isUuid(universe.id) ? <RevisionHistoryPanel universeId={universe.id} /> : null}
        </section>
      </div>
      {photoEditor ? <PhotoCropEditor source={photoEditor.source} onCancel={() => setPhotoEditor(null)} onApply={(dataUrl) => { updateMemory(photoEditor.memoryId, { photo: dataUrl, photoAssetId: undefined, photoAlt: photoEditor.filename }); setPhotoEditor(null); setNotice('Kırpılmış fotoğraf hazır. Buluta kaydettiğinde özel depoya yüklenecek.'); setNoticeError(false); }} /> : null}
    </main>
  );
}
