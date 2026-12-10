import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import LandmarksCatalogClient from "@/components/landmarks/LandmarksCatalogClient";
import ResourcesSidebar from "@/components/landmarks/ResourcesSidebar";
import { fetchAllLandmarks } from "@/lib/landmarks";
import { BookOpen, Trophy, ArrowRight } from "lucide-react";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "60+ Iconic Architecture Landmarks & Study Guides (NATA / GATE) | Trapped Into Architecture",
  description:
    "Explore 60+ iconic Indian and world architecture buildings with architects, styles, construction years, and NATA / GATE study notes. Test yourself in visual quizzes!",
  alternates: {
    canonical: "https://trappedintoarchitecture.com/resources/landmarks",
  },
};

export default async function ResourcesLandmarksPage() {
  const landmarks = await fetchAllLandmarks();

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#f3f5f8] text-slate-900 pt-[68px] pb-14">
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300 px-3 py-1 rounded-full mb-2.5">
                <BookOpen size={12} /> Resources &bull; NATA, GATE &amp; Architectural Recall
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-950 tracking-tight">
                Iconic Architecture Landmarks &amp; Study Guides
              </h1>
              <p className="text-xs sm:text-sm text-slate-700 font-medium mt-1.5 max-w-2xl">
                Browse {landmarks.length}+ curated Indian and global architectural masterworks with verified architects, design movements, years, and key tectonic notes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/quizzes/daily-quiz"
                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-xs transition"
              >
                <Trophy size={15} /> Play Weekly Challenge
              </Link>
              <Link
                href="/quizzes"
                className="px-4 py-2.5 rounded-xl bg-black hover:bg-slate-800 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-xs transition"
              >
                All 7 Quizzes <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8">
              <LandmarksCatalogClient landmarks={landmarks} />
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
