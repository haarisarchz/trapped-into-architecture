import { supabase } from "@/lib/supabase";

export interface LandmarkItem {
  id: string;
  slug: string;
  name: string;
  displayName: string;
  architect: string;
  architectSlug: string;
  architectPhoto: string;
  buildingPhoto: string;
  city: string;
  stateRegion: string;
  country: string;
  openedYear: number | string | null;
  style: string;
  difficulty: string;
  facts: string[];
  architectNative?: string;
  pritzkerPrizeYear?: string;
  majorAwards?: string;
  buildingHeight?: string;
  buildingArea?: string;
  architectOtherProjects?: string;
}

export function slugifyLandmark(name: string): string {
  return (name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseClueFacts(raw?: string): string[] {
  if (!raw || typeof raw !== "string") return [];
  return raw
    .split(/\r?\n+/)
    .map((line) => line.replace(/^\d+[\).\-\s]+/, "").trim())
    .filter((line) => line.length > 0);
}

export async function fetchAllLandmarks(): Promise<LandmarkItem[]> {
  const { data, error } = await supabase
    .from("architecture_catalog")
    .select("id, data");

  if (error || !data) return [];

  const seenSlugs = new Set<string>();
  const items: LandmarkItem[] = [];

  for (const row of data) {
    const d = (row as any).data || {};
    const baseName = (
      d.base_building_name ||
      (d.building_name ? String(d.building_name).split(",")[0].trim() : "") ||
      (d.display_name ? String(d.display_name).split(",")[0].trim() : "")
    ).trim();

    if (!baseName) continue;

    let slug = slugifyLandmark(baseName);
    if (!slug) continue;
    if (seenSlugs.has(slug)) {
      const countryPart = slugifyLandmark(d.country || "");
      slug = countryPart ? `${slug}-${countryPart}` : `${slug}-${String(row.id).slice(0, 6)}`;
    }
    seenSlugs.add(slug);

    items.push({
      id: row.id,
      slug,
      name: baseName,
      displayName: d.display_name || d.building_name || baseName,
      architect: d.architect || "Master Architect",
      architectSlug: slugifyLandmark(d.architect || "master-architect"),
      architectPhoto: d.architect_photo || "",
      buildingPhoto: d.building_photo || "",
      city: d.city || "",
      stateRegion: d.state_region || "",
      country: d.country || "",
      openedYear: d.opened_year || null,
      style: d.architectural_style || "Modern & Contemporary",
      difficulty: (d.difficulty || "medium").toLowerCase(),
      facts: parseClueFacts(d.puzzle_clues),
      architectNative: d.architect_native || "",
      pritzkerPrizeYear: d.pritzker_prize_year ? String(d.pritzker_prize_year) : "",
      majorAwards: d.major_awards || "",
      buildingHeight: d.building_height || "",
      buildingArea: d.building_area || "",
      architectOtherProjects: d.architect_other_projects || "",
    });
  }

  return items.sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchLandmarkBySlug(slug: string): Promise<{
  landmark: LandmarkItem | null;
  related: LandmarkItem[];
}> {
  const all = await fetchAllLandmarks();
  const landmark = all.find((item) => item.slug === slug) || null;
  if (!landmark) return { landmark: null, related: [] };

  const related = all
    .filter(
      (item) =>
        item.slug !== landmark.slug &&
        (item.architect.toLowerCase() === landmark.architect.toLowerCase() ||
          item.style.toLowerCase() === landmark.style.toLowerCase() ||
          item.country.toLowerCase() === landmark.country.toLowerCase())
    )
    .slice(0, 6);

  return { landmark, related };
}
