import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ResourcesSidebar from "@/components/landmarks/ResourcesSidebar";
import ServiceRequestForm from "@/components/services/ServiceRequestForm";

export const metadata: Metadata = {
  title: "Architecture Portfolio & Resume Review | Trapped Into Architecture",
  description:
    "Get structured evaluation of your architecture portfolio, drawing clarity, layout hierarchy, and architectural CV from experienced practitioners before applying to top firms or Masters programs.",
  alternates: {
    canonical: "https://trappedintoarchitecture.com/services/portfolio-review",
  },
  openGraph: {
    title: "Architecture Portfolio & Resume Review | TI2A",
    description:
      "Structured portfolio and architectural resume review for internships, studio jobs, and M.Arch applications.",
    url: "https://trappedintoarchitecture.com/services/portfolio-review",
    type: "website",
  },
};

export default function PortfolioReviewPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Architecture Portfolio & Resume Review — Trapped Into Architecture",
    provider: {
      "@type": "Organization",
      name: "Trapped Into Architecture (TI2A)",
      url: "https://trappedintoarchitecture.com",
    },
    areaServed: "India",
    serviceType: "Architecture Portfolio & Resume Evaluation",
    url: "https://trappedintoarchitecture.com/services/portfolio-review",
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
            <Link href="/services" className="hover:text-black">Services</Link>
            <span>/</span>
            <span className="text-slate-950">Architecture Portfolio &amp; Resume Review</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              <article className="bg-white rounded-3xl border border-slate-300 overflow-hidden shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-12">
                  <div className="md:col-span-5 bg-slate-950 min-h-[240px]">
                    <img
                      src="/quizzes/the-oculus-wtc.jpg"
                      alt="Architecture Portfolio and Resume Review"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
                    <div className="flex items-center gap-2 flex-wrap mb-2.5">
                      <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300 px-2.5 py-1 rounded-full">
                        Portfolio &amp; CV Service
                      </span>
                      <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-900 border border-emerald-300 px-2.5 py-1 rounded-full">
                        48-Hour Review
                      </span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">
                      Architecture Portfolio &amp; Resume Review
                    </h1>
                    <p className="text-sm text-slate-700 mt-2 leading-relaxed">
                      Structured evaluation of your architectural portfolio, drawing clarity, layout hierarchy, and CV by experienced practitioners before you apply to top firms or Masters programs.
                    </p>
                  </div>
                </div>

                <div className="p-6 sm:p-8 border-t border-slate-200 space-y-7">
                  <section>
                    <h2 className="text-base sm:text-lg font-black text-slate-950 mb-3 border-b border-slate-200 pb-2">
                      1. Review Evaluation Areas
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                        <p className="font-black text-slate-950">Layout &amp; Visual Hierarchy</p>
                        <p className="text-slate-600 mt-1">Typography, grid alignment, project sequencing, and first-impression flow.</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                        <p className="font-black text-slate-950">Drawings &amp; Technical Clarity</p>
                        <p className="text-slate-600 mt-1">Plans, sections, diagrams, lineweights, and render presentation balance.</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                        <p className="font-black text-slate-950">1-Page Architecture CV</p>
                        <p className="text-slate-600 mt-1">Experience framing, software proficiency presentation, and clarity.</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                        <p className="font-black text-slate-950">Role &amp; Studio Targeting</p>
                        <p className="text-slate-600 mt-1">Tailoring project selection for internships, design studios, or M.Arch.</p>
                      </div>
                    </div>
                  </section>

                  <ServiceRequestForm
                    title="2. Submit Portfolio for Review"
                    submitLabel="Book Portfolio Review"
                    subjectPrefix="Portfolio & Resume Review"
                    selectLabel="Applying For"
                    selectOptions={[
                      "Architectural Internship",
                      "Junior / Mid-Level Architect Role",
                      "M.Arch / International Masters Admissions",
                    ]}
                    extraFieldLabel="Portfolio Link"
                    extraFieldPlaceholder="Portfolio Link (Google Drive, Issuu, Behance, or Website)"
                    messagePlaceholder="Target studios/universities or specific areas you want feedback on..."
                  />
                </div>
              </article>
            </div>

            <div className="lg:col-span-4 lg:sticky lg:top-20">
              <ResourcesSidebar />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
