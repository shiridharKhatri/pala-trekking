import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono } from "next/font/google";
import localFont from "next/font/local";
import { getSiteUrl } from "@/lib/site-url";
import "@/vendor/scrollcraft/scrollcraft.css";
import "./globals.css";

// Archivo (SIL Open Font License), trimmed to the ranges the design uses: weight
// 400-900 and width 100-125%. Accented and Vietnamese letters sit in their own
// files, which browsers fetch only when a page contains such a letter.
const archivo = localFont({
  src: "./fonts/archivo-latin.woff2", weight: "400 900", variable: "--font-archivo", display: "swap",
  declarations: [
    { prop: "font-stretch", value: "100% 125%" },
    { prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" },
  ],
});
const archivoExt = localFont({
  src: "./fonts/archivo-latin-ext.woff2", weight: "400 900", variable: "--font-archivo-ext", display: "swap", preload: false, adjustFontFallback: false,
  declarations: [
    { prop: "font-stretch", value: "100% 125%" },
    { prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" },
  ],
});
const archivoVietnamese = localFont({
  src: "./fonts/archivo-vietnamese.woff2", weight: "400 900", variable: "--font-archivo-vi", display: "swap", preload: false, adjustFontFallback: false,
  declarations: [
    { prop: "font-stretch", value: "100% 125%" },
    { prop: "unicode-range", value: "U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303, U+0309, U+0323, U+1EA0-1EF9" },
  ],
});
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-mono", display: "swap" });

const SITE = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Pala Trekking | Treks in Nepal from Kathmandu and Pokhara", template: "%s | Pala Trekking" },
  description: "Compare and book treks in Nepal from Kathmandu and Pokhara, with day-by-day itineraries, altitude, weather at each overnight stop and live departures.",
  openGraph: { type: "website", siteName: "Pala Trekking", locale: "en_GB" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#0d1114", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${archivo.variable} ${archivoExt.variable} ${archivoVietnamese.variable} ${plexMono.variable}`}>
      <head>
        {/* Without JavaScript, scroll-driven content must still be visible. */}
        <noscript>
          <style>{`[data-sc-cue],[data-sc-in],[data-sc-stagger]>*{opacity:1!important;transform:none!important}`}</style>
        </noscript>
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
