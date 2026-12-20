import type { Metadata } from "next";
import { notFound } from "next/navigation";
import NirfRankingsArticleView from "@/components/institutions/NirfRankingsArticleView";
import { fetchNirfRankingsByYear, NIRF_YEARS } from "@/lib/nirfRankings";

export const revalidate = 3600;

export async function generateStaticParams() {
  return NIRF_YEARS.map((y) => ({ year: String(y) }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ year: string }>;
}): Promise<Metadata> {
  const { year: yearStr } = await params;
  const year = Number(yearStr);
  if (!NIRF_YEARS.includes(year as any)) {
    return { title: "NIRF Architecture Rankings | Trapped Into Architecture" };
  }

  const canonicalUrl = `https://trappedintoarchitecture.com/institutions/nirf-rankings/${year}`;

  return {
    title: `Top Architecture Colleges in India (NIRF ${year}) – B.Arch & M.Arch Rankings | Trapped Into Architecture`,
    description: `Complete list of top architecture colleges in India in NIRF ${year} Rankings, cross-verified with Council of Architecture (COA) approved intake, city, state, and side-by-side comparison.`,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `Top Architecture Colleges in India (NIRF ${year})`,
      description: `Explore official NIRF ${year} Architecture & Planning rankings with verified COA intake and interactive college comparison.`,
      url: canonicalUrl,
      type: "article",
    },
  };
}

export default async function NirfRankingsYearPage({
  params,
}: {
  params: Promise<{ year: string }>;
}) {
  const { year: yearStr } = await params;
  const year = Number(yearStr);

  if (!NIRF_YEARS.includes(year as any)) {
    notFound();
  }

  const { entries, stateCounts, top4CompareUrl } = await fetchNirfRankingsByYear(year);
  const pageUrl = `https://trappedintoarchitecture.com/institutions/nirf-rankings/${year}`;
  const topOne = entries[0];

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Top ${entries.length} Architecture Institutions in India (NIRF ${year})`,
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    numberOfItems: entries.length,
    itemListElement: entries.map((e) => ({
      "@type": "ListItem",
      position: e.rank_number,
      name: e.institution_name,
      url: `https://trappedintoarchitecture.com/institutions/${e.slug}`,
    })),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://trappedintoarchitecture.com",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Institutions",
        item: "https://trappedintoarchitecture.com/institutions",
      },
      {
        "@type": "ListItem",
        position: 3,
        name: `NIRF Architecture Rankings ${year}`,
        item: pageUrl,
      },
    ],
  };

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      ...(topOne
        ? [
            {
              "@type": "Question",
              name: `Which is the #1 architecture institution in India in NIRF ${year}?`,
              acceptedAnswer: {
                "@type": "Answer",
                text: `${topOne.institution_name}${topOne.city ? ` (${topOne.city}${topOne.state ? `, ${topOne.state}` : ""})` : ""} ranked #1 in the NIRF ${year} Architecture & Planning rankings.`,
              },
            },
          ]
        : []),
      {
        "@type": "Question",
        name: "What is the difference between NIRF ranking and COA approval?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "NIRF (National Institutional Ranking Framework) ranks institutions on teaching, research, graduation outcomes, and perception, while the Council of Architecture (COA) is the statutory body that grants official approval and seat intake for B.Arch and M.Arch programs in India.",
        },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <NirfRankingsArticleView
        year={year}
        entries={entries}
        stateCounts={stateCounts}
        top4CompareUrl={top4CompareUrl}
      />
    </>
  );
}
