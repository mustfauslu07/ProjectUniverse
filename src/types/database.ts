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
          person_one_label: string; person_two_label: string; meeting_date: string; meeting_caption: string; birthday_message: string; birthday_letter: string; birthday_fireworks_count: number;
          cosmic_merge_message: string; sky_event_at: string | null; sky_location: string;
          sky_latitude: number | null; sky_longitude: number | null; capsule_title: string;
          capsule_message: string; capsule_unlock_at: string | null;
          memories_label: string; scroll_hint: string; theme: Json; comet_duration: number;
          music_enabled: boolean; music_url: string | null; music_asset_id: string | null;
          access_mode: 'unlisted' | 'password'; status: 'draft' | 'published' | 'archived';
          hosting_plan_code: string; draft_hosting_days: number; hosting_expires_at: string | null; published_at: string | null;
          release_at: string | null; opening_mode: 'direct' | 'sealed' | 'riddle'; opening_title: string; opening_message: string; welcome_message: string;
          opening_question: string; opening_hint: string; recipient_replies_enabled: boolean; recipient_reply_prompt: string;
          link_expires_at: string | null; public_link_rotated_at: string | null;
          music_playlist: Json; voice_message_url: string; voice_message_asset_id: string | null;
          created_at: string; updated_at: string;
        },
        {
          id?: string; owner_id: string; slug: string; public_slug?: string | null; experience?: 'cosmic-timeline' | 'cinematic-story' | 'memory-journal' | 'birthday-page'; locale?: 'tr' | 'en'; title: string;
          intro_eyebrow?: string; intro_line_one?: string; intro_line_two?: string; enter_label?: string;
          person_one_label?: string; person_two_label?: string; meeting_date?: string; meeting_caption?: string; birthday_message?: string; birthday_letter?: string; birthday_fireworks_count?: number;
          cosmic_merge_message?: string; sky_event_at?: string | null; sky_location?: string;
          sky_latitude?: number | null; sky_longitude?: number | null; capsule_title?: string;
          capsule_message?: string; capsule_unlock_at?: string | null;
          memories_label?: string; scroll_hint?: string; theme?: Json; comet_duration?: number;
          music_enabled?: boolean; music_url?: string | null; music_asset_id?: string | null; access_mode?: 'unlisted' | 'password'; draft_hosting_days?: number;
          release_at?: string | null; opening_mode?: 'direct' | 'sealed' | 'riddle'; opening_title?: string; opening_message?: string; welcome_message?: string;
          opening_question?: string; opening_hint?: string; recipient_replies_enabled?: boolean; recipient_reply_prompt?: string;
          link_expires_at?: string | null; music_playlist?: Json; voice_message_url?: string; voice_message_asset_id?: string | null;
        }
      >;
      memories: Table<
        {
          id: string; universe_id: string; event_date: string; title: string; body: string;
          photo_asset_id: string | null; photo_path: string | null; photo_alt: string | null;
          location_label: string | null; latitude: number | null; longitude: number | null;
          appear_at: number; sort_order: number; created_at: string; updated_at: string;
        },
        {
          id?: string; universe_id: string; event_date: string; title: string; body?: string;
          photo_asset_id?: string | null; photo_path?: string | null; photo_alt?: string | null;
          location_label?: string | null; latitude?: number | null; longitude?: number | null;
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
      universe_replies: Table<
        { id: string; universe_id: string; owner_id: string; sender_name: string; message: string; media_asset_id: string | null; media_kind: 'photo' | 'audio' | null; created_at: string },
        { id?: string; universe_id: string; owner_id: string; sender_name?: string; message?: string; media_asset_id?: string | null; media_kind?: 'photo' | 'audio' | null; created_at?: string },
        never
      >;
      universe_visits: Table<
        { id: string; universe_id: string; owner_id: string; visitor_session_hash: string; visited_at: string },
        never,
        never
      >;
      universe_revisions: Table<
        { id: string; universe_id: string; owner_id: string; snapshot: Json; created_at: string },
        never, never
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
      get_universe_by_slug: { Args: { p_slug: string; p_session_token_hash: string | null; p_opening_token_hash: string | null }; Returns: Json };
      get_universe_teaser_by_slug: { Args: { p_public_slug: string; p_session_token_hash: string | null }; Returns: Json };
      save_universe_media_settings: { Args: { p_universe_id: string; p_music_playlist: Json; p_voice_message_url: string }; Returns: undefined };
      authorize_universe_reply: { Args: { p_public_slug: string; p_access_token_hash: string | null; p_opening_token_hash: string | null; p_ip_hash: string }; Returns: Json };
      set_universe_voice_asset: { Args: { p_universe_id: string; p_asset_id: string | null }; Returns: undefined };
      record_universe_visit: { Args: { p_public_slug: string; p_access_token_hash: string | null; p_opening_token_hash: string | null; p_visitor_session_hash: string }; Returns: boolean };
      get_universe_voice_media_path: { Args: { p_public_slug: string; p_access_token_hash: string | null; p_opening_token_hash: string | null }; Returns: string };
      has_universe_password_access: { Args: { p_public_slug: string; p_session_token_hash: string }; Returns: boolean };
      has_universe_opening_access: { Args: { p_public_slug: string; p_session_token_hash: string }; Returns: boolean };
      verify_universe_opening: { Args: { p_public_slug: string; p_answer: string | null; p_session_token_hash: string; p_ip_hash: string; p_access_token_hash: string | null }; Returns: boolean };
      save_gift_delivery_settings: { Args: { p_universe_id: string; p_release_at: string | null; p_opening_mode: string; p_opening_title: string; p_opening_message: string; p_welcome_message: string; p_opening_question: string; p_opening_hint: string; p_answer: string | null; p_recipient_replies_enabled: boolean; p_recipient_reply_prompt: string; p_link_expires_at: string | null }; Returns: undefined };
      schedule_universe: { Args: { p_universe_id: string; p_release_at: string }; Returns: string };
      archive_universe: { Args: { p_universe_id: string }; Returns: undefined };
      restore_archived_universe: { Args: { p_universe_id: string }; Returns: undefined };
      rotate_universe_public_link: { Args: { p_universe_id: string }; Returns: string };
      set_universe_link_expiry: { Args: { p_universe_id: string; p_expires_at: string | null }; Returns: undefined };
      restore_universe_revision: { Args: { p_revision_id: string }; Returns: undefined };
      is_password_protected_universe: { Args: { p_public_slug: string }; Returns: boolean };
      get_password_universe_media_path: { Args: { p_asset_id: string; p_public_slug: string; p_session_token_hash: string; p_opening_token_hash: string | null }; Returns: string };
      verify_universe_password: { Args: { p_public_slug: string; p_password: string; p_session_token_hash: string; p_ip_hash: string }; Returns: boolean };
      get_universe_password_status: { Args: { p_universe_id: string }; Returns: boolean };
      set_universe_password: { Args: { p_universe_id: string; p_password: string }; Returns: undefined };
      clear_universe_password: { Args: { p_universe_id: string }; Returns: undefined };
      get_public_universe_media_paths: { Args: { p_asset_ids: string[]; p_opening_token_hash: string | null }; Returns: Json };
      publish_universe: { Args: { p_universe_id: string }; Returns: string };
      unpublish_universe: { Args: { p_universe_id: string }; Returns: undefined };
      save_birthday_content: { Args: { p_universe_id: string; p_message: string; p_letter: string; p_fireworks_count: number }; Returns: undefined };
      save_cosmic_features: { Args: { p_universe_id: string; p_cosmic_merge_message: string; p_sky_event_at: string | null; p_sky_location: string; p_sky_latitude: number | null; p_sky_longitude: number | null; p_capsule_title: string; p_capsule_message: string; p_capsule_unlock_at: string | null }; Returns: undefined };
      save_universe_draft: { Args: { p_universe_id: string | null; p_universe_data: Json; p_memories: Json }; Returns: string };
      register_universe_photo: { Args: { p_universe_id: string; p_storage_path: string; p_original_filename?: string | null }; Returns: string };
      attach_universe_photos: { Args: { p_universe_id: string; p_attachments: Json }; Returns: undefined };
      cleanup_universe_photo_assets: { Args: { p_universe_id: string; p_keep_asset_ids?: string[] }; Returns: string[] };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
