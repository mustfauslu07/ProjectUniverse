export type Locale = 'tr' | 'en';
export type AccessMode = 'unlisted' | 'password';
export type UniverseStatus = 'draft' | 'published' | 'archived';
export type ThemeId = 'white-gold' | 'violet' | 'rose';
export type ExperienceId = 'cosmic-timeline' | 'cinematic-story' | 'memory-journal' | 'birthday-page';

export interface UniverseMemory {
  id: string;
  date: string;
  title: string;
  body: string;
  photo?: string;
  photoAssetId?: string;
  photoAlt?: string;
  appearAt: number;
  sortOrder: number;
}

export interface UniverseTheme {
  id: ThemeId;
  background: string;
  star: string;
  accent: string;
  secondary: string;
}

export interface UniverseConfig {
  id: string;
  experience: ExperienceId;
  slug: string;
  locale: Locale;
  title: string;
  introEyebrow: string;
  introLineOne: string;
  introLineTwo: string;
  enterLabel: string;
  personOneLabel: string;
  personTwoLabel: string;
  meetingDate: string;
  meetingCaption: string;
  birthdayMessage?: string;
  birthdayLetter?: string;
  memoriesLabel: string;
  scrollHint: string;
  soundOnLabel: string;
  soundOffLabel: string;
  theme: UniverseTheme;
  cometDuration: number;
  musicUrl?: string;
  musicEnabled: boolean;
  accessMode: AccessMode;
  status: UniverseStatus;
  hostingExpiresAt?: string | null;
  memories: UniverseMemory[];
}

export interface UniverseCreateInput {
  locale: Locale;
  experience: ExperienceId;
  slug: string;
  title: string;
  accessMode: AccessMode;
  themeId: ThemeId;
  cometDuration: number;
  musicEnabled: boolean;
  hostingDays: number;
  memories: Omit<UniverseMemory, 'id'>[];
}

export const DEFAULT_HOSTING_DAYS = 365;
export const SUPPORTED_LOCALES: Locale[] = ['tr', 'en'];
