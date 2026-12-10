import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  Compass,
  ExternalLink,
  GraduationCap,
  Trophy,
} from "lucide-react";

export default function ResourcesSidebar({
  currentLandmarkName,
}: {
  currentLandmarkName?: string;
}) {
  const siteLinks = [
    {
      title: "Architecture Jobs & Internships",
      desc: "Browse verified full-time roles & studio internships across India.",
      href: "/jobs",
      cta: "Explore Jobs",
      icon: Briefcase,
    },
    {
      title: "Famous Architecture Studios",
      desc: "Discover 200+ architecture & design practices with active openings.",
      href: "/companies",
      cta: "View Studios",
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
      title: "All Landmark Study Guides",
      desc: "Browse all 60+ Indian & global architecture masterworks.",
      href: "/resources/landmarks",
      cta: "All Landmarks",
      icon: Compass,
    },
  ];

  return (
    <aside className="space-y-4">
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
          Challenge yourself on Today&apos;s 15-Question Daily Quiz or explore all 7 visual quiz categories and national leaderboards.
        </p>
        <div className="space-y-2">
          <Link
            href="/quizzes/daily-quiz"
            className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-black flex items-center justify-center gap-1.5 transition"
          >
            <span>Play Today&apos;s Daily Quiz</span>
            <ArrowRight size={14} />
          </Link>
          <Link
            href="/quizzes"
            className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition border border-white/15"
          >
            <span>Browse All 7 Quizzes</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* 2. Explore Other Website Sections */}
      <div className="bg-white rounded-2xl border border-slate-300 overflow-hidden shadow-xs">
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
          <h3 className="text-xs sm:text-sm font-black text-slate-950 uppercase tracking-wider">
            Explore Trapped Into Architecture
          </h3>
        </div>
        <div className="p-3.5 space-y-2.5">
          {siteLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="block p-3 rounded-xl bg-slate-50 hover:bg-white border border-slate-200 hover:border-slate-400 transition group"
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Icon size={15} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-extrabold text-slate-950 group-hover:text-black truncate">
                        {item.title}
                      </h4>
                      <ArrowRight size={12} className="text-slate-600 group-hover:translate-x-0.5 transition shrink-0" />
                    </div>
                    <p className="text-[11px] text-slate-700 leading-snug mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}

          <a
            href="https://thecosmofolio.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="block p-3 rounded-xl bg-slate-900 hover:bg-black text-white transition"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-extrabold">📐 Portfolio Builder (Cosmofolio)</h4>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Build your architecture portfolio website in minutes.
                </p>
              </div>
              <ExternalLink size={14} className="shrink-0 text-amber-400" />
            </div>
          </a>
        </div>
      </div>
    </aside>
  );
}
