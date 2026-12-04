import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import { SiteAnalytics } from "@/components/analytics";
import { MotionPreference } from "@/components/motion-toggle";
import { SiteHeader } from "@/components/site-header";
import { version } from "../../package.json";
import "./globals.css";

// Fonts are self-hosted from Fontsource (SIL Open Font License) so builds
// never depend on reaching Google Fonts.
const fraunces = localFont({
  src: "../../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2",
  variable: "--font-fraunces",
  weight: "100 900",
  display: "swap",
});

const inter = localFont({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--font-jetbrains-mono",
  weight: "100 800",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Graveyard Broker",
  description: "Scan an abandoned GitHub repo and find out whether to revive, sell or archive it.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded focus:bg-amber focus:px-3 focus:py-2 focus:text-slate">
          Skip to content
        </a>
        <MotionPreference />
        <SiteHeader />
        <div id="main" className="flex flex-1 flex-col">
          {children}
        </div>
        <footer className="border-t border-bone-muted/15">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap gap-x-6 gap-y-2 px-6 py-6 text-xs text-bone-muted">
            <span>Reports and value ranges are informational, not legal or financial advice.</span>
            <Link href="/legal/terms-of-use" className="hover:text-amber">
              Terms
            </Link>
            <Link href="/legal/privacy-policy" className="hover:text-amber">
              Privacy
            </Link>
            <Link href="/report-content" className="hover:text-amber">
              Report a listing
            </Link>
            <Link href="/sample" className="hover:text-amber">
              Sample report
            </Link>
            <a href="https://github.com/kwesinavilot/graveyard-broker/blob/main/CHANGELOG.md" className="ml-auto hover:text-amber">
              v{version} · Changelog
            </a>
          </div>
        </footer>
        <SiteAnalytics />
      </body>
    </html>
  );
}
