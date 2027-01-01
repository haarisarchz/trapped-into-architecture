import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { normalizeCityName } from "@/utils/locationNormalize";

const DEFAULT_CITIES = [
  "Chennai",
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "New Delhi",
  "Hyderabad",
  "Pune",
  "Kolkata",
  "Ahmedabad",
  "Jaipur",
  "Kochi",
  "Coimbatore",
  "Madurai",
  "Trichy",
  "Dindigul",
  "Chandigarh",
  "Lucknow",
  "Surat",
  "Nagpur",
  "Indore",
  "Bhopal",
  "Thiruvananthapuram",
  "Noida",
  "Gurugram",
  "Dubai",
  "Singapore",
  "London",
  "New York",
];

const DEFAULT_COUNTRIES = [
  "India",
  "United Arab Emirates",
  "United States",
  "United Kingdom",
  "Singapore",
  "Canada",
  "Australia",
  "Germany",
  "Qatar",
  "Saudi Arabia",
];

const DEFAULT_SPECIALIZATIONS = [
  "Urban Design",
  "Landscape Architecture",
  "Sustainable Architecture",
  "Interior Architecture",
  "Architectural Conservation & Heritage",
  "Construction Management",
  "Housing",
  "Digital Architecture",
  "Environmental Planning",
  "Urban & Regional Planning",
];

const DEFAULT_POSITIONS = [
  "Architect",
  "Junior Architect",
  "Senior Architect",
  "Project Architect",
  "Principal Architect",
  "Architectural Intern",
  "Interior Designer",
  "Urban Designer",
  "Landscape Architect",
  "BIM Architect",
  "Assistant Professor",
  "Associate Professor",
  "Professor",
  "Visiting Faculty",
];

function collectUnique(values: (string | null | undefined)[], defaults: string[] = []): string[] {
  const map = new Map<string, string>();

  const add = (raw?: string | null) => {
    const cleaned = String(raw || "").trim().replace(/\s+/g, " ");
    if (!cleaned || cleaned.length < 2) return;
    const key = cleaned.toLowerCase();
    const existing = map.get(key);
    if (!existing) {
      map.set(key, cleaned);
    } else if (
      (existing === existing.toUpperCase() || existing === existing.toLowerCase()) &&
      cleaned !== cleaned.toUpperCase() &&
      cleaned !== cleaned.toLowerCase()
    ) {
      map.set(key, cleaned);
    }
  };

  // Seed canonical defaults first so nice casing wins over all-caps DB entries
  defaults.forEach(add);
  values.forEach(add);

  return Array.from(map.values()).sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" })
  );
}

export async function GET() {
  try {
    const [{ data: edus }, { data: exps }, { data: orgs }] = await Promise.all([
      supabaseAdmin
        .from("profile_educations")
        .select("city, country, specialization, university_name"),
      supabaseAdmin
        .from("profile_experiences")
        .select("city, country, position"),
      supabaseAdmin
        .from("organizations")
        .select("city, state"),
    ]);

    const cities = collectUnique(
      [
        ...(edus || []).map((e: any) => normalizeCityName(e.city)),
        ...(exps || []).map((e: any) => normalizeCityName(e.city)),
        ...(orgs || []).map((o: any) => normalizeCityName(o.city)),
      ],
      DEFAULT_CITIES
    );

    const countries = collectUnique(
      [
        ...(edus || []).map((e: any) => e.country),
        ...(exps || []).map((e: any) => e.country),
      ],
      DEFAULT_COUNTRIES
    );

    const states = collectUnique((orgs || []).map((o: any) => o.state));

    const specializations = collectUnique(
      (edus || []).map((e: any) => e.specialization),
      DEFAULT_SPECIALIZATIONS
    );

    const universities = collectUnique((edus || []).map((e: any) => e.university_name));

    const positions = collectUnique(
      (exps || []).map((e: any) => e.position),
      DEFAULT_POSITIONS
    );

    return NextResponse.json({
      success: true,
      cities,
      countries,
      states,
      specializations,
      universities,
      positions,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load suggestions" },
      { status: 500 }
    );
  }
}
