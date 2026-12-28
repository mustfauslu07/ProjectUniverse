import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { isLocal } from '@/components/rabia/local';

const dir = path.join(process.cwd(), 'data', 'rabia');
const types: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export async function GET(req: Request) {
  const name = new URL(req.url).searchParams.get('f') ?? '';
  if (!/^[\w-]+\.(jpg|png|webp)$/.test(name)) return new Response(null, { status: 404 });
  try {
    const ext = name.split('.')[1];
    return new Response(new Uint8Array(await readFile(path.join(dir, name))), {
      headers: { 'content-type': ext === 'jpg' ? 'image/jpeg' : `image/${ext}` },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

export async function PUT(req: Request) {
  if (!isLocal(req.headers)) return new Response(null, { status: 403 });
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'content.json'), JSON.stringify(await req.json(), null, 2), 'utf8');
  return Response.json({ ok: true });
}

export async function POST(req: Request) {
  if (!isLocal(req.headers)) return new Response(null, { status: 403 });
  const ext = types[req.headers.get('content-type') ?? ''];
  const bytes = Buffer.from(await req.arrayBuffer());
  if (!ext || bytes.length > 10_000_000) return new Response(null, { status: 400 });
  const name = `${randomUUID()}.${ext}`;
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), bytes);
  return Response.json({ url: `/api/rabia?f=${name}` });
}
