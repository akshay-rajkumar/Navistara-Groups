import type { Metadata, Viewport } from "next";
import Script from "next/script";
import localFont from "next/font/local";
import "./globals.css";
import { COMPANY_CONFIG } from "@/config/company";
import { loadCachedSiteSettings } from "@/lib/public-site";
import { MotionProvider } from "@/components/ui/MotionContext";
import { CursorGlow } from "@/components/ui/CursorGlow";
import { RealtimeRoot } from "@/components/realtime/RealtimeRoot";
import { SiteSettingsProvider } from "@/components/layout/SiteSettingsContext";
import { AnalyticsTracker } from "@/components/layout/AnalyticsTracker";
import { PublicSyncWatcher } from "@/components/layout/PublicSyncWatcher";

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

function hexToRgbChannels(hex: string, fallback: string): string {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

export async function generateViewport(): Promise<Viewport> {
  const settings = await loadCachedSiteSettings();
  return {
    themeColor: settings.theme.backgroundColor || "#050508",
    width: "device-width",
    initialScale: 1,
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const settings = await loadCachedSiteSettings();
  const baseUrl = settings.seo.canonicalBaseUrl || COMPANY_CONFIG.brand.siteUrl;
  let metadataBase: URL;
  try {
    metadataBase = new URL(baseUrl);
  } catch {
    metadataBase = new URL(COMPANY_CONFIG.brand.siteUrl);
  }

  return {
    metadataBase,
    title: {
      default: settings.seo.defaultTitle || `${settings.siteName} — ${settings.primaryTagline}`,
      template: settings.seo.titleTemplate || `%s | ${settings.siteName}`,
    },
    description: settings.seo.defaultDescription,
    keywords: settings.seo.keywords,
    alternates: {
      canonical: baseUrl,
    },
    openGraph: {
      type: "website",
      locale: "en_IN",
      url: baseUrl,
      siteName: settings.siteName,
      title: settings.seo.defaultTitle,
      description: settings.seo.defaultDescription,
      images: settings.seo.ogImage
        ? [{ url: settings.seo.ogImage, alt: settings.siteName }]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: settings.seo.defaultTitle,
      description: settings.seo.defaultDescription,
      images: settings.seo.ogImage ? [settings.seo.ogImage] : undefined,
    },
    icons: {
      icon: settings.faviconUrl || "/images/icon-192.png",
      apple: "/images/icon-512.png",
    },
    verification: settings.integrations.siteVerificationMeta
      ? { google: settings.integrations.siteVerificationMeta }
      : undefined,
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await loadCachedSiteSettings();
  const themeStyle = {
    "--bg-space": settings.theme.backgroundColor,
    "--bg-midnight": settings.theme.surfaceColor,
    "--accent-electric": settings.theme.primaryColor,
    "--accent-gold": settings.theme.goldColor,
    "--bg-space-rgb": hexToRgbChannels(settings.theme.backgroundColor, "5 5 8"),
    "--bg-midnight-rgb": hexToRgbChannels(settings.theme.surfaceColor, "8 15 36"),
    "--accent-electric-rgb": hexToRgbChannels(
      settings.theme.primaryColor,
      "57 123 255"
    ),
    "--accent-gold-rgb": hexToRgbChannels(settings.theme.goldColor, "212 175 55"),
  } as React.CSSProperties;

  const gaId = settings.integrations.googleAnalyticsId?.trim();
  const validGaId = /^(G|GT|GTM)-[A-Z0-9-]+$/i.test(gaId) ? gaId : null;
  const trustedScript = settings.integrations.trustedHeadScriptUrl?.trim();
  const validExternalScript =
    trustedScript && trustedScript.startsWith("https://")
      ? trustedScript
      : null;

  return (
    <html
      lang="en"
      style={themeStyle}
      className={`${spaceGrotesk.variable} ${inter.variable} ${
        settings.theme.defaultMode === "light" ? "light" : "dark"
      }`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-space text-pure antialiased selection:bg-electric/30 selection:text-pure">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-electric focus:px-5 focus:py-2.5 focus:text-sm focus:font-medium focus:text-pure"
        >
          Skip to main content
        </a>
        <SiteSettingsProvider settings={settings}>
          <MotionProvider>
            <RealtimeRoot>
              <CursorGlow />
              <AnalyticsTracker />
              <PublicSyncWatcher />
              {children}
            </RealtimeRoot>
          </MotionProvider>
        </SiteSettingsProvider>

        {validGaId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(
                validGaId
              )}`}
              strategy="afterInteractive"
            />
            <Script id="ga-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(
                validGaId
              )});`}
            </Script>
          </>
        )}

        {validExternalScript && (
          <Script src={validExternalScript} strategy="afterInteractive" />
        )}
      </body>
    </html>
  );
}
