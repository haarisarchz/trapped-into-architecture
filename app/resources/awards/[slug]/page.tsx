import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ResourcesSidebar from "@/components/landmarks/ResourcesSidebar";
import ReferencesSection from "@/components/resources/ReferencesSection";
import { fetchAllArchitects, MAJOR_AWARDS } from "@/lib/resourcesHub";
import { Award, Building2, CheckCircle2, Trophy, User } from "lucide-react";

export const revalidate = 3600;

export async function generateStaticParams() {
  return MAJOR_AWARDS.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const award = MAJOR_AWARDS.find((a) => a.slug === slug);
  if (!award) return { title: "Award Not Found | TI2A" };
  return {
    title: `${award.title} | Trapped Into Architecture`,
    description: award.description,
    keywords: [
      award.shortName,
      `${award.shortName} winners`,
      `${award.shortName} buildings`,
      "architecture awards",
      "NATA GATE architecture study",
    ],
    alternates: {
      canonical: `https://trappedintoarchitecture.com/resources/awards/${award.slug}`,
    },
    openGraph: {
      title: `${award.title} | TI2A`,
      description: award.description,
      url: `https://trappedintoarchitecture.com/resources/awards/${award.slug}`,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: `${award.title} | TI2A`,
      description: award.description,
    },
  };
}

export default async function ResourceAwardDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const award = MAJOR_AWARDS.find((a) => a.slug === slug);
  if (!award) notFound();

  const allArchitects = await fetchAllArchitects();
  const recipients = allArchitects
    .filter(
      (a) =>
        (award.slug === "pritzker-prize" && a.pritzkerYear) ||
        a.awards.some((x) => award.matchPattern.test(x))
    )
    .sort((a, b) => {
      if (award.slug === "pritzker-prize") {
        return Number(a.pritzkerYear || 9999) - Number(b.pritzkerYear || 9999);
      }
      return b.projects.length - a.projects.length;
    });

  const allProjects = recipients.flatMap((r) => r.projects);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: award.title,
    description: award.description,
    numberOfItems: recipients.length,
  };

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#f3f5f8] text-slate-900 pt-[68px] pb-16">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <nav className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-4 flex-wrap">
            <Link href="/" className="hover:text-black">Home</Link>
            <span>/</span>
            <Link href="/resources" className="hover:text-black">Resources</Link>
            <span>/</span>
            <Link href="/resources/awards" className="hover:text-black">Awards</Link>
            <span>/</span>
            <span className="text-slate-950">{award.shortName}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8">
              <article className="bg-white rounded-3xl border border-slate-300 p-6 sm:p-8 shadow-sm space-y-6">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-2.5">
                    <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                      <Trophy size={11} /> {award.officialOrg}
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-900 border border-emerald-300 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                      <CheckCircle2 size={11} /> {recipients.length} Laureates • {allProjects.length} Landmarks in Catalog
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">
                    {award.title}
                  </h1>
                  <p className="text-sm text-slate-700 leading-relaxed mt-2.5">{award.description}</p>
                </div>

                {/* Laureates & Their Clickable Buildings */}
                <div className="space-y-4">
                  <h2 className="text-base sm:text-lg font-black text-slate-950 border-b border-slate-200 pb-2 flex items-center gap-2">
                    <Award size={18} className="text-amber-600" />
                    Laureates &amp; Iconic Buildings in TI2A Catalog
                  </h2>

                  {recipients.map((arch) => (
                    <div
                      key={arch.slug}
                      className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link
                          href={`/resources/architects/${arch.slug}`}
                          className="flex items-center gap-3 group"
                        >
                          {arch.photo ? (
                            <img
                              src={arch.photo}
                              alt={arch.name}
                              className="w-11 h-11 rounded-full object-cover object-top border border-slate-300"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-full bg-slate-200 flex items-center justify-center">
                              <User size={18} className="text-slate-600" />
                            </div>
                          )}
                          <div>
                            <h3 className="text-sm font-black text-slate-950 group-hover:text-amber-700">
                              {arch.name}
                            </h3>
                            <p className="text-[11px] text-slate-600">
                              {arch.nationality || "International"}
                              {arch.pritzkerYear ? ` • Pritzker ${arch.pritzkerYear}` : ""}
                            </p>
                          </div>
                        </Link>
                        <Link
                          href={`/resources/architects/${arch.slug}`}
                          className="text-xs font-extrabold text-blue-700 hover:underline"
                        >
                          Architect Profile →
                        </Link>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {arch.projects.map((proj) => (
                          <Link
                            key={proj.slug}
                            href={`/resources/landmarks/${proj.slug}`}
                            className="bg-white rounded-xl border border-slate-200 p-2.5 hover:border-amber-500 transition flex items-center gap-2.5"
                          >
                            {proj.buildingPhoto ? (
                              <img
                                src={proj.buildingPhoto}
                                alt={proj.name}
                                className="w-12 h-12 rounded-lg object-cover shrink-0"
                              />
                            ) : (
                              <Building2 size={20} className="text-slate-400 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-black text-slate-950 truncate">{proj.name}</p>
                              <p className="text-[11px] text-slate-600 truncate">
                                {[proj.city, proj.country].filter(Boolean).join(", ")}
                              </p>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <ReferencesSection references={award.references} />
              </article>
            </div>

            <div className="lg:col-span-4 lg:sticky lg:top-20">
              <ResourcesSidebar relatedLandmarks={allProjects.slice(0, 3)} />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
