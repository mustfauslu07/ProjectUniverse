import { UniverseStudio } from '@/components/studio/universe-studio';

export const metadata = {
  title: 'Rabia’nın Özel Sayfası · Düzenleme',
  description: 'Rabia’nın dijital anı defterini düzenle.',
  robots: { index: false, follow: false },
};

export default function RabiaEditorPage() {
  return <UniverseStudio rabiaMode />;
}
