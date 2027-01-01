import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ResourcesSidebar from "@/components/landmarks/ResourcesSidebar";
import { fetchAllArchitects, MAJOR_AWARDS } from "@/lib/resourcesHub";
import { ArrowRight, Award, Trophy } from "lucide-react";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Major Architecture Awards: Pritzker, RIBA & AIA Gold Medal | TI2A",
  description:
    "Explore the world's most prestigious architecture awards — Pritzker Architecture Prize, RIBA Royal Gold Medal, AIA Gold Medal, and Praemium Imperiale — with winning architects and buildings.",
  keywords: [
    "Pritzker Architecture Prize",
    "RIBA Royal Gold Medal",
    "AIA Gold Medal",
    "Praemium Imperiale architecture",
    "architecture awards winners",
  ],
  alternates: {
    canonical: "https://trappedintoarchitecture.com/resources/awards",
  },
  openGraph: {
    title: "Major Architecture Awards & Laureates | TI2A",
    description:
      "Pritzker Prize, RIBA Royal Gold Medal, AIA Gold Medal, and Praemium Imperiale architects and buildings.",
    url: "https://trappedintoarchitecture.com/resources/awards",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Major Architecture Awards & Laureates | TI2A",
    description: "Explore Pritzker Prize, RIBA & AIA Gold Medal winning architects and landmarks.",
  },
};

export default async function ResourcesAwardsPage() {
  const architects = await fetchAllArchitects();

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#f3f5f8] text-slate-900 pt-[68px] pb-14">
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300 px-3 py-1 rounded-full mb-2.5">
              <Trophy size={12} /> Resources &bull; Architecture Honors
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-950 tracking-tight">
              Major Architecture Awards &amp; Laureates
            </h1>
            <p className="text-xs sm:text-sm text-slate-700 font-medium mt-1.5 max-w-2xl">
              Explore award-winning architects and their landmark buildings curated inside the TI2A encyclopedia.
            </p>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
              {MAJOR_AWARDS.map((aw) => {
                const matched = architects.filter(
                  (a) =>
                    (aw.slug === "pritzker-prize" && a.pritzkerYear) ||
                    a.awards.some((x) => aw.matchPattern.test(x))
                );
                const projectCount = matched.reduce((sum, a) => sum + a.projects.length, 0);

                return (
                  <Link
                    key={aw.slug}
                    href={`/resources/awards/${aw.slug}`}
                    className="bg-white rounded-2xl border border-slate-300 p-5 hover:border-amber-500 hover:shadow-md transition flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300">
                          {aw.officialOrg}
                        </span>
                        <Award size={16} className="text-amber-600" />
                      </div>
                      <h2 className="text-base font-black text-slate-950">{aw.shortName}</h2>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{aw.description}</p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-slate-200 text-xs font-extrabold text-slate-900">
                      <span>
                        {matched.length} Architects • {projectCount} Landmarks
                      </span>
                      <span className="inline-flex items-center gap-1 text-amber-700">
                        Explore <ArrowRight size={13} />
                      </span>
                    </div>
                  </Link>
                );
              })}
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
