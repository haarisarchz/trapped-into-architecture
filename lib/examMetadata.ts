import type { Metadata } from "next";
import { supabase } from "@/lib/supabase";

const FALLBACK_NAMES: Record<string, string> = {
  nata: "NATA (National Aptitude Test in Architecture)",
  gate: "GATE Architecture & Planning (AR)",
  igbc: "IGBC Certifications (AP & AP-Associate)",
  leed: "LEED Certifications (GA & AP Specialties)",
  "jee-paper-2": "JEE Main Paper 2 (B.Arch / B.Plan)",
  "pg-nata": "PG NATA & State PG Architecture",
  "well-ap": "WELL Accredited Professional (AP)",
};

export async function buildExamPageMetadata(
  slug: string,
  sectionTitle: string,
  sectionDesc: string
): Promise<Metadata> {
  let examName = FALLBACK_NAMES[slug] || slug.toUpperCase().replace(/-/g, " ");
  try {
    const { data } = await supabase
      .from("exam_resources")
      .select("title, short_name")
      .eq("slug", slug)
      .maybeSingle();
    if (data?.title) examName = data.title;
  } catch {
    // fallback name
  }

  return {
    title: `${examName} — ${sectionTitle} | Trapped Into Architecture`,
    description: `${examName}: ${sectionDesc}`,
  };
}
