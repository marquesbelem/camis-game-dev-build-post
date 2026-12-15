import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { AppPreferencesProvider } from '@/contexts/AppPreferencesContext';
import { ProgressionProvider } from '@/contexts/ProgressionContext';
import { VisualProgressionLayer } from '@/components/gamification/VisualProgressionLayer';
import { Analytics } from "@vercel/analytics/next"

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
      </body>
    </html>
  );
}
