import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { UniverseExperience } from '@/components/universe/universe-experience';
import { PasswordGate } from '@/components/universe/password-gate';
import { OpeningGate } from '@/components/universe/opening-gate';
import { ScheduledGiftPage } from '@/components/universe/scheduled-gift-page';
import { RabiaCountdown } from '@/components/universe/rabia-countdown';
import { RabiaEntry } from '@/components/universe/rabia-entry';
import { VisitTracker } from '@/components/universe/visit-tracker';
import { getUniverseBySlug, getUniverseTeaserBySlug, hasOpeningAccess, hasPasswordAccess, isPasswordProtectedUniverse } from '@/lib/universe/repository';
import { accessCookieName, openingCookieName } from '@/lib/universe/access';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

interface UniversePageProps {
  params: Promise<{ slug: string }>;
}

export default async function UniversePage({ params }: UniversePageProps) {
  const { slug } = await params;
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(accessCookieName(slug))?.value;
  const openingToken = cookieStore.get(openingCookieName(slug))?.value;
  const isRabiaPage = slug === 'demo-journal';
  const countdown = isRabiaPage ? <RabiaCountdown /> : null;

  // Rabia's page always starts at the password prompt, even before its first
  // database record is created. The editor creates that protected record.
  if (isRabiaPage && !(await hasPasswordAccess(slug, accessToken))) {
    return <>{countdown}<PasswordGate slug={slug} /></>;
  }

  const teaser = await getUniverseTeaserBySlug(slug, accessToken);

  if (teaser?.releaseAt && new Date(teaser.releaseAt).getTime() > Date.now()) {
    const scheduledPage = <ScheduledGiftPage title={teaser.title} releaseAt={teaser.releaseAt} locale={teaser.locale} />;
    return <>{countdown}{isRabiaPage ? <RabiaEntry>{scheduledPage}</RabiaEntry> : scheduledPage}</>;
  }

  const universe = await getUniverseBySlug(slug, accessToken, openingToken);
  if (!universe) {
    if (await isPasswordProtectedUniverse(slug) && !(await hasPasswordAccess(slug, accessToken))) {
      return <>{countdown}<PasswordGate slug={slug} /></>;
    }
    if (teaser && teaser.openingMode !== 'direct' && !(await hasOpeningAccess(slug, openingToken))) {
      return <>{countdown}<OpeningGate slug={slug} mode={teaser.openingMode} title={teaser.openingTitle} message={teaser.openingMessage} question={teaser.openingQuestion} hint={teaser.openingHint} locale={teaser.locale} /></>;
    }
    notFound();
  }

  if (universe.status !== 'published') notFound();
  if (universe.hostingExpiresAt && new Date(universe.hostingExpiresAt).getTime() <= Date.now()) notFound();

  const experience = <UniverseExperience universe={universe} />;
  return <>{countdown}<VisitTracker slug={slug} />{isRabiaPage ? <RabiaEntry>{experience}</RabiaEntry> : experience}</>;
}
