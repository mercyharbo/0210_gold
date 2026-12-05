import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import "./globals.css";
import { cn } from "@/lib/utils";
import { getCanonicalSiteUrl, getSiteUrl, isSiteIndexable } from "@/lib/site-url";
import { publicMetadata } from "@/lib/seo";
import { StorefrontAnalytics } from "@/components/analytics/storefront-analytics";
import { QueryParamToast } from "@/components/query-param-toast";
import { ToastProvider } from "@/components/toast-provider";
import { TooltipProvider } from "@/components/ui/tooltip";

const inter = localFont({
  src: [
    { path: "./fonts/Inter-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/Inter-Medium.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-inter",
  display: "swap",
});

const melodrama = localFont({
  src: [
    {
      path: "./fonts/Melodrama-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/Melodrama-Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/Melodrama-Semibold.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "./fonts/Melodrama-Bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-melodrama",
  display: "swap",
  fallback: ["Georgia", "Times New Roman", "serif"],
});

const geistMono = localFont({
  src: "./fonts/GeistMono-Variable.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-geist-mono",
  display: "swap",
});

const siteUrl = getSiteUrl();
const canonicalSiteUrl = isSiteIndexable() ? getCanonicalSiteUrl() : undefined;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  ...publicMetadata(
    "0210 Gold | Gold Jewellery",
    "Explore 0210 Gold jewellery collections, product details and customer support.",
    "/",
  ),
  metadataBase: new URL(siteUrl),
  // Every public page owns its canonical; never inherit the homepage URL.
  alternates: { canonical: null },
  title: { default: "0210 Gold | Gold Jewellery", template: "%s | 0210 Gold" },
  applicationName: "0210 Gold",
};

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'OnlineStore',
  name: '0210 Gold',
  ...(canonicalSiteUrl ? { url: canonicalSiteUrl } : {}),
  logo: `${siteUrl}/og-image.png`,
  image: `${siteUrl}/og-image.png`,
  description:
    'Explore 0210 Gold jewellery collections, product details and customer support.',
  currenciesAccepted: 'NGN',
  areaServed: ['NG'],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn(
        "h-full",
        "antialiased",
        inter.variable,
        melodrama.variable,
        geistMono.variable,
        "font-sans"
      )}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c"),
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <TooltipProvider>
          {children}
          <Suspense fallback={null}>
            <QueryParamToast />
          </Suspense>
          <ToastProvider />
          <Suspense fallback={null}>
            <StorefrontAnalytics />
          </Suspense>
        </TooltipProvider>
      </body>
    </html>
  );
}
