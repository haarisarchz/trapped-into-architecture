import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Quick Daily Architecture Quiz — 5-Minute Challenge | TI2A",
  description:
    "Test your architecture, famous landmarks, materials, and design history knowledge every day with TI2A's Quick Daily Architecture Quiz.",
  alternates: {
    canonical: "https://trappedintoarchitecture.com/quizzes/quick-daily",
  },
  openGraph: {
    title: "Quick Daily Architecture Quiz | Trapped Into Architecture",
    description:
      "Play today's Quick Daily Architecture Quiz! Guess famous buildings, architects, and styles and share your scorecard.",
    url: "https://trappedintoarchitecture.com/quizzes/quick-daily",
    type: "website",
  },
};

export default function QuickDailyQuizLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Quiz",
    name: "TI2A Quick Daily Architecture Quiz",
    about: {
      "@type": "Thing",
      name: "Architecture, Landmarks, and Design History",
    },
    educationalLevel: "Architecture Students & Professionals",
    url: "https://trappedintoarchitecture.com/quizzes/quick-daily",
    provider: {
      "@type": "Organization",
      name: "Trapped Into Architecture (TI2A)",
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
