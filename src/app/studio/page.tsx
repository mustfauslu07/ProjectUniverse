import { UniverseStudio } from '@/components/studio/universe-studio';

export const metadata = {
  title: 'Universe Studio — Project Universe',
  description: 'Kişisel dijital evrenini tasarla ve önizle.',
  robots: { index: false, follow: false },
};

export default function StudioPage() {
  return <UniverseStudio />;
}
