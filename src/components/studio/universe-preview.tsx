'use client';

import type { UniverseConfig } from '@/types/universe';
import { CosmicTimelineExperience } from '@/components/universe/cosmic-timeline';
import { CinematicStoryExperience } from '@/components/universe/cinematic-story';
import { MemoryJournalExperience } from '@/components/universe/memory-journal';
import { BirthdayPageExperience } from '@/components/universe/birthday-page';

interface UniversePreviewProps {
  universe: UniverseConfig;
  onClose: () => void;
}

export function UniversePreview({ universe, onClose }: UniversePreviewProps) {
  return (
    <div className="studio-preview-overlay">
      <div className="studio-preview-toolbar">
        <span>ÖNİZLEME · {universe.title}</span>
        <button type="button" onClick={onClose}>Düzenlemeye dön <span>×</span></button>
      </div>
      <div className="studio-preview-stage">
        {universe.experience === 'birthday-page' ? (
          <BirthdayPageExperience universe={universe} />
        ) : universe.experience === 'cinematic-story' ? (
          <CinematicStoryExperience universe={universe} />
        ) : universe.experience === 'memory-journal' ? (
          <MemoryJournalExperience universe={universe} />
        ) : (
          <CosmicTimelineExperience universe={universe} />
        )}
      </div>
    </div>
  );
}
