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

  return {
    title: `Top Architecture Institutions in India (NIRF ${year}) | Trapped Into Architecture`,
    description: `Complete list of top architecture colleges in India in NIRF ${year} Rankings, cross-verified with Council of Architecture (COA) approved intake, city, state, and side-by-side comparison.`,
    openGraph: {
      title: `Top Architecture Institutions in India (NIRF ${year})`,
      description: `Explore official NIRF ${year} Architecture & Planning rankings with verified COA intake and interactive college comparison.`,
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
