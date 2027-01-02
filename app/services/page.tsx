import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ResourcesSidebar from "@/components/landmarks/ResourcesSidebar";
import { ArrowRight, BookOpen, Building2, FileCheck2, Laptop } from "lucide-react";

export const metadata: Metadata = {
  title: "Architecture Services: Hire Architect, Software Tutor & Portfolio Review | TI2A",
  description:
    "Explore managed architectural services by Trapped Into Architecture: Hire an Architect for plans and 3D renders, 1-on-1 Software Tutor, and Portfolio & Resume Review.",
  alternates: {
    canonical: "https://trappedintoarchitecture.com/services",
  },
  openGraph: {
    title: "Architecture Services | Trapped Into Architecture (TI2A)",
    description:
      "Hire an Architect, book 1-on-1 Software Coaching, or get an Architecture Portfolio & Resume Review.",
    url: "https://trappedintoarchitecture.com/services",
    type: "website",
  },
};

export default function ServicesHubPage() {
  const services = [
    {
      title: "Hire an Architect",
      badge: "Managed by TI2A",
      desc: "End-to-end residential floor plans, 3D elevations, interiors, and municipal working drawings delivered by TI2A's managed team.",
      href: "/services/hire-architect",
      cta: "Hire Architect",
      icon: Building2,
    },
    {
      title: "Hire a Software Tutor",
      badge: "1-on-1 Coaching",
      desc: "Master AutoCAD 2D/3D, Autodesk Revit, SketchUp, Rhino 3D, Grasshopper, V-Ray, Enscape, Lumion, Photoshop, and MS Office with a TI2A-assigned practitioner.",
      href: "/services/software-tutor",
      cta: "Hire a Software Tutor",
      icon: Laptop,
    },
    {
      title: "Architecture Portfolio & Resume Review",
      badge: "48-Hour Review",
      desc: "Structured evaluation of your architectural portfolio, drawing clarity, layout hierarchy, and 1-page CV before studio or M.Arch applications.",
      href: "/services/portfolio-review",
      cta: "Book Portfolio Review",
      icon: FileCheck2,
    },
  ];

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#f3f5f8] text-slate-900 pt-[68px] pb-16">
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300 px-3 py-1 rounded-full mb-2.5">
              <BookOpen size={12} /> TI2A Managed Services
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-950 tracking-tight">
              Architecture &amp; Career Services
            </h1>
            <p className="text-xs sm:text-sm text-slate-700 font-medium mt-1.5 max-w-2xl">
              Direct, TI2A-managed architectural design delivery, 1-on-1 software coaching, and portfolio review services.
            </p>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-4">
              {services.map((srv) => {
                const Icon = srv.icon;
                return (
                  <Link
                    key={srv.href}
                    href={srv.href}
                    className="bg-white rounded-3xl border border-slate-300 p-6 hover:border-amber-500 hover:shadow-md transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-900">
                          <Icon size={16} />
                        </span>
                        <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300 px-2.5 py-0.5 rounded-full">
                          {srv.badge}
                        </span>
                      </div>
                      <h2 className="text-lg font-black text-slate-950 group-hover:text-amber-700">
                        {srv.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-xl">
                        {srv.desc}
                      </p>
                    </div>
                    <span className="px-4 py-2.5 rounded-xl bg-black group-hover:bg-slate-800 text-white text-xs font-black inline-flex items-center gap-1.5 shrink-0 self-start sm:self-center">
                      {srv.cta} <ArrowRight size={14} />
                    </span>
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
