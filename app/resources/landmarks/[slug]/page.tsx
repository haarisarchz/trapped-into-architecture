import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { fetchAllLandmarks, fetchLandmarkBySlug, slugifyLandmark } from "@/lib/landmarks";
import { LANDMARK_VERIFIED_DATA } from "@/lib/landmarkVerifiedData";
import { getLandmarkReferences } from "@/lib/resourcesHub";
import ResourcesSidebar from "@/components/landmarks/ResourcesSidebar";
import ReferencesSection from "@/components/resources/ReferencesSection";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  Compass,
  Layers,
  MapPin,
  Ruler,
  Trophy,
  User,
} from "lucide-react";

export const revalidate = 3600;

export async function generateStaticParams() {
  const all = await fetchAllLandmarks();
  return all.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { landmark } = await fetchLandmarkBySlug(slug);
  if (!landmark) {
    return { title: "Landmark Not Found | Trapped Into Architecture" };
  }

  const verified = LANDMARK_VERIFIED_DATA[landmark.slug];
  const location = [landmark.city, landmark.country].filter(Boolean).join(", ");
  const title = `${landmark.name} — Architect (${landmark.architect}), Style, Plan & Facts | TI2A`;
  const description =
    verified?.overview?.slice(0, 158) ||
    `${landmark.name} in ${location || "world architecture"} designed by ${landmark.architect}${landmark.openedYear ? ` (${landmark.openedYear})` : ""}. Style: ${landmark.style}.`;

  return {
    title,
    description,
    alternates: {
      canonical: `https://trappedintoarchitecture.com/resources/landmarks/${landmark.slug}`,
    },
    openGraph: {
      title,
      description,
      type: "article",
      images: landmark.buildingPhoto ? [{ url: landmark.buildingPhoto }] : undefined,
    },
  };
}

export default async function ResourceLandmarkDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { landmark, related } = await fetchLandmarkBySlug(slug);

  if (!landmark) {
    notFound();
  }

  const verified = LANDMARK_VERIFIED_DATA[landmark.slug];
  const location = [landmark.city, landmark.stateRegion, landmark.country].filter(Boolean).join(", ");
  const overviewText =
    verified?.overview ||
    `${landmark.name} is an iconic work of ${landmark.style} located in ${location || "world architecture"}, designed by ${landmark.architect}${landmark.openedYear ? ` and completed in ${landmark.openedYear}` : ""}.`;
  const spatialPoints = verified?.spatialPoints?.length ? verified.spatialPoints : landmark.facts;
  const drawings = verified?.drawings;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LandmarksOrHistoricalBuildings",
    name: landmark.name,
    description: overviewText,
    architect: {
      "@type": "Person",
      name: landmark.architect,
    },
    address: {
      "@type": "PostalAddress",
      addressLocality: landmark.city || undefined,
      addressRegion: landmark.stateRegion || undefined,
      addressCountry: landmark.country || undefined,
    },
    image: landmark.buildingPhoto
      ? `https://trappedintoarchitecture.com${landmark.buildingPhoto}`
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
          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-4 flex-wrap">
            <Link href="/" className="hover:text-black">Home</Link>
            <span>/</span>
            <Link href="/resources" className="hover:text-black">Resources</Link>
            <span>/</span>
            <Link href="/resources/landmarks" className="hover:text-black">Architecture Landmarks</Link>
            <span>/</span>
            <span className="text-slate-950 truncate">{landmark.name}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8">
              {/* HERO & QUICK FACTS SUMMARY CARD */}
          <article className="bg-white rounded-3xl border border-slate-300 overflow-hidden shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="md:col-span-6 bg-slate-950 relative min-h-[280px] sm:min-h-[340px]">
                {landmark.buildingPhoto ? (
                  <img
                    src={landmark.buildingPhoto}
                    alt={`${landmark.name} designed by ${landmark.architect}`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-500">
                    <Building2 size={48} />
                  </div>
                )}
              </div>

              <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-2.5">
                    <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300 px-2.5 py-1 rounded-full">
                      {landmark.style}
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-900 border border-emerald-300 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                      <CheckCircle2 size={11} /> Verified Study Guide
                    </span>
                  </div>

                  <h1 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight leading-tight mb-4">
                    {landmark.name}
                  </h1>

                  <dl className="space-y-3 text-sm">
                    <Link
                      href={`/resources/architects/${landmark.architectSlug}`}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-300 hover:border-amber-500 transition group"
                    >
                      {landmark.architectPhoto ? (
                        <img
                          src={landmark.architectPhoto}
                          alt={landmark.architect}
                          className="w-10 h-10 rounded-full object-cover border border-slate-300 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center shrink-0">
                          <User size={18} className="text-slate-700" />
                        </div>
                      )}
                      <div>
                        <dt className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                          Architect / Studio (View Profile →)
                        </dt>
                        <dd className="font-black text-slate-950 group-hover:text-amber-700">
                          {landmark.architect}
                        </dd>
                      </div>
                    </Link>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-300">
                        <dt className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                          <MapPin size={11} /> Location
                        </dt>
                        <dd className="text-xs font-bold text-slate-950 mt-0.5">
                          {location || "Landmark"}
                        </dd>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-300">
                        <dt className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                          <Calendar size={11} /> Year Built / Opened
                        </dt>
                        <dd className="text-xs font-bold text-slate-950 mt-0.5">
                          {landmark.openedYear || "Modern Era"}
                        </dd>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-300">
                      <dt className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                        <Compass size={11} /> Architectural Style
                      </dt>
                      <dd className="text-xs font-bold text-slate-950 mt-0.5">{landmark.style}</dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap gap-2">
                  <Link
                    href="/quizzes/iconic-world-landmarks-guess-the-building"
                    className="flex-1 text-center px-4 py-2.5 rounded-xl bg-black hover:bg-slate-800 text-white text-xs font-black transition inline-flex items-center justify-center gap-1.5"
                  >
                    <Trophy size={14} className="text-amber-400" />
                    Test Yourself in Quiz
                  </Link>
                  <Link
                    href="/quizzes/daily-quiz"
                    className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-black transition inline-flex items-center justify-center gap-1"
                  >
                    🏆 Weekly Challenge
                  </Link>
                </div>
              </div>
            </div>

            {/* POINT-BY-POINT STRUCTURED SECTIONS WITH SUBHEADINGS */}
            <div className="p-6 sm:p-8 border-t border-slate-200 space-y-7 bg-white">
              <section>
                <h2 className="text-base sm:text-lg font-black text-slate-950 mb-2.5 flex items-center gap-2 border-b border-slate-200 pb-2">
                  <BookOpen size={18} className="text-amber-600 shrink-0" />
                  1. Overview &amp; Historical Context
                </h2>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {overviewText}
                </p>
              </section>

              <section>
                <h2 className="text-base sm:text-lg font-black text-slate-950 mb-3 flex items-center gap-2 border-b border-slate-200 pb-2">
                  <Layers size={18} className="text-blue-700 shrink-0" />
                  2. Architectural Concept &amp; Spatial Features
                </h2>
                {spatialPoints.length > 0 ? (
                  <ul className="space-y-2.5">
                    {spatialPoints.map((fact, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200 text-sm text-slate-900 leading-relaxed"
                      >
                        <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span>{fact}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-800">
                    Celebrated example of {landmark.style} crafted by {landmark.architect}.
                  </p>
                )}
              </section>

              <section>
                <h2 className="text-base sm:text-lg font-black text-slate-950 mb-3 flex items-center gap-2 border-b border-slate-200 pb-2">
                  <CheckCircle2 size={18} className="text-emerald-700 shrink-0" />
                  3. NATA &amp; GATE Quick Revision Points
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="font-black text-slate-950 block mb-0.5">• Principal Architect</span>
                    <Link
                      href={`/resources/architects/${landmark.architectSlug}`}
                      className="text-blue-700 hover:underline font-semibold"
                    >
                      {landmark.architect}
                    </Link>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="font-black text-slate-950 block mb-0.5">• City &amp; Country</span>
                    {landmark.country ? (
                      <Link
                        href={`/resources/countries/${slugifyLandmark(landmark.country)}`}
                        className="text-blue-700 hover:underline font-semibold"
                      >
                        {location || landmark.country}
                      </Link>
                    ) : (
                      <span className="text-slate-800">{location || "International"}</span>
                    )}
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="font-black text-slate-950 block mb-0.5">• Architectural Movement</span>
                    <span className="text-slate-800">{landmark.style}</span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="font-black text-slate-950 block mb-0.5">• Completion / Milestone Year</span>
                    <span className="text-slate-800">{landmark.openedYear || "20th / 21st Century"}</span>
                  </div>
                  {landmark.buildingHeight && (
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="font-black text-slate-950 block mb-0.5">• Building Height</span>
                      <span className="text-slate-800">{landmark.buildingHeight}</span>
                    </div>
                  )}
                  {landmark.buildingArea && (
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="font-black text-slate-950 block mb-0.5">• Built-up / Floor Area</span>
                      <span className="text-slate-800">{landmark.buildingArea}</span>
                    </div>
                  )}
                  {landmark.pritzkerPrizeYear && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                      <span className="font-black text-amber-950 block mb-0.5">• Pritzker Prize Honor</span>
                      <Link
                        href="/resources/awards/pritzker-prize"
                        className="text-amber-900 font-bold hover:underline"
                      >
                        Pritzker Laureate ({landmark.pritzkerPrizeYear}) →
                      </Link>
                    </div>
                  )}
                </div>
              </section>

              {drawings && (drawings.plan || drawings.section) && (
                <section>
                  <h2 className="text-base sm:text-lg font-black text-slate-950 mb-3 flex items-center gap-2 border-b border-slate-200 pb-2">
                    <Ruler size={18} className="text-purple-700 shrink-0" />
                    4. Architectural Drawings (Plan &amp; Section)
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {drawings.plan && (
                      <div className="bg-slate-50 rounded-2xl border border-slate-300 p-3">
                        <p className="text-xs font-black text-slate-900 mb-2 uppercase tracking-wider">
                          Floor Plan Study
                        </p>
                        <img
                          src={drawings.plan}
                          alt={`${landmark.name} Floor Plan`}
                          className="w-full h-56 object-contain bg-white rounded-xl border border-slate-200 p-2"
                        />
                      </div>
                    )}
                    {drawings.section && (
                      <div className="bg-slate-50 rounded-2xl border border-slate-300 p-3">
                        <p className="text-xs font-black text-slate-900 mb-2 uppercase tracking-wider">
                          Architectural Section
                        </p>
                        <img
                          src={drawings.section}
                          alt={`${landmark.name} Section`}
                          className="w-full h-56 object-contain bg-white rounded-xl border border-slate-200 p-2"
                        />
                      </div>
                    )}
                  </div>
                </section>
              )}

              <ReferencesSection references={getLandmarkReferences(landmark)} />

              <div className="rounded-2xl bg-slate-950 text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] font-black uppercase tracking-wider text-amber-400 mb-0.5">
                    Ready to Practice?
                  </p>
                  <h3 className="text-sm sm:text-base font-black">
                    Challenge yourself on {landmark.architect} &amp; 60+ Masterworks
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Play visual recall quizzes, compare COA colleges, or explore the NATA syllabus.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Link
                    href="/quizzes/master-architects-who-designed-it"
                    className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-black inline-flex items-center gap-1"
                  >
                    Master Architects Quiz <ArrowRight size={13} />
                  </Link>
                  <Link
                    href="/exams/nata"
                    className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold"
                  >
                    NATA Guide
                  </Link>
                </div>
              </div>
            </div>
          </article>

          {related.length > 0 && (
            <section className="mt-8">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-black text-slate-950">
                  Related Architecture Masterworks
                </h2>
                <Link
                  href="/resources/landmarks"
                  className="text-xs font-bold text-slate-800 hover:text-black inline-flex items-center gap-1"
                >
                  <ArrowLeft size={13} /> All Landmarks
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {related.map((rel) => (
                  <Link
                    key={rel.id}
                    href={`/resources/landmarks/${rel.slug}`}
                    className="bg-white rounded-2xl border border-slate-300 hover:border-black p-3.5 flex items-center gap-3 transition group"
                  >
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                      {rel.buildingPhoto ? (
                        <img
                          src={rel.buildingPhoto}
                          alt={rel.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-black text-slate-950 truncate">
                        {rel.name}
                      </h3>
                      <p className="text-[11px] font-semibold text-slate-700 truncate">
                        {rel.architect}
                      </p>
                      <p className="text-[10px] text-slate-600 truncate">
                        {[rel.city, rel.country].filter(Boolean).join(", ")}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
            </div>

            {/* RIGHT SIDEBAR: QUIZZES, 3 SIMILAR GUIDES & WEBSITE SECTIONS */}
            <div className="lg:col-span-4 lg:sticky lg:top-20">
              <ResourcesSidebar currentLandmarkName={landmark.name} relatedLandmarks={related} />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
