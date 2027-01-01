import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ResourcesSidebar from "@/components/landmarks/ResourcesSidebar";
import ReferencesSection from "@/components/resources/ReferencesSection";
import {
  fetchAllArchitects,
  fetchArchitectBySlug,
  MAJOR_AWARDS,
} from "@/lib/resourcesHub";
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  Compass,
  Globe2,
  Trophy,
  User,
} from "lucide-react";

export const revalidate = 3600;

export async function generateStaticParams() {
  const all = await fetchAllArchitects();
  return all.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { architect } = await fetchArchitectBySlug(slug);
  if (!architect) {
    return { title: "Architect Not Found | Trapped Into Architecture" };
  }
  const title = `${architect.name} — Biography, Awards & Famous Buildings | TI2A`;
  const description = architect.biography.slice(0, 158);

  return {
    title,
    description,
    alternates: {
      canonical: `https://trappedintoarchitecture.com/resources/architects/${architect.slug}`,
    },
    openGraph: {
      title,
      description,
      type: "profile",
      images: architect.photo ? [{ url: architect.photo }] : undefined,
    },
  };
}

export default async function ResourceArchitectDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { architect, relatedArchitects } = await fetchArchitectBySlug(slug);
  if (!architect) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: architect.name,
    jobTitle: "Architect",
    nationality: architect.nationality || undefined,
    description: architect.biography,
    image: architect.photo
      ? architect.photo.startsWith("http")
        ? architect.photo
        : `https://trappedintoarchitecture.com${architect.photo}`
      : undefined,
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
            <Link href="/resources/architects" className="hover:text-black">Architects</Link>
            <span>/</span>
            <span className="text-slate-950 truncate">{architect.name}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              <article className="bg-white rounded-3xl border border-slate-300 overflow-hidden shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-12">
                  <div className="md:col-span-5 bg-slate-950 relative min-h-[260px] flex items-center justify-center">
                    {architect.photo ? (
                      <img
                        src={architect.photo}
                        alt={architect.name}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <User size={56} className="text-slate-500" />
                    )}
                  </div>

                  <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap mb-2.5">
                        {architect.pritzkerYear && (
                          <Link
                            href="/resources/awards/pritzker-prize"
                            className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300 px-2.5 py-1 rounded-full"
                          >
                            Pritzker Laureate ({architect.pritzkerYear})
                          </Link>
                        )}
                        <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-900 border border-emerald-300 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                          <CheckCircle2 size={11} /> Verified Profile
                        </span>
                      </div>

                      <h1 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight mb-4">
                        {architect.name}
                      </h1>

                      <dl className="space-y-2.5 text-sm">
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-300">
                          <dt className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                            <Globe2 size={11} /> Nationality
                          </dt>
                          <dd className="text-xs font-bold text-slate-950 mt-0.5">
                            {architect.nationality || "International"}
                          </dd>
                        </div>

                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-300">
                          <dt className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                            <Compass size={11} /> Architectural Styles
                          </dt>
                          <dd className="text-xs font-bold text-slate-950 mt-0.5">
                            {architect.styles.join(" • ") || "Modern & Contemporary"}
                          </dd>
                        </div>

                        {architect.awards.length > 0 && (
                          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-300">
                            <dt className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                              <Award size={11} /> Major Honors
                            </dt>
                            <dd className="text-xs font-bold text-slate-950 mt-1 flex flex-wrap gap-1.5">
                              {architect.awards.map((aw) => {
                                const hub = MAJOR_AWARDS.find((m) => m.matchPattern.test(aw));
                                return hub ? (
                                  <Link
                                    key={aw}
                                    href={`/resources/awards/${hub.slug}`}
                                    className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100"
                                  >
                                    {aw}
                                  </Link>
                                ) : (
                                  <span
                                    key={aw}
                                    className="px-2 py-0.5 rounded-full bg-white border border-slate-200"
                                  >
                                    {aw}
                                  </span>
                                );
                              })}
                            </dd>
                          </div>
                        )}
                      </dl>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap gap-2">
                      <Link
                        href="/quizzes/master-architects-who-designed-it"
                        className="flex-1 text-center px-4 py-2.5 rounded-xl bg-black hover:bg-slate-800 text-white text-xs font-black transition inline-flex items-center justify-center gap-1.5"
                      >
                        <Trophy size={14} className="text-amber-400" />
                        Master Architects Quiz
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Biography & Works */}
                <div className="p-6 sm:p-8 border-t border-slate-200 space-y-7 bg-white">
                  <section>
                    <h2 className="text-base sm:text-lg font-black text-slate-950 mb-2.5 flex items-center gap-2 border-b border-slate-200 pb-2">
                      <BookOpen size={18} className="text-amber-600 shrink-0" />
                      1. Biography &amp; Design Legacy
                    </h2>
                    <p className="text-sm text-slate-800 leading-relaxed">{architect.biography}</p>
                  </section>

                  <section>
                    <h2 className="text-base sm:text-lg font-black text-slate-950 mb-3 flex items-center gap-2 border-b border-slate-200 pb-2">
                      <Building2 size={18} className="text-blue-700 shrink-0" />
                      2. Iconic Landmarks in TI2A Catalog ({architect.projects.length})
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {architect.projects.map((proj) => (
                        <Link
                          key={proj.slug}
                          href={`/resources/landmarks/${proj.slug}`}
                          className="rounded-2xl border border-slate-200 overflow-hidden hover:border-amber-500 hover:shadow-sm transition bg-slate-50 flex flex-col"
                        >
                          {proj.buildingPhoto && (
                            <img
                              src={proj.buildingPhoto}
                              alt={proj.name}
                              className="w-full h-36 object-cover"
                            />
                          )}
                          <div className="p-3.5">
                            <p className="text-sm font-black text-slate-950">{proj.name}</p>
                            <p className="text-xs text-slate-600 mt-0.5">
                              {[proj.city, proj.country].filter(Boolean).join(", ")}
                              {proj.openedYear ? ` • ${proj.openedYear}` : ""}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </section>

                  <ReferencesSection references={architect.references} />
                </div>
              </article>

              {relatedArchitects.length > 0 && (
                <section className="bg-white rounded-3xl border border-slate-300 p-6">
                  <h2 className="text-base font-black text-slate-950 mb-3">
                    Related Master Architects
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {relatedArchitects.map((rel) => (
                      <Link
                        key={rel.slug}
                        href={`/resources/architects/${rel.slug}`}
                        className="p-3 rounded-xl border border-slate-200 hover:border-amber-500 transition flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-black text-slate-950 truncate">{rel.name}</p>
                          <p className="text-[11px] text-slate-600 truncate">
                            {rel.nationality || "Architect"}
                          </p>
                        </div>
                        <ArrowRight size={14} className="text-slate-400 shrink-0" />
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </div>

            <div className="lg:col-span-4 lg:sticky lg:top-20">
              <ResourcesSidebar relatedLandmarks={architect.projects} />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
