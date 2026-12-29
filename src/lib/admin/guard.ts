import 'server-only';

import { notFound, redirect } from 'next/navigation';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function requireAdminContext(nextPath = '/admin') {
  const supabase = await createServerSupabaseClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) redirect(`/auth?next=${encodeURIComponent(nextPath)}`);

  const allowedUserIds = (process.env.ADMIN_USER_IDS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  if (!allowedUserIds.includes(user.id)) notFound();

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Admin panel requires SUPABASE_SERVICE_ROLE_KEY on the server.');
  }

  return { user, admin: createAdminSupabaseClient() };
}