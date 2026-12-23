import type { UniverseConfig } from '@/types/universe';
import { CosmicTimelineExperience } from '@/components/universe/cosmic-timeline';
import { CinematicStoryExperience } from '@/components/universe/cinematic-story';
import { MemoryJournalExperience } from '@/components/universe/memory-journal';
import { BirthdayPageExperience } from '@/components/universe/birthday-page';

interface UniverseExperienceProps {
  universe: UniverseConfig;
}

/** Shared entry point: customer data selects a visual experience, not a separate site build. */
export function UniverseExperience({ universe }: UniverseExperienceProps) {
  switch (universe.experience) {
    case 'cinematic-story':
      return <CinematicStoryExperience universe={universe} />;
    case 'memory-journal':
      return <MemoryJournalExperience universe={universe} />;
    case 'birthday-page':
      return <BirthdayPageExperience universe={universe} />;
    case 'cosmic-timeline':
    default:
      return <CosmicTimelineExperience universe={universe} />;
  }
}
