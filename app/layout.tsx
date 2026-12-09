import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Funnel_Display, Funnel_Sans, DM_Mono } from "next/font/google";

import "./styles/globals.css";

import { ThemeProvider } from "@/context/ThemeContext";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { organizationLd, websiteLd, JsonLdScript } from "@/lib/jsonld";
import { SITE_NAME, SITE_URL, OG_IMAGE } from "@/lib/site";
import { TOOL_COUNT } from "@/lib/catalog";

/* Self-hosted at build time by next/font: no request to Google at runtime. */
const head = Funnel_Display({ subsets: ["latin"], variable: "--font-head", display: "swap" });
const text = Funnel_Sans({ subsets: ["latin"], variable: "--font-text", display: "swap" });
const code = DM_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-code", display: "swap" });

const DEFAULT_DESCRIPTION = `${TOOL_COUNT} free tools for PDFs, images, text and code that run in your browser. Your files are never uploaded and you never need an account.`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Free Online PDF & Developer Tools`,
    template: `%s | ${SITE_NAME}`,
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    url: SITE_URL,
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image", images: [OG_IMAGE.url] },
  icons: {
    icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='9' fill='%23a1ffcb'/%3E%3Ctext x='16' y='23' font-family='Arial,Helvetica,sans-serif' font-weight='700' font-size='20' text-anchor='middle' fill='%230b3d2a'%3Eb%3C/text%3E%3C/svg%3E",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#121413" },
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
  ],
};

/**
 * Resolve the theme before first paint: ?theme= (QA) → saved choice →
 * the visitor's OS setting → light.
 */
const themeScript = `(function(){try{var d=document.documentElement;var p=new URLSearchParams(location.search).get("theme");var s=localStorage.getItem("bgt-theme");var t=p==="light"||p==="dark"?p:s==="light"||s==="dark"?s:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";d.classList.remove("dark","light");d.classList.add(t);d.style.colorScheme=t;}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`light ${head.variable} ${text.variable} ${code.variable}`}
      suppressHydrationWarning
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <JsonLdScript node={organizationLd()} />
        <JsonLdScript node={websiteLd()} />
        {/* Material Symbols: the icon set every tool workspace uses */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=block"
        />
        <ThemeProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] btn btn-ink"
          >
            Skip to content
          </a>
          <Header />
          <main id="main" className="w-full pt-16 pb-24 min-h-screen">
            {children}
          </main>
          <Footer />
        </ThemeProvider>
      </body>
    </html>
  );
}
