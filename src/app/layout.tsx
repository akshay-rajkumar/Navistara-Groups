import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { COMPANY_CONFIG } from "@/config/company";
import { MotionProvider } from "@/components/ui/MotionContext";
import { CursorGlow } from "@/components/ui/CursorGlow";
import { RealtimeRoot } from "@/components/realtime/RealtimeRoot";

const spaceGrotesk = localFont({
  src: "../../node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
  variable: "--font-space-grotesk",
  weight: "300 700",
  display: "swap",
});

const inter = localFont({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#050508",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(COMPANY_CONFIG.brand.siteUrl),
  title: {
    default: `${COMPANY_CONFIG.brand.name} — ${COMPANY_CONFIG.brand.primaryTagline}`,
    template: `%s | ${COMPANY_CONFIG.brand.name}`,
  },
  description:
    "Navistara Groups is a multidisciplinary Indian enterprise rooted in Tamil Nadu, connecting technology, creative media, logistics, and emerging initiatives into one unified ecosystem.",
  keywords: [
    "Navistara Groups",
    "Navistara Technologies",
    "Navistara Visuals",
    "Tamil Nadu enterprise",
    "Coimbatore",
    "Theni",
    "Multidisciplinary enterprise India",
  ],
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: COMPANY_CONFIG.brand.siteUrl,
    siteName: COMPANY_CONFIG.brand.name,
    title: `${COMPANY_CONFIG.brand.name} — ${COMPANY_CONFIG.brand.primaryTagline}`,
    description: COMPANY_CONFIG.brand.secondaryTagline,
    images: [
      {
        url: "/images/navistara-logo.jpg",
        width: 1024,
        height: 1024,
        alt: "Navistara Groups Official Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${COMPANY_CONFIG.brand.name} — ${COMPANY_CONFIG.brand.primaryTagline}`,
    description: COMPANY_CONFIG.brand.secondaryTagline,
    images: ["/images/navistara-logo.jpg"],
  },
  icons: {
    icon: "/images/icon-192.png",
    apple: "/images/icon-512.png",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} dark`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-space text-pure antialiased selection:bg-electric/30 selection:text-pure">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-electric focus:px-5 focus:py-2.5 focus:text-sm focus:font-medium focus:text-pure"
        >
          Skip to main content
        </a>
        <MotionProvider>
          <RealtimeRoot>
            <CursorGlow />
            {children}
          </RealtimeRoot>
        </MotionProvider>
      </body>
    </html>
  );
}
