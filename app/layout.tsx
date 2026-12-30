import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import GuestEngagementSlider from "@/components/GuestEngagementSlider";
import SmartApplyExpiryBanner from "@/components/SmartApplyExpiryBanner";
import FloatingAdminChat from "@/components/chat/FloatingAdminChat";
import GlobalAnalyticsTracker from "@/components/GlobalAnalyticsTracker";
import { GlobalPushOptInToasts } from "@/components/notifications/PushOptInAndSettings";
import ScrollRestoreOnRefresh from "@/components/ScrollRestoreOnRefresh";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://trappedintoarchitecture.com"),
  title: {
    default: "Trapped Into Architecture (TI2A) | Jobs, Studios, Colleges, Quizzes & Exams",
    template: "%s | Trapped Into Architecture",
  },
  description: "Architecture Career, Studio & Learning Ecosystem: explore verified jobs, internships, studios, COA colleges & NIRF comparisons, visual quizzes, and NATA/GATE/LEED prep.",
  keywords: [
    "Architecture jobs",
    "Architect jobs in Chennai",
    "Architect jobs in Bangalore",
    "Architect jobs in Mumbai",
    "Architect jobs in Delhi",
    "Architecture firms in Chennai",
    "Junior Architect jobs",
    "Senior Architect jobs",
    "Architectural internships",
    "Interior design jobs",
    "Architecture vacancy"
  ],
  authors: [{ name: "Trapped Into Architecture" }],
  creator: "Trapped Into Architecture",
  publisher: "Trapped Into Architecture",
  alternates: {
    canonical: "/",
  },
  manifest: "/manifest.json",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://trappedintoarchitecture.com",
    siteName: "Trapped Into Architecture",
    title: "Trapped Into Architecture (TI2A) | Jobs, Studios, Colleges, Quizzes & Exams",
    description: "Architecture Career, Studio & Learning Ecosystem: explore verified jobs, internships, studios, COA colleges & NIRF comparisons, visual quizzes, and NATA/GATE/LEED prep.",
    images: ["https://trappedintoarchitecture.com/og-image.png"]
  },
  twitter: {
    card: "summary_large_image",
    title: "Trapped Into Architecture (TI2A) | Jobs, Studios, Colleges, Quizzes & Exams",
    description: "Architecture Career, Studio & Learning Ecosystem: explore verified jobs, internships, studios, COA colleges & NIRF comparisons, visual quizzes, and NATA/GATE/LEED prep.",
    images: ["https://trappedintoarchitecture.com/og-image.png"]
  },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
  },
};


const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "name": "Trapped Into Architecture",
  "url": "https://trappedintoarchitecture.com",
  "potentialAction": {
    "@type": "SearchAction",
    "target": "https://trappedintoarchitecture.com/jobs?q={search_term_string}",
    "query-input": "required name=search_term_string"
  }
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "Trapped Into Architecture",
  "url": "https://trappedintoarchitecture.com",
  "logo": "https://trappedintoarchitecture.com/icon-512.png"
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* Google Analytics Tracking Script */}
        {process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID && (
          <>
            <script
              dangerouslySetInnerHTML={{
                __html: `
                  try {
                    if (window.location.pathname.startsWith('/admin')) {
                      window['ga-disable-${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}'] = true;
                    }
                    if (document.referrer && document.referrer.toLowerCase().indexOf('/admin') !== -1) {
                      window['ga-disable-${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}'] = true;
                    }
                    var userStr = localStorage.getItem('currentUser');
                    if (userStr) {
                      var user = JSON.parse(userStr);
                      var role = user.role ? user.role.toLowerCase().replace(/[\s_-]+/g, "") : '';
                      if (role === 'admin' || role === 'superadmin' || role === 'ceo' || role === 'jobadmin' || role.indexOf('admin') !== -1) {
                        window['ga-disable-${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}'] = true;
                      }
                    }
                  } catch(e) {}
                `
              }}
            />
            <script async src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}`} />
            <script
              dangerouslySetInnerHTML={{
                __html: `
                  window.dataLayer = window.dataLayer || [];
                  function gtag(){dataLayer.push(arguments);}
                  gtag('js', new Date());
                  gtag('config', '${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}');
                `,
              }}
            />
          </>
        )}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        {children}
        <GlobalAnalyticsTracker />
        <GuestEngagementSlider />
        <SmartApplyExpiryBanner />
        <FloatingAdminChat />
        <GlobalPushOptInToasts />
        <ScrollRestoreOnRefresh />
      </body>
    </html>
  );
}


