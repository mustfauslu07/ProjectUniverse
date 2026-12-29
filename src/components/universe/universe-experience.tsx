'use client';

import { useEffect, useState } from 'react';
import type { UniverseConfig } from '@/types/universe';
import { CosmicTimelineExperience } from '@/components/universe/cosmic-timeline';
import { CinematicStoryExperience } from '@/components/universe/cinematic-story';
import { MemoryJournalExperience } from '@/components/universe/memory-journal';
import { RabiaCosmicBookExperience } from '@/components/universe/rabia-cosmic-book';
import { RecipientReplyForm } from '@/components/universe/recipient-reply-form';
import { UniverseMediaExtras } from '@/components/universe/universe-media-extras';

interface UniverseExperienceProps {
  universe: UniverseConfig;
}

/**
 * Shared entry shell. No page scrolling, media extras, or recipient reply area
 * is available until the experience's own explicit entry action is activated.
 */
export function UniverseExperience({ universe }: UniverseExperienceProps) {
  const [started, setStarted] = useState(false);
  const [letterOpened, setLetterOpened] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    const previousRootOverflow = root.style.overflow;
    const previousBodyOverflow = body.style.overflow;

    root.style.overflow = 'hidden';
    body.style.overflow = 'hidden';

    const unlockDocument = () => {
      root.style.overflow = previousRootOverflow;
      body.style.overflow = previousBodyOverflow;
    };
    const handleStart = () => {
      setStarted(true);
      unlockDocument();
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    const handleLetterOpened = () => setLetterOpened(true);

    window.addEventListener('universe:start', handleStart);
    window.addEventListener('universe:letter-opened', handleLetterOpened);

    return () => {
      window.removeEventListener('universe:start', handleStart);
      window.removeEventListener('universe:letter-opened', handleLetterOpened);
      unlockDocument();
    };
  }, []);

  let experience;
  switch (universe.experience) {
    case 'cinematic-story': experience = <CinematicStoryExperience universe={universe} />; break;
    case 'memory-journal': experience = <MemoryJournalExperience universe={universe} />; break;
    case 'birthday-page': experience = <RabiaCosmicBookExperience universe={universe} />; break;
    case 'cosmic-timeline':
    default: experience = <CosmicTimelineExperience universe={universe} />; break;
  }

  const extrasUnlocked = started && (universe.experience !== 'birthday-page' || letterOpened);

  return (
    <div
      className="universe-experience-shell"
      data-entry-state={started ? 'started' : 'waiting'}
      style={started ? undefined : { height: '100svh', overflow: 'hidden' }}
    >
      {experience}
      {extrasUnlocked ? <UniverseMediaExtras universe={universe} /> : null}
      {extrasUnlocked && universe.recipientRepliesEnabled && universe.experience !== 'memory-journal' ? (
        <RecipientReplyForm
          slug={universe.slug}
          prompt={universe.recipientReplyPrompt ?? ''}
          locale={universe.locale}
        />
      ) : null}
    </div>
  );
}
