import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import type { Database } from '@/types/database';

export async function GET(request: NextRequest) {
const code = request.nextUrl.searchParams.get('code');
const next = request.nextUrl.searchParams.get('next');

let redirectUrl = new URL('/dashboard', request.url);

if (next) {
  try {
    const candidate = new URL(next, request.nextUrl.origin);

    if (candidate.origin === request.nextUrl.origin) {
      redirectUrl = candidate;
    }
  } catch {
    // Geçersiz adreslerde dashboard'a yönlendir.
  }
}

const response = NextResponse.redirect(redirectUrl);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!code || !url || !key) return NextResponse.redirect(new URL('/auth?error=oauth_callback', request.url));

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL('/auth?error=oauth_exchange', request.url));
  return response;
}
