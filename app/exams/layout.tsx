import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Exams & Certifications — NATA, GATE AR, IGBC & LEED | Trapped Into Architecture",
  description:
    "Prepare for NATA, GATE Architecture & Planning (AR), IGBC AP & Associate, and LEED Green Associate & AP with official syllabi, past patterns, and timed mock tests.",
};

export default function ExamsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
