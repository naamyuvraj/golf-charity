// =============================================================================
// Root Layout — Golf Charity Platform
// =============================================================================
// Google Fonts (Inter + Outfit), global nav, footer, and base HTML.
// =============================================================================

import type { Metadata } from 'next';
import './globals.css';
import NavBar from './components/NavBar';
import Footer from './components/Footer';

export const metadata: Metadata = {
  title: 'GolfCharity — Play Golf. Win Prizes. Support Charities.',
  description:
    'Submit your Stableford scores, enter monthly draws, and donate to your favourite charity. A subscription-driven platform combining golf, prizes, and purpose.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        {/* Google Fonts — Inter (body) + Outfit (headings) */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
        <link href="https://api.fontshare.com/v2/css?f[]=clash-display@400,500,600,700&display=swap" rel="stylesheet" />
      </head>
      <body className="antialiased font-body bg-[var(--color-obsidian)] text-[var(--color-text)] selection:bg-[var(--color-gold)] selection:text-black">
        <NavBar />
        {/* pt-20 offsets the fixed navbar */}
        <div className="pt-20 min-h-screen flex flex-col">
          <div className="flex-1">{children}</div>
          <Footer />
        </div>
      </body>
    </html>
  );
}
