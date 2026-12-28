import { Suspense } from 'react';
import { AuthForm } from '@/components/auth/auth-form';

export const metadata = { title: 'Hesap erişimi', robots: { index: false, follow: false } };

export default function AuthPage() {
  return <Suspense fallback={<main className="auth-wrap"><div className="auth-card">Yükleniyor…</div></main>}><AuthForm /></Suspense>;
}
