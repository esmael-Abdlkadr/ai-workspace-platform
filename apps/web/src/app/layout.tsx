import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Newsreader } from 'next/font/google';
import './globals.css';

const bricolage = Bricolage_Grotesque({ variable: '--font-bricolage', subsets: ['latin'] });
const newsreader = Newsreader({ variable: '--font-newsreader', subsets: ['latin'], axes: ['opsz'] });

export const metadata: Metadata = {
  title: { default: 'AI Workspace: every sentence, its source', template: '%s | AI Workspace' },
  description: 'Four AI agents write a page from your documents. Click a sentence to see the words it came from.',
};

export const viewport: Viewport = { themeColor: '#e7ece4' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${bricolage.variable} ${newsreader.variable}`}>{children}</body>
    </html>
  );
}
