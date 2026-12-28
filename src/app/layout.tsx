import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';

const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
const metadataBase = (() => {
  try {
    return new URL(configuredSiteUrl || 'http://localhost:3000');
  } catch {
    return new URL('http://localhost:3000');
  }
})();

export const metadata: Metadata = {
  metadataBase,
  title: {
    default: 'Project Universe — Kişiye Özel Dijital Hediyeler',
    template: '%s | Project Universe',
  },
  description: 'Anılarınızı, fotoğraflarınızı ve size özel mesajları keşfedilen bir dijital hediye deneyimine dönüştürün.',
  applicationName: 'Project Universe',
  category: 'digital gifts',
  creator: 'Project Universe',
  publisher: 'Project Universe',
  openGraph: {
    type: 'website',
    locale: 'tr_TR',
    siteName: 'Project Universe',
    title: 'Project Universe — Kişiye Özel Dijital Hediyeler',
    description: 'Anılarınız için tasarlanmış, size özel dijital evrenler.',
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="tr" data-scroll-behavior="smooth">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
