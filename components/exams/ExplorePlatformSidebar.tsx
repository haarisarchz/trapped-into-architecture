"use client";

import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Building2,
  GraduationCap,
  HelpCircle,
  Landmark,
  Newspaper,
  School,
} from "lucide-react";

export const PLATFORM_LINKS = [
  {
    href: "/jobs",
    title: "Architecture Jobs",
    cta: "Browse Jobs",
    description:
      "Explore verified full-time, contract, and remote openings at leading architecture, interior, and urban design studios.",
    icon: Briefcase,
  },
  {
    href: "/internships",
    title: "Studio Internships",
    cta: "Browse Internships",
    description:
      "Kickstart your portfolio with hands-on practical training opportunities curated for B.Arch and M.Arch students.",
    icon: GraduationCap,
  },
  {
    href: "/companies",
    title: "Design Firms & Companies",
    cta: "Explore Studios",
    description:
      "Discover architecture practices, multidisciplinary firms, studio profiles, and project portfolios across India.",
    icon: Building2,
  },
  {
    href: "/institutions",
    title: "Architecture Institutions",
    cta: "Explore Colleges",
    description:
      "Compare recognized architecture colleges, annual intake capacity, locations, and NIRF rankings.",
    icon: School,
  },
  {
    href: "/quizzes",
    title: "Architecture Quizzes",
    cta: "Play Quizzes",
    description:
      "Test your architectural eye with weekly visual challenges on Pritzker laureates, history, and design concepts.",
    icon: HelpCircle,
  },
  {
    href: "/news-feed",
    title: "Architecture News Feed",
    cta: "Read Feed",
    description:
      "Stay updated with design competitions, studio spotlights, hiring announcements, and community insights.",
    icon: Newspaper,
  },
  {
    href: "/resources/landmarks",
    title: "Architectural Landmarks",
    cta: "Study Landmarks",
    description:
      "Browse an illustrated reference library of iconic buildings, structural systems, and master architects.",
    icon: Landmark,
  },
];

export default function ExplorePlatformSidebar({
  stickyClass = "lg:sticky lg:top-6",
}: {
  stickyClass?: string;
}) {
  return (
    <aside className={`${stickyClass} space-y-5`}>
      <div className="bg-white rounded-2xl border border-slate-300 overflow-hidden shadow-xs">
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-3">
          <h3 className="text-xs sm:text-sm font-black text-slate-950 uppercase tracking-wider">
            Explore Trapped Into Architecture
          </h3>
        </div>
        <div className="p-4 space-y-3">
          {PLATFORM_LINKS.map((item) => {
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
                      {item.description}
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
