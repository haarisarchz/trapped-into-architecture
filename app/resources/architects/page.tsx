import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ResourcesSidebar from "@/components/landmarks/ResourcesSidebar";
import { fetchAllArchitects, fetchCountryHubList, MAJOR_AWARDS } from "@/lib/resourcesHub";
import { Award, BookOpen, Globe2, Trophy, User } from "lucide-react";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Famous Architects & Pritzker Laureates Directory | Trapped Into Architecture",
  description:
    "Explore biographies, design philosophies, awards, and iconic buildings of 39+ Indian and international master architects on Trapped Into Architecture.",
  keywords: [
    "famous architects",
    "famous Indian architects",
    "Pritzker Prize architects",
    "Charles Correa",
    "B V Doshi",
    "Frank Lloyd Wright",
    "Zaha Hadid",
    "NATA architecture study notes",
  ],
  alternates: {
    canonical: "https://trappedintoarchitecture.com/resources/architects",
  },
  openGraph: {
    title: "Master Architects & Pritzker Laureates Directory | TI2A",
    description:
      "Verified biographies, nationalities, awards, and landmark buildings of 39+ iconic architects.",
    url: "https://trappedintoarchitecture.com/resources/architects",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Master Architects & Pritzker Laureates | TI2A",
    description: "Explore 39+ iconic Indian and world architects and their landmark buildings.",
  },
};

export default async function ResourcesArchitectsPage() {
  const [architects, countries] = await Promise.all([
    fetchAllArchitects(),
    fetchCountryHubList(),
  ]);

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#f3f5f8] text-slate-900 pt-[68px] pb-14">
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300 px-3 py-1 rounded-full mb-2.5">
                <BookOpen size={12} /> Resources &bull; Architects Encyclopedia
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-950 tracking-tight">
                Master Architects &amp; Design Pioneers
              </h1>
              <p className="text-xs sm:text-sm text-slate-700 font-medium mt-1.5 max-w-2xl">
                Verified profiles of {architects.length} Indian and world architects — their backgrounds, awards, nationalities, and landmark buildings.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/resources/awards/pritzker-prize"
                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-xs transition"
              >
                <Trophy size={15} /> Pritzker Prize Laureates
              </Link>
              <Link
                href="/resources/landmarks"
                className="px-4 py-2.5 rounded-xl bg-black hover:bg-slate-800 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-xs transition"
              >
                All 60 Landmarks
              </Link>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              {/* Quick Country & Award Filter Pills */}
              <div className="bg-white rounded-2xl border border-slate-300 p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-black uppercase text-slate-500 inline-flex items-center gap-1 mr-1">
                    <Award size={12} /> Awards:
                  </span>
                  {MAJOR_AWARDS.map((aw) => (
                    <Link
                      key={aw.slug}
                      href={`/resources/awards/${aw.slug}`}
                      className="text-xs font-bold px-3 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 transition"
                    >
                      {aw.shortName}
                    </Link>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-black uppercase text-slate-500 inline-flex items-center gap-1 mr-1">
                    <Globe2 size={12} /> By Country:
                  </span>
                  {countries.slice(0, 8).map((c) => (
                    <Link
                      key={c.slug}
                      href={`/resources/countries/${c.slug}`}
                      className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 transition"
                    >
                      {c.country} ({c.buildingsCount})
                    </Link>
                  ))}
                </div>
              </div>

              {/* Architects Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {architects.map((arch) => (
                  <Link
                    key={arch.slug}
                    href={`/resources/architects/${arch.slug}`}
                    className="bg-white rounded-2xl border border-slate-300 p-4 hover:border-amber-500 hover:shadow-md transition flex flex-col gap-3 group"
                  >
                    <div className="flex items-center gap-3">
                      {arch.photo ? (
                        <img
                          src={arch.photo}
                          alt={arch.name}
                          className="w-14 h-14 rounded-full object-cover object-top border border-slate-300 shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                          <User size={22} className="text-slate-500" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h2 className="text-sm font-black text-slate-950 group-hover:text-amber-700 truncate">
                          {arch.name}
                        </h2>
                        <p className="text-[11px] font-semibold text-slate-600 truncate">
                          {arch.nationality || arch.countries[0] || "International"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-auto">
                      {arch.pritzkerYear && (
                        <span className="text-[10px] font-black bg-amber-100 text-amber-950 border border-amber-300 px-2 py-0.5 rounded-full">
                          Pritzker {arch.pritzkerYear}
                        </span>
                      )}
                      <span className="text-[10px] font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded-full">
                        {arch.projects.length} {arch.projects.length === 1 ? "Landmark" : "Landmarks"}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 lg:sticky lg:top-20">
              <ResourcesSidebar />
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
