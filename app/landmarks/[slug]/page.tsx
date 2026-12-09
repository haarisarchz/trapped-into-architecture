import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { fetchAllLandmarks, fetchLandmarkBySlug } from "@/lib/landmarks";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  Compass,
  MapPin,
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

  const location = [landmark.city, landmark.country].filter(Boolean).join(", ");
  const title = `${landmark.name} — Architect (${landmark.architect}), Style & Facts | TI2A`;
  const description = `${landmark.name} in ${location || "world architecture"} designed by ${landmark.architect}${landmark.openedYear ? ` (${landmark.openedYear})` : ""}. Style: ${landmark.style}. Study key architectural facts and test yourself on Trapped Into Architecture.`;

  return {
    title,
    description,
    alternates: {
      canonical: `https://trappedintoarchitecture.com/landmarks/${landmark.slug}`,
    },
    openGraph: {
      title,
      description,
      type: "article",
      images: landmark.buildingPhoto ? [{ url: landmark.buildingPhoto }] : undefined,
    },
  };
}

export default async function LandmarkDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { landmark, related } = await fetchLandmarkBySlug(slug);

  if (!landmark) {
    notFound();
  }

  const location = [landmark.city, landmark.stateRegion, landmark.country].filter(Boolean).join(", ");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LandmarksOrHistoricalBuildings",
    name: landmark.name,
    description: landmark.facts.join(" "),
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

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-xs font-bold text-slate-600 mb-4 flex-wrap">
            <Link href="/" className="hover:text-black">Home</Link>
            <span>/</span>
            <Link href="/landmarks" className="hover:text-black">Architecture Landmarks</Link>
            <span>/</span>
            <span className="text-slate-950 truncate">{landmark.name}</span>
          </nav>

          {/* Main Study Card */}
          <article className="bg-white rounded-3xl border border-slate-300 overflow-hidden shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-12">
              {/* Building Photo */}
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

              {/* Key Facts */}
              <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-2.5">
                    <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300 px-2.5 py-1 rounded-full">
                      {landmark.style}
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-800 border border-slate-300 px-2.5 py-1 rounded-full">
                      NATA / GATE Study Note
                    </span>
                  </div>

                  <h1 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight leading-tight mb-4">
                    {landmark.name}
                  </h1>

                  <dl className="space-y-3 text-sm">
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      {landmark.architectPhoto ? (
                        <img
                          src={landmark.architectPhoto}
                          alt={landmark.architect}
                          className="w-10 h-10 rounded-full object-cover border border-slate-300 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center shrink-0">
                          <User size={18} className="text-slate-600" />
                        </div>
                      )}
                      <div>
                        <dt className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                          Architect / Studio
                        </dt>
                        <dd className="font-black text-slate-950">{landmark.architect}</dd>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                        <dt className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                          <MapPin size={11} /> Location
                        </dt>
                        <dd className="text-xs font-bold text-slate-900 mt-0.5">
                          {location || "Landmark"}
                        </dd>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                        <dt className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                          <Calendar size={11} /> Opened / Built
                        </dt>
                        <dd className="text-xs font-bold text-slate-900 mt-0.5">
                          {landmark.openedYear || "Modern Era"}
                        </dd>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <dt className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                        <Compass size={11} /> Architectural Movement / Style
                      </dt>
                      <dd className="text-xs font-bold text-slate-900 mt-0.5">{landmark.style}</dd>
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
                    ⚡ Daily Quiz
                  </Link>
                </div>
              </div>
            </div>

            {/* Key Architectural Facts & Study Notes */}
            <div className="p-6 sm:p-8 border-t border-slate-200 bg-slate-50/70">
              <h2 className="text-base sm:text-lg font-black text-slate-950 mb-3 flex items-center gap-2">
                <BookOpen size={18} className="text-amber-600" />
                Key Architectural Features &amp; Exam Notes
              </h2>
              {landmark.facts.length > 0 ? (
                <ul className="space-y-2.5">
                  {landmark.facts.map((fact, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 text-sm text-slate-800 leading-relaxed"
                    >
                      <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{fact}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-700">
                  {landmark.name} is a landmark work of {landmark.style} designed by {landmark.architect}
                  {location ? ` in ${location}` : ""}.
                </p>
              )}

              {/* Quiz & NATA Funnel Banner */}
              <div className="mt-6 rounded-2xl bg-slate-950 text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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

          {/* Related Landmarks */}
          {related.length > 0 && (
            <section className="mt-8">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-black text-slate-950">
                  Related Architecture Masterworks
                </h2>
                <Link
                  href="/landmarks"
                  className="text-xs font-bold text-slate-800 hover:text-black inline-flex items-center gap-1"
                >
                  <ArrowLeft size={13} /> All Landmarks
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {related.map((rel) => (
                  <Link
                    key={rel.id}
                    href={`/landmarks/${rel.slug}`}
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
                      <p className="text-[10px] text-slate-500 truncate">
                        {[rel.city, rel.country].filter(Boolean).join(", ")}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
