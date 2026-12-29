import { UniverseStudio } from '@/components/studio/universe-studio';
import { requireAdminContext } from '@/lib/admin/guard';

export const metadata = {
  title: 'Rabia’nın Özel Sayfası · Düzenleme',
  description: 'Rabia’nın dijital anı defterini düzenle.',
  robots: { index: false, follow: false },
};

export default async function RabiaEditorPage() {
  await requireAdminContext('/rabia-editor');
  return <UniverseStudio rabiaMode />;
}
