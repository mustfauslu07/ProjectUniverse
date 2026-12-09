import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { UniverseExperience } from '@/components/universe/universe-experience';
import { getUniverseBySlug } from '@/lib/universe/repository';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

interface UniversePageProps {
  params: Promise<{ slug: string }>;
}

export default async function UniversePage({ params }: UniversePageProps) {
  const { slug } = await params;
  const universe = await getUniverseBySlug(slug);
  if (!universe || universe.status !== 'published') notFound();

  // Password-protected customer universes are intentionally not publicly rendered
  // until the dedicated password verification and signed-media flow is implemented.
  if (universe.accessMode === 'password') notFound();
  if (universe.hostingExpiresAt && new Date(universe.hostingExpiresAt).getTime() <= Date.now()) notFound();

  return <UniverseExperience universe={universe} />;
}
