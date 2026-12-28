import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { headers } from 'next/headers';
import { isLocal } from '@/components/rabia/local';
import RabiaExperience from '@/components/rabia/rabia-experience';

export const dynamic = 'force-dynamic';
export const metadata = { title: "Rabia'ya · 30 Aralık", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ duzenle?: string }> }) {
  const edit = (await searchParams).duzenle !== undefined && isLocal(await headers());
  const saved = await readFile(path.join(process.cwd(), 'data', 'rabia', 'content.json'), 'utf8')
    .then(JSON.parse)
    .catch(() => null);
  return <RabiaExperience key={String(edit)} saved={saved} edit={edit} />;
}
