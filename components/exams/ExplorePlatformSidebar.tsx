"use client";

import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Building2,
  Compass,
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
    cta: "Browse Roles",
    description:
      "Explore verified full-time, contract, and remote openings at leading architecture, interior, and urban design studios.",
    icon: Briefcase,
    accent: "text-indigo-700 bg-indigo-50 border-indigo-200",
  },
  {
    href: "/internships",
    title: "Studio Internships",
    cta: "Find Training",
    description:
      "Kickstart your portfolio with hands-on practical training opportunities curated for B.Arch and M.Arch students.",
    icon: GraduationCap,
    accent: "text-amber-700 bg-amber-50 border-amber-200",
  },
  {
    href: "/companies",
    title: "Design Firms & Companies",
    cta: "Explore Studios",
    description:
      "Discover architecture practices, multidisciplinary firms, studio profiles, and project portfolios across India.",
    icon: Building2,
    accent: "text-sky-700 bg-sky-50 border-sky-200",
  },
  {
    href: "/institutions",
    title: "Architecture Institutions",
    cta: "Compare Colleges",
    description:
      "Compare recognized architecture colleges, annual intake capacity, locations, and NIRF rankings.",
    icon: School,
    accent: "text-violet-700 bg-violet-50 border-violet-200",
  },
  {
    href: "/quizzes",
    title: "Architecture Quizzes",
    cta: "Play Quizzes",
    description:
      "Test your architectural eye with weekly visual challenges on Pritzker laureates, history, and design concepts.",
    icon: HelpCircle,
    accent: "text-emerald-700 bg-emerald-50 border-emerald-200",
  },
  {
    href: "/news-feed",
    title: "Architecture News Feed",
    cta: "Read Updates",
    description:
      "Stay updated with design competitions, studio spotlights, hiring announcements, and community insights.",
    icon: Newspaper,
    accent: "text-rose-700 bg-rose-50 border-rose-200",
  },
  {
    href: "/resources/landmarks",
    title: "Architectural Landmarks",
    cta: "Study Icons",
    description:
      "Browse an illustrated reference library of iconic buildings, structural systems, and master architects.",
    icon: Landmark,
    accent: "text-teal-700 bg-teal-50 border-teal-200",
  },
];

export default function ExplorePlatformSidebar({
  stickyClass = "lg:sticky lg:top-6",
}: {
  stickyClass?: string;
}) {
  return (
    <aside className={`${stickyClass} space-y-4`}>
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs">
        <div className="px-5 py-4 bg-zinc-950 text-white flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-zinc-400 flex items-center gap-1.5">
              <Compass size={12} className="text-amber-400" />
              More on Trapped Into Architecture
            </div>
            <h2 className="text-base font-black tracking-tight mt-0.5">
              Explore Our Platform
            </h2>
          </div>
          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-white/10 text-zinc-200">
            7 Hubs
          </span>
        </div>

        <div className="divide-y divide-gray-100">
          {PLATFORM_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group block px-4 py-3.5 hover:bg-zinc-50/90 transition"
              >
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-xl border shrink-0 mt-0.5 ${item.accent}`}>
                    <Icon size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-gray-900 group-hover:underline">
                        {item.title}
                      </span>
                      <ArrowRight
                        size={13}
                        className="text-gray-400 group-hover:text-black group-hover:translate-x-0.5 transition shrink-0"
                      />
                    </div>
                    <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
