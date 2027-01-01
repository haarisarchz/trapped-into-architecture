import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Verified Architects, Interior Designers & Faculty in India | TI2A",
  description:
    "Browse verified architects, interior designers, urban planners, 3D visualizers, and architecture faculty across India by city, software skills, COA status, and trust tier.",
  alternates: {
    canonical: "https://trappedintoarchitecture.com/professionals",
  },
  openGraph: {
    title: "Verified Architects & Design Professionals Directory | TI2A",
    description:
      "Discover trusted architects, interior designers, and academic professionals across Chennai, Bengaluru, Mumbai, Delhi, and all of India.",
    url: "https://trappedintoarchitecture.com/professionals",
    type: "website",
  },
};

export default function ProfessionalsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Architecture & Design Professionals Directory",
    description:
      "Verified directory of architects, interior designers, and faculty across India on Trapped Into Architecture (TI2A).",
    url: "https://trappedintoarchitecture.com/professionals",
    isPartOf: {
      "@type": "WebSite",
      name: "Trapped Into Architecture",
      url: "https://trappedintoarchitecture.com",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {children}
    </>
  );
}
