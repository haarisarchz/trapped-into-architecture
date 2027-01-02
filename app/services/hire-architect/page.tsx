import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ResourcesSidebar from "@/components/landmarks/ResourcesSidebar";
import ServiceRequestForm from "@/components/services/ServiceRequestForm";

export const metadata: Metadata = {
  title: "Hire an Architect | Trapped Into Architecture (TI2A)",
  description:
    "Hire an architect through Trapped Into Architecture for residential floor plans, 3D elevations, interiors, and municipal working drawings — managed end-to-end by TI2A.",
  alternates: {
    canonical: "https://trappedintoarchitecture.com/services/hire-architect",
  },
  openGraph: {
    title: "Hire an Architect Through TI2A",
    description:
      "End-to-end architectural planning, 3D visualization, interiors, and working drawings delivered by TI2A's managed team.",
    url: "https://trappedintoarchitecture.com/services/hire-architect",
    type: "website",
  },
};

export default function HireArchitectPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Hire an Architect — Trapped Into Architecture",
    provider: {
      "@type": "Organization",
      name: "Trapped Into Architecture (TI2A)",
      url: "https://trappedintoarchitecture.com",
    },
    areaServed: "India",
    serviceType: "Architectural Planning, 3D Rendering & Working Drawings",
    url: "https://trappedintoarchitecture.com/services/hire-architect",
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
            <span className="text-slate-950">Hire Architect</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              <article className="bg-white rounded-3xl border border-slate-300 overflow-hidden shadow-sm">
                <div className="p-6 sm:p-8 border-b border-slate-200">
                  <div className="flex items-center gap-2 flex-wrap mb-2.5">
                    <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300 px-2.5 py-1 rounded-full">
                      Managed Studio Service
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-900 border border-emerald-300 px-2.5 py-1 rounded-full">
                      End-to-End Delivery by TI2A
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">
                    Hire an Architect Through Trapped Into Architecture
                  </h1>
                  <p className="text-sm text-slate-700 mt-2 leading-relaxed">
                    Share your project brief with TI2A. Our managed architecture team handles concept planning, 3D visualization, interiors, and municipal working drawings from start to finish with single-point accountability.
                  </p>
                </div>

                <div className="p-6 sm:p-8 space-y-7">
                  <section>
                    <h2 className="text-base sm:text-lg font-black text-slate-950 mb-3 border-b border-slate-200 pb-2">
                      1. Scope of Architectural Deliverables
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                        <p className="font-black text-slate-950">Concept &amp; Floor Plans</p>
                        <p className="text-slate-600 mt-1">Residential, villa, and commercial space planning tailored to site and bylaws.</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                        <p className="font-black text-slate-950">3D Elevations &amp; Visualization</p>
                        <p className="text-slate-600 mt-1">Photorealistic exterior and interior views before construction begins.</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                        <p className="font-black text-slate-950">Working &amp; Sanction Drawings</p>
                        <p className="text-slate-600 mt-1">CAD/BIM structural, electrical, plumbing, and approval drawing sets.</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                        <p className="font-black text-slate-950">Interior Design Documentation</p>
                        <p className="text-slate-600 mt-1">Material boards, false ceiling, kitchen, and joinery detail drawings.</p>
                      </div>
                    </div>
                  </section>

                  <section>
                    <h2 className="text-base sm:text-lg font-black text-slate-950 mb-3 border-b border-slate-200 pb-2">
                      2. How TI2A Delivers Your Project
                    </h2>
                    <ol className="space-y-2 text-xs sm:text-sm text-slate-700 list-decimal pl-5">
                      <li><strong>Submit your requirements</strong> in the form below (city, scope, and plot details).</li>
                      <li><strong>TI2A assigns and manages the project internally</strong> under our studio quality standards.</li>
                      <li><strong>Receive final drawings, 3D views, and revisions</strong> directly through TI2A.</li>
                    </ol>
                  </section>

                  <ServiceRequestForm
                    title="3. Submit Project Requirements"
                    submitLabel="Hire Architect"
                    subjectPrefix="Hire Architect"
                    selectLabel="Project Scope"
                    selectOptions={[
                      "Concept & Floor Plans",
                      "3D Renders & Elevations",
                      "Complete Architecture + Interiors",
                      "Working / Municipal Drawings",
                    ]}
                    extraFieldLabel="Project City & State"
                    extraFieldPlaceholder="Project City & State (e.g. Chennai, Tamil Nadu)"
                    messagePlaceholder="Plot dimensions, number of floors, or brief requirements..."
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
