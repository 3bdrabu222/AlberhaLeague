import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, IBM_Plex_Sans_Arabic, Lalezar } from 'next/font/google';
import './globals.css';
import league from '@/data/league.json';
import SeasonGate from '@/components/SeasonGate';
import { Stadium } from '@/components/Effects';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { LiveProvider } from '@/contexts/LiveContext';
import { LanguageProvider } from '@/contexts/LanguageContext';

const body = IBM_Plex_Sans_Arabic({ subsets: ['arabic', 'latin'], weight: ['400', '600', '700'], variable: '--font-body' });
const display = Lalezar({ subsets: ['arabic', 'latin'], weight: '400', variable: '--font-display' });
const score = Barlow_Condensed({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-score' });

export const metadata: Metadata = {
  title: league.name,
  description: 'سباق الفانتزي بين الأصحاب: الترتيب والألقاب والمواجهات جولة بجولة',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'black', title: league.name },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#06120C',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`dark ${body.variable} ${display.variable} ${score.variable}`}
      suppressHydrationWarning
    >
      <body>
        <LanguageProvider>
          <ThemeProvider>
            <LiveProvider>
            <Stadium>
            <Header />
            <main className="flex-1 w-full mx-auto px-3 sm:px-6 py-5 sm:py-8 max-w-6xl"><SeasonGate>{children}</SeasonGate></main>
            <Footer />
            </Stadium>
            </LiveProvider>
          </ThemeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
