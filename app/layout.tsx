import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { I18nProvider } from "@/lib/i18n/context";
import "./globals.css";

// Fonts are bundled locally so production builds do not depend on network access to
// Google Fonts. Both families are licensed under SIL OFL 1.1; see app/fonts/LICENSE-*.txt.
const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const fraunces = localFont({
  src: "./fonts/fraunces-latin.woff2",
  variable: "--font-display",
  weight: "400 700",
  display: "swap",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Deutsch Start — Learn German A1–B1, free",
  description:
    "A free, open home base for learning German from A1 to B1: a 142-lesson roadmap across three levels, vocabulary practice with spaced repetition, and the best free resources for grammar, vocabulary, listening, speaking and writing.",
  applicationName: "Deutsch Start",
  authors: [{ name: "Abdelaziz Jail", url: "mailto:jailabdelaziz@icloud.com" }],
  creator: "Abdelaziz Jail",
  keywords: [
    "learn German", "German A1", "German A2", "German B1", "German vocabulary",
    "German flashcards", "spaced repetition", "free German course", "Deutsch lernen",
  ],
  openGraph: {
    title: "Deutsch Start — Learn German A1–B1, free",
    description:
      "A free, open home base for learning German A1–B1: a 142-lesson roadmap, vocabulary practice with spaced repetition, and curated free resources.",
    siteName: "Deutsch Start",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Deutsch Start — Learn German A1–B1, free",
    description: "A free, open home base for learning German A1–B1: a 142-lesson roadmap, spaced-repetition practice, and curated free resources.",
  },
  // Send no Referer on subresource requests so the online TTS audio source
  // (which 404s when a Referer is present) returns audio in the browser.
  referrer: "no-referrer",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${fraunces.variable}`}>
      <body>
        <I18nProvider>
          {children}
        </I18nProvider>
        <Analytics />
      </body>
    </html>
  );
}
