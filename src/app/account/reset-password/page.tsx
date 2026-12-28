import { Suspense } from 'react';
import { PasswordResetForm } from '@/components/auth/password-reset-form';

export const metadata = { title: 'Şifre yenileme', robots: { index: false, follow: false } };

export default function PasswordResetPage() {
  return <Suspense fallback={<main className="auth-wrap"><section className="auth-card">Güvenli oturum hazırlanıyor…</section></main>}><PasswordResetForm /></Suspense>;
}
