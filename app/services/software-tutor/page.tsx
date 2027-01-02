import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ResourcesSidebar from "@/components/landmarks/ResourcesSidebar";
import ServiceRequestForm from "@/components/services/ServiceRequestForm";
import SoftwareCatalogGrid from "@/components/services/SoftwareCatalogGrid";
import { SOFTWARE_CATEGORIES } from "@/lib/softwareCatalog";

export const metadata: Metadata = {
  title: "Hire a Software Tutor (AutoCAD, Revit, Rhino, Lumion) | TI2A",
  description:
    "Hire a 1-on-1 architecture software tutor through Trapped Into Architecture for AutoCAD 2D/3D, Autodesk Revit, SketchUp, Rhino 3D, Grasshopper, V-Ray, Enscape, Lumion, Photoshop, and MS Office.",
  alternates: {
    canonical: "https://trappedintoarchitecture.com/services/software-tutor",
  },
  openGraph: {
    title: "Hire a 1-on-1 Architecture Software Tutor | TI2A",
    description:
      "Master CAD, BIM, 3D modeling, rendering, and presentation software with a practitioner assigned by TI2A.",
    url: "https://trappedintoarchitecture.com/services/software-tutor",
    type: "website",
  },
};

export default function SoftwareTutorPage() {
  const allSoftwareNames = SOFTWARE_CATEGORIES.flatMap((c) => c.items.map((i) => i.name));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "1-on-1 Architecture Software Tutor — Trapped Into Architecture",
    provider: {
      "@type": "Organization",
      name: "Trapped Into Architecture (TI2A)",
      url: "https://trappedintoarchitecture.com",
    },
    areaServed: "India",
    serviceType: "1-on-1 Architecture CAD, BIM & Visualization Coaching",
    url: "https://trappedintoarchitecture.com/services/software-tutor",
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
            <span className="text-slate-950">Hire a Software Tutor</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              <article className="bg-white rounded-3xl border border-slate-300 overflow-hidden shadow-sm">
                <div className="p-6 sm:p-8 border-b border-slate-200">
                  <div className="flex items-center gap-2 flex-wrap mb-2.5">
                    <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300 px-2.5 py-1 rounded-full">
                      1-on-1 Managed Training
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-800 border border-slate-300 px-2.5 py-1 rounded-full">
                      Tutor Assigned by TI2A
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">
                    Hire a 1-on-1 Architecture Software Tutor
                  </h1>
                  <p className="text-sm text-slate-700 mt-2 leading-relaxed">
                    Select the software you want to learn. TI2A assigns a qualified practitioner, shares their profile with you, and coordinates 1-on-1 live sessions tailored to your studio, thesis, or office goals.
                  </p>
                </div>

                <div className="p-6 sm:p-8 space-y-7">
                  <section>
                    <h2 className="text-base sm:text-lg font-black text-slate-950 mb-3 border-b border-slate-200 pb-2">
                      1. Supported Software by Category
                    </h2>
                    <SoftwareCatalogGrid />
                  </section>

                  <ServiceRequestForm
                    title="2. Request Software Tutor Assignment"
                    submitLabel="Hire a Software Tutor"
                    subjectPrefix="Hire Software Tutor"
                    selectLabel="Software"
                    selectOptions={allSoftwareNames}
                    extraFieldLabel="Goal / Format"
                    extraFieldPlaceholder="Goal (e.g. Doubt clearing, 5-session crash course, Thesis help)"
                    messagePlaceholder="Share your current skill level, preferred timing, or specific topics..."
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
