import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { ArrowRight, Award, BookOpen, Building2, GraduationCap, Trophy, User } from "lucide-react";

export const metadata: Metadata = {
  title: "Architecture Resources & Study Library | Trapped Into Architecture",
  description:
    "Explore curated architecture study resources: 60+ iconic landmark guides, floor plans & sections, NATA preparation, COA college comparisons, and visual quizzes.",
  alternates: {
    canonical: "https://trappedintoarchitecture.com/resources",
  },
};

export default function ResourcesHubPage() {
  const resourceCards = [
    {
      title: "Architecture Landmarks & Study Guides",
      badge: "60+ Masterworks",
      desc: "Point-by-point architectural guides for iconic Indian & world buildings with architects, movements, years, and floor plans/sections.",
      href: "/resources/landmarks",
      cta: "Explore 60+ Landmarks",
      icon: Building2,
      highlight: true,
    },
    {
      title: "Master Architects Encyclopedia",
      badge: "39 Architects",
      desc: "Explore biographies, nationalities, design philosophies, awards, and famous buildings of Indian & global architects.",
      href: "/resources/architects",
      cta: "Browse Architects",
      icon: User,
      highlight: false,
    },
    {
      title: "Pritzker Prize & Major Architecture Awards",
      badge: "Awards Hub",
      desc: "Discover Pritzker Prize laureates, RIBA Royal Gold Medal, AIA Gold Medal, and Praemium Imperiale winners and their projects.",
      href: "/resources/awards",
      cta: "Explore Awards",
      icon: Award,
      highlight: false,
    },
    {
      title: "NATA & Architecture Exam Hub",
      badge: "Exam Prep",
      desc: "Complete NATA syllabus, Part A drawing guidance, Part B aptitude prep, dates, and COA qualifying criteria.",
      href: "/exams/nata",
      cta: "Open NATA Guide",
      icon: BookOpen,
      highlight: false,
    },
    {
      title: "Architecture Quizzes & Daily Challenge",
      badge: "7 Quizzes + Daily",
      desc: "Test your visual recall across landmarks, master architects, styles, and geography in Challenge or Practice mode.",
      href: "/quizzes",
      cta: "Play Quizzes",
      icon: Trophy,
      highlight: false,
    },
    {
      title: "COA Architecture Colleges Directory",
      badge: "583+ Colleges",
      desc: "Browse verified B.Arch & M.Arch institutions across India, inspect seat intake, and compare colleges side-by-side.",
      href: "/institutions",
      cta: "Browse Colleges",
      icon: GraduationCap,
      highlight: false,
    },
  ];

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#f3f5f8] text-slate-900 pt-[68px] pb-16">
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300 px-3 py-1 rounded-full mb-3">
              <BookOpen size={12} /> TI2A Learning &amp; Study Hub
            </span>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-950 tracking-tight">
              Architecture Resources
            </h1>
            <p className="text-xs sm:text-sm text-slate-700 font-medium mt-1.5 max-w-2xl">
              Curated study guides, landmark notes, exam prep, and interactive tools for architecture students, NATA/GATE aspirants, and practitioners.
            </p>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-7">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {resourceCards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.href}
                  href={card.href}
                  className={`rounded-2xl p-6 transition group flex flex-col justify-between shadow-xs hover:shadow-md ${
                    card.highlight
                      ? "bg-white border-2 border-slate-900"
                      : "bg-white border border-slate-300 hover:border-slate-500"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                        <Icon size={18} />
                      </div>
                      <span className="text-[11px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300 px-2.5 py-0.5 rounded-full">
                        {card.badge}
                      </span>
                    </div>
                    <h2 className="text-lg font-black text-slate-950 mb-1.5">{card.title}</h2>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed mb-4">
                      {card.desc}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-black text-blue-700 group-hover:text-black">
                    <span>{card.cta}</span>
                    <ArrowRight size={14} className="group-hover:translate-x-0.5 transition" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
