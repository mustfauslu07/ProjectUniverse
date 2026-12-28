'use client';

import { useState } from 'react';
import type { UniverseConfig } from '@/types/universe';
import { CosmicTimelineExperience } from '@/components/universe/cosmic-timeline';
import { CinematicStoryExperience } from '@/components/universe/cinematic-story';
import { MemoryJournalExperience } from '@/components/universe/memory-journal';
import { RabiaCosmicBookExperience } from '@/components/universe/rabia-cosmic-book';
import { UniverseMediaExtras } from '@/components/universe/universe-media-extras';

interface UniversePreviewProps { universe: UniverseConfig; onClose: () => void; }

export function UniversePreview({ universe, onClose }: UniversePreviewProps) {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const experience = universe.experience === 'birthday-page'
    ? <RabiaCosmicBookExperience universe={universe} />
    : universe.experience === 'cinematic-story'
      ? <CinematicStoryExperience universe={universe} />
      : universe.experience === 'memory-journal'
        ? <MemoryJournalExperience universe={universe} />
        : <CosmicTimelineExperience universe={universe} />;

  return (
    <div className={`studio-preview-overlay${device === 'mobile' ? ' is-mobile-preview' : ''}`}>
      <div className="studio-preview-toolbar">
        <span>ÖNİZLEME · {universe.title}</span>
        <div className="pu-preview-device-actions" role="group" aria-label="Önizleme cihazı">
          <button type="button" aria-pressed={device === 'desktop'} className={device === 'desktop' ? 'is-active' : ''} onClick={() => setDevice('desktop')}>Masaüstü</button>
          <button type="button" aria-pressed={device === 'mobile'} className={device === 'mobile' ? 'is-active' : ''} onClick={() => setDevice('mobile')}>Telefon</button>
        </div>
        <button type="button" onClick={onClose}>Düzenlemeye dön <span>×</span></button>
      </div>
      <div className={`studio-preview-stage${device === 'mobile' ? ' is-mobile-device' : ''}`}>
        <div className="studio-preview-viewport">
          {experience}
          <UniverseMediaExtras universe={universe} />
        </div>
      </div>
    </div>
  );
}
