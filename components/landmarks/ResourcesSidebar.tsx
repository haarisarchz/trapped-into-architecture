import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  Compass,
  GraduationCap,
  Laptop,
  Trophy,
} from "lucide-react";
import type { LandmarkItem } from "@/lib/landmarks";

export default function ResourcesSidebar({
  currentLandmarkName,
  relatedLandmarks = [],
}: {
  currentLandmarkName?: string;
  relatedLandmarks?: LandmarkItem[];
}) {
  const siteLinks = [
    {
      title: "Architecture Jobs",
      desc: "Explore verified full-time architect & designer openings across India.",
      href: "/jobs",
      cta: "Browse Jobs",
      icon: Briefcase,
    },
    {
      title: "Architecture Internships",
      desc: "Find paid studio internships & training opportunities for B.Arch students.",
      href: "/internships",
      cta: "Browse Internships",
      icon: Compass,
    },
    {
      title: "Famous Architecture Studios",
      desc: "Discover 200+ architecture & design practices with active hiring.",
      href: "/companies",
      cta: "Explore Studios",
      icon: Building2,
    },
    {
      title: "COA Colleges & Compare",
      desc: "Inspect 583+ B.Arch & M.Arch colleges, seats, and fees side-by-side.",
      href: "/institutions",
      cta: "Explore Colleges",
      icon: GraduationCap,
    },
    {
      title: "NATA Preparation Hub",
      desc: "Complete syllabus, Part A drawing & Part B aptitude prep guide.",
      href: "/exams/nata",
      cta: "Open NATA Guide",
      icon: BookOpen,
    },
    {
      title: "1-on-1 Software Coaching",
      desc: "Master AutoCAD, Revit, SketchUp, Rhino 3D & Lumion with practitioners.",
      href: "/services/software-tutor",
      cta: "Hire Tutor",
      icon: Laptop,
    },
    {
      title: "Hire an Architect",
      desc: "End-to-end floor plans, 3D renders & working drawings delivered by TI2A.",
      href: "/services/hire-architect",
      cta: "Hire Architect",
      icon: Building2,
    },
    {
      title: "Portfolio & Resume Review",
      desc: "Structured portfolio & CV evaluation before studio or Masters applications.",
      href: "/services/portfolio-review",
      cta: "Book Review",
      icon: BookOpen,
    },
  ];

  const similarThree = relatedLandmarks.slice(0, 3);

  return (
    <aside className="space-y-5">
      {/* 1. Play Quizzes CTA Card */}
      <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-black text-white rounded-2xl border-2 border-amber-400/70 p-5 shadow-md">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[10px] font-black uppercase tracking-wider bg-amber-400 text-black px-2.5 py-0.5 rounded-full">
            ⚡ Test Your Knowledge
          </span>
          <Trophy size={16} className="text-amber-400" />
        </div>
        <h3 className="text-base font-black leading-snug mb-1.5">
          {currentLandmarkName
            ? `Think you know ${currentLandmarkName}?`
            : "Play Architecture Quizzes"}
        </h3>
        <p className="text-xs text-slate-300 leading-relaxed mb-4">
          Challenge yourself on this week&apos;s 15-Question Weekly Challenge or explore all 7 visual quiz categories and national leaderboards.
        </p>
        <div className="space-y-2.5">
          <Link
            href="/quizzes/daily-quiz"
            className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition"
          >
            <span>Play Weekly Challenge</span>
            <ArrowRight size={14} />
          </Link>
          <Link
            href="/quizzes"
            className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition border border-white/15"
          >
            <span>Browse All 7 Quizzes</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* 2. Similar Study Guides (ONLY on individual landmark pages, max 3) */}
      {currentLandmarkName && similarThree.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-300 overflow-hidden shadow-xs">
          <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-black text-slate-950 uppercase tracking-wider">
              Similar Study Guides
            </h3>
            <span className="text-[10px] font-bold bg-amber-100 text-amber-950 px-2 py-0.5 rounded-full">
              Top 3
            </span>
          </div>
          <div className="p-3.5 space-y-2.5">
            {similarThree.map((lm) => (
              <Link
                key={lm.id}
                href={`/resources/landmarks/${lm.slug}`}
                className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 hover:bg-white border border-slate-200 hover:border-black transition group"
              >
                <div className="w-14 h-14 rounded-lg overflow-hidden bg-slate-200 border border-slate-300 shrink-0">
                  {lm.buildingPhoto ? (
                    <img
                      src={lm.buildingPhoto}
                      alt={lm.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs font-black text-slate-950 truncate">{lm.name}</h4>
                  <p className="text-[11px] font-semibold text-slate-700 truncate">{lm.architect}</p>
                  <span className="text-[10px] font-extrabold text-blue-700 inline-flex items-center gap-1 mt-0.5">
                    Read Guide <ArrowRight size={10} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 3. Explore Trapped Into Architecture (Expanded, High-Contrast Buttons) */}
      <div className="bg-white rounded-2xl border border-slate-300 overflow-hidden shadow-xs">
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-3">
          <h3 className="text-xs sm:text-sm font-black text-slate-950 uppercase tracking-wider">
            Explore Trapped Into Architecture
          </h3>
        </div>
        <div className="p-4 space-y-3">
          {siteLinks.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.href}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-300 hover:border-slate-500 transition"
              >
                <div className="flex items-start gap-3 mb-2.5">
                  <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                    <Icon size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs sm:text-sm font-black text-slate-950">
                      {item.title}
                    </h4>
                    <p className="text-xs text-slate-700 leading-snug mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                </div>
                <Link
                  href={item.href}
                  className="w-full py-2 px-3 rounded-lg bg-black hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
                >
                  <span>{item.cta}</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
