import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { UniverseExperience } from '@/components/universe/universe-experience';
import { PasswordGate } from '@/components/universe/password-gate';
import { getUniverseBySlug, isPasswordProtectedUniverse } from '@/lib/universe/repository';
import { accessCookieName } from '@/lib/universe/access';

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
  const universe = await getUniverseBySlug(slug, accessToken);

  if (!universe) {
    if (await isPasswordProtectedUniverse(slug)) {
      return <PasswordGate slug={slug} />;
    }
    notFound();
  }

  if (universe.status !== 'published') notFound();
  if (universe.hostingExpiresAt && new Date(universe.hostingExpiresAt).getTime() <= Date.now()) notFound();

  return <UniverseExperience universe={universe} />;
}
