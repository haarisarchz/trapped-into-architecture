import type { Metadata } from "next";
import NirfRankingsArticleView from "@/components/institutions/NirfRankingsArticleView";
import { fetchNirfRankingsByYear } from "@/lib/nirfRankings";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Top 40 Architecture Institutions in India (NIRF 2025) | Trapped Into Architecture",
  description:
    "Official NIRF 2025 Architecture & Planning rankings in India with Council of Architecture (COA) codes, approved intake seats, state filters, and side-by-side college comparison.",
  openGraph: {
    title: "Top 40 Architecture Institutions in India (NIRF 2025)",
    description:
      "Compare the Top 40 NIRF 2025 ranked architecture colleges in India with verified COA intake, interactive map, and historical rankings (2018–2025).",
    type: "article",
  },
};

export default async function NirfRankingsHubPage() {
  const year = 2025;
  const { entries, stateCounts, top4CompareUrl } = await fetchNirfRankingsByYear(year);

  const jsonLd = {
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

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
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
