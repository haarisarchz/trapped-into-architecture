import { supabase } from "@/lib/supabase";

export const NIRF_YEARS = [2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018] as const;

export interface NirfRankedInstitution {
  rank_number: number;
  ranking_year: number;
  category: string;
  institution_id: string;
  institution_name: string;
  slug: string;
  coa_code: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  affiliated_university: string | null;
  website: string | null;
  establishment_year: number | null;
  latest_intake: number | null;
  latest_academic_year: string | null;
}

export async function fetchNirfRankingsByYear(year: number): Promise<{
  entries: NirfRankedInstitution[];
  stateCounts: Array<{ state: string; count: number }>;
  top4CompareUrl: string;
}> {
  const { data: rankRows, error } = await supabase
    .from("institution_rankings")
    .select(
      `
      rank_number,
      ranking_year,
      category,
      institution_id,
      institutions (
        id,
        institution_name,
        slug,
        coa_code,
        city,
        district,
        state,
        affiliated_university,
        website,
        establishment_year,
        is_active
      )
    `
    )
    .eq("ranking_body", "NIRF")
    .eq("ranking_year", year)
    .order("rank_number", { ascending: true });

  if (error || !rankRows) {
    return { entries: [], stateCounts: [], top4CompareUrl: "/compare-institutions" };
  }

  const instIds = rankRows
    .map((r: any) => r.institution_id)
    .filter(Boolean);

  const latestByInst: Record<string, { intake: number | null; year: string | null }> = {};

  if (instIds.length > 0) {
    const { data: annRows } = await supabase
      .from("institution_annual_records")
      .select("institution_id, approved_intake, academic_year")
      .in("institution_id", instIds)
      .order("academic_year", { ascending: false });

    const currentYear = new Date().getFullYear();
    for (const row of annRows || []) {
      const startYr = parseInt(String(row.academic_year || "").split("-")[0], 10);
      if (!isNaN(startYr) && startYr > currentYear) continue;
      if (!latestByInst[row.institution_id]) {
        latestByInst[row.institution_id] = {
          intake: typeof row.approved_intake === "number" ? row.approved_intake : null,
          year: row.academic_year || null,
        };
      }
    }
  }

  const entries: NirfRankedInstitution[] = rankRows
    .map((r: any) => {
      const inst = Array.isArray(r.institutions) ? r.institutions[0] : r.institutions;
      if (!inst || inst.is_active === false) return null;
      const latest = latestByInst[inst.id];
      return {
        rank_number: r.rank_number,
        ranking_year: r.ranking_year,
        category: r.category || "Architecture",
        institution_id: inst.id,
        institution_name: inst.institution_name,
        slug: inst.slug,
        coa_code: inst.coa_code || null,
        city: inst.city || null,
        district: inst.district || null,
        state: inst.state || null,
        affiliated_university: inst.affiliated_university || null,
        website: inst.website || null,
        establishment_year: inst.establishment_year || null,
        latest_intake: latest?.intake ?? null,
        latest_academic_year: latest?.year ?? null,
      };
    })
    .filter(Boolean) as NirfRankedInstitution[];

  const stateMap = new Map<string, number>();
  for (const e of entries) {
    if (e.state) {
      stateMap.set(e.state, (stateMap.get(e.state) || 0) + 1);
    }
  }
  const stateCounts = Array.from(stateMap.entries())
    .map(([state, count]) => ({ state, count }))
    .sort((a, b) => b.count - a.count);

  const top4Ids = entries.slice(0, 4).map((e) => e.institution_id);
  const top4CompareUrl =
    top4Ids.length > 0
      ? `/compare-institutions?ids=${top4Ids.join(",")}`
      : "/compare-institutions";

  return { entries, stateCounts, top4CompareUrl };
}
