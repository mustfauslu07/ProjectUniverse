import type { Json } from '@/types/json';

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      customer_profiles: Table<
        { user_id: string; full_name: string; phone: string; created_at: string; updated_at: string },
        { user_id: string; full_name?: string; phone?: string },
        { full_name?: string; phone?: string }
      >;      universes: Table<
        {
          id: string; owner_id: string; slug: string; public_slug: string | null; experience: 'cosmic-timeline' | 'cinematic-story' | 'memory-journal' | 'birthday-page'; locale: 'tr' | 'en'; title: string;
          intro_eyebrow: string; intro_line_one: string; intro_line_two: string; enter_label: string;
          person_one_label: string; person_two_label: string; meeting_date: string; meeting_caption: string; birthday_message: string; birthday_letter: string;
          memories_label: string; scroll_hint: string; theme: Json; comet_duration: number;
          music_enabled: boolean; music_url: string | null; music_asset_id: string | null;
          access_mode: 'unlisted' | 'password'; status: 'draft' | 'published' | 'archived';
          hosting_plan_code: string; draft_hosting_days: number; hosting_expires_at: string | null; published_at: string | null;
          created_at: string; updated_at: string;
        },
        {
          id?: string; owner_id: string; slug: string; public_slug?: string | null; experience?: 'cosmic-timeline' | 'cinematic-story' | 'memory-journal' | 'birthday-page'; locale?: 'tr' | 'en'; title: string;
          intro_eyebrow?: string; intro_line_one?: string; intro_line_two?: string; enter_label?: string;
          person_one_label?: string; person_two_label?: string; meeting_date?: string; meeting_caption?: string; birthday_message?: string; birthday_letter?: string;
          memories_label?: string; scroll_hint?: string; theme?: Json; comet_duration?: number;
          music_enabled?: boolean; music_url?: string | null; access_mode?: 'unlisted' | 'password'; draft_hosting_days?: number;
        }
      >;
      memories: Table<
        {
          id: string; universe_id: string; event_date: string; title: string; body: string;
          photo_asset_id: string | null; photo_path: string | null; photo_alt: string | null;
          appear_at: number; sort_order: number; created_at: string; updated_at: string;
        },
        {
          id?: string; universe_id: string; event_date: string; title: string; body?: string;
          photo_asset_id?: string | null; photo_path?: string | null; photo_alt?: string | null;
          appear_at?: number; sort_order?: number; created_at?: string; updated_at?: string;
        }
      >;
      media_assets: Table<
        {
          id: string; owner_id: string; universe_id: string | null; bucket_id: string;
          storage_path: string; media_kind: 'photo' | 'audio' | 'video'; mime_type: string;
          byte_size: number; original_filename: string | null; created_at: string;
        },
        {
          id?: string; owner_id: string; universe_id?: string | null; bucket_id?: string;
          storage_path: string; media_kind: 'photo' | 'audio' | 'video'; mime_type: string;
          byte_size: number; original_filename?: string | null; created_at?: string;
        }
      >;
      universe_access_secrets: Table<
        { universe_id: string; password_hash: string; updated_at: string },
        never,
        never
      >;
      orders: Table<
        {
          id: string; owner_id: string; universe_id: string | null; package_code: string;
          order_status: 'pending' | 'paid' | 'in_progress' | 'delivered' | 'cancelled' | 'refunded';
          currency: string; amount_minor: number; hosting_days: number; payment_provider: string | null;
          provider_reference: string | null; created_at: string; paid_at: string | null;
        },
        never,
        never
      >;
    };
    Views: Record<string, never>;
    Functions: {
      get_unlisted_universe_by_slug: { Args: { p_slug: string }; Returns: Json };
      get_universe_by_slug: { Args: { p_slug: string; p_session_token_hash: string | null }; Returns: Json };
      is_password_protected_universe: { Args: { p_public_slug: string }; Returns: boolean };
      get_password_universe_media_path: { Args: { p_asset_id: string; p_public_slug: string; p_session_token_hash: string }; Returns: string };
      verify_universe_password: { Args: { p_public_slug: string; p_password: string; p_session_token_hash: string; p_ip_hash: string }; Returns: boolean };
      get_universe_password_status: { Args: { p_universe_id: string }; Returns: boolean };
      set_universe_password: { Args: { p_universe_id: string; p_password: string }; Returns: undefined };
      clear_universe_password: { Args: { p_universe_id: string }; Returns: undefined };
      get_public_universe_media_paths: { Args: { p_asset_ids: string[] }; Returns: Json };
      publish_universe: { Args: { p_universe_id: string }; Returns: string };
      unpublish_universe: { Args: { p_universe_id: string }; Returns: undefined };
      save_birthday_content: { Args: { p_universe_id: string; p_message: string; p_letter: string }; Returns: undefined };
      save_universe_draft: { Args: { p_universe_id: string | null; p_universe_data: Json; p_memories: Json }; Returns: string };
      register_universe_photo: { Args: { p_universe_id: string; p_storage_path: string; p_original_filename?: string | null }; Returns: string };
      attach_universe_photos: { Args: { p_universe_id: string; p_attachments: Json }; Returns: undefined };
      cleanup_universe_photo_assets: { Args: { p_universe_id: string; p_keep_asset_ids?: string[] }; Returns: string[] };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
