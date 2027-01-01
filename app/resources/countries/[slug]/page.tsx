import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ResourcesSidebar from "@/components/landmarks/ResourcesSidebar";
import ReferencesSection from "@/components/resources/ReferencesSection";
import { fetchAllLandmarks, slugifyLandmark } from "@/lib/landmarks";
import { fetchAllArchitects, fetchCountryHubList } from "@/lib/resourcesHub";
import { Building2, CheckCircle2, Globe2, User } from "lucide-react";

export const revalidate = 3600;

export async function generateStaticParams() {
  const list = await fetchCountryHubList();
  return list.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const countries = await fetchCountryHubList();
  const match = countries.find((c) => c.slug === slug);
  if (!match) return { title: "Architecture by Country | TI2A" };
  return {
    title: `Famous Buildings & Architects in ${match.country} | TI2A`,
    description: `Explore ${match.buildingsCount} iconic architectural landmarks and master architects associated with ${match.country} in the Trapped Into Architecture catalog.`,
    keywords: [
      `famous buildings in ${match.country}`,
      `famous architects in ${match.country}`,
      `${match.country} architecture`,
      "iconic architecture landmarks",
    ],
    alternates: {
      canonical: `https://trappedintoarchitecture.com/resources/countries/${slug}`,
    },
    openGraph: {
      title: `Famous Buildings & Architects in ${match.country} | TI2A`,
      description: `Explore ${match.buildingsCount} iconic landmarks and architects in ${match.country}.`,
      url: `https://trappedintoarchitecture.com/resources/countries/${slug}`,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `Famous Buildings & Architects in ${match.country} | TI2A`,
      description: `Curated architectural landmarks and master architects from ${match.country}.`,
    },
  };
}

export default async function ResourceCountryDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [landmarks, architects, countries] = await Promise.all([
    fetchAllLandmarks(),
    fetchAllArchitects(),
    fetchCountryHubList(),
  ]);

  const countryEntry = countries.find((c) => c.slug === slug);
  if (!countryEntry) notFound();

  const countryName = countryEntry.country;
  const countryLandmarks = landmarks.filter((l) => slugifyLandmark(l.country) === slug);
  const countryArchitects = architects.filter((a) =>
    a.nationality
      .split(",")
      .map((x) => slugifyLandmark(x.trim()))
      .includes(slug)
  );

  const refs = [
    {
      label: `Wikipedia — Architecture of ${countryName}`,
      url: `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(`Architecture of ${countryName}`)}`,
    },
    {
      label: "UNESCO World Heritage Centre",
      url: "https://whc.unesco.org/en/list/",
    },
  ];

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#f3f5f8] text-slate-900 pt-[68px] pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <nav className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-4 flex-wrap">
            <Link href="/" className="hover:text-black">Home</Link>
            <span>/</span>
            <Link href="/resources" className="hover:text-black">Resources</Link>
            <span>/</span>
            <Link href="/resources/landmarks" className="hover:text-black">Landmarks</Link>
            <span>/</span>
            <span className="text-slate-950">{countryName}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8">
              <article className="bg-white rounded-3xl border border-slate-300 p-6 sm:p-8 shadow-sm space-y-7">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-2.5">
                    <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                      <Globe2 size={11} /> Country Architecture Guide
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-900 border border-emerald-300 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                      <CheckCircle2 size={11} /> {countryLandmarks.length} Landmarks • {countryArchitects.length} Architects
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">
                    Famous Buildings &amp; Architects in {countryName}
                  </h1>
                  <p className="text-sm text-slate-700 mt-2">
                    Curated architectural masterworks located in {countryName} and renowned architects from {countryName} in the TI2A catalog.
                  </p>
                </div>

                {countryLandmarks.length > 0 && (
                  <section className="space-y-3">
                    <h2 className="text-base sm:text-lg font-black text-slate-950 border-b border-slate-200 pb-2 flex items-center gap-2">
                      <Building2 size={18} className="text-amber-600" />
                      1. Iconic Buildings in {countryName} ({countryLandmarks.length})
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {countryLandmarks.map((lm) => (
                        <Link
                          key={lm.slug}
                          href={`/resources/landmarks/${lm.slug}`}
                          className="rounded-2xl border border-slate-200 overflow-hidden hover:border-amber-500 hover:shadow-sm transition bg-slate-50 flex flex-col"
                        >
                          {lm.buildingPhoto && (
                            <img
                              src={lm.buildingPhoto}
                              alt={lm.name}
                              className="w-full h-36 object-cover"
                            />
                          )}
                          <div className="p-3.5">
                            <p className="text-sm font-black text-slate-950">{lm.name}</p>
                            <p className="text-xs text-slate-600 mt-0.5">
                              {lm.architect} • {lm.city}
                              {lm.openedYear ? ` (${lm.openedYear})` : ""}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                {countryArchitects.length > 0 && (
                  <section className="space-y-3">
                    <h2 className="text-base sm:text-lg font-black text-slate-950 border-b border-slate-200 pb-2 flex items-center gap-2">
                      <User size={18} className="text-blue-700" />
                      2. Famous Architects from {countryName} ({countryArchitects.length})
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {countryArchitects.map((arch) => (
                        <Link
                          key={arch.slug}
                          href={`/resources/architects/${arch.slug}`}
                          className="p-3 rounded-xl border border-slate-200 hover:border-amber-500 transition flex items-center gap-3 bg-slate-50"
                        >
                          {arch.photo ? (
                            <img
                              src={arch.photo}
                              alt={arch.name}
                              className="w-11 h-11 rounded-full object-cover object-top border border-slate-300 shrink-0"
                            />
                          ) : (
                            <User size={20} className="text-slate-500 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-black text-slate-950 truncate">{arch.name}</p>
                            <p className="text-[11px] text-slate-600 truncate">
                              {arch.projects.length} {arch.projects.length === 1 ? "Landmark" : "Landmarks"}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                <ReferencesSection references={refs} />
              </article>
            </div>

            <div className="lg:col-span-4 lg:sticky lg:top-20">
              <ResourcesSidebar relatedLandmarks={countryLandmarks.slice(0, 3)} />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
