import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { AppPreferencesProvider } from '@/contexts/AppPreferencesContext';
import { ProgressionProvider } from '@/contexts/ProgressionContext';
import { VisualProgressionLayer } from '@/components/gamification/VisualProgressionLayer';
import { Analytics } from "@vercel/analytics/next"
import { SpeedInsights } from '@vercel/speed-insights/next';
import { ConsentAnalytics } from '@/components/ConsentAnalytics';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://repo-post.vercel.app';

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${siteUrl}/#website`, url: siteUrl, name: 'RepoPost', inLanguage: 'pt-BR' },
    {
      '@type': 'WebApplication',
      '@id': `${siteUrl}/#app`,
      name: 'RepoPost',
      url: siteUrl,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Web',
      inLanguage: ['pt-BR', 'en'],
      isPartOf: { '@id': `${siteUrl}/#website` },
    },
  ],
};

const raleway = localFont({
  src: '../assets/fonts/Raleway-VariableFont_wght.ttf',
  variable: '--font-raleway',
  display: 'swap',
});

const bungee = localFont({
  src: '../assets/fonts/Bungee-Regular.ttf',
  weight: '400',
  variable: '--font-bungee',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: 'RepoPost',
    locale: 'pt_BR',
    url: '/',
    images: [{ url: '/brand/repopost-banner.jpg' }],
  },
  twitter: { card: 'summary_large_image', images: ['/brand/repopost-banner.jpg'] },
  verification: { google: process.env.NEXT_PUBLIC_GSC_VERIFICATION },
  title: 'RepoPost — Gerador de Publicações com SEO para LinkedIn',
  description:
    'Transforme repositórios públicos do GitHub e GitLab em publicações otimizadas para SEO no LinkedIn, sem chaves de API.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${raleway.variable} ${bungee.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AppPreferencesProvider>
          <ProgressionProvider>
            <VisualProgressionLayer />
            {children}
          </ProgressionProvider>
        </AppPreferencesProvider>
        <Analytics />
        <SpeedInsights />
        <ConsentAnalytics />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
      </body>
    </html>
  );
}
