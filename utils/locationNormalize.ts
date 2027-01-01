const CITY_TYPO_MAP: Record<string, string> = {
  chennaj: "Chennai",
  cheenai: "Chennai",
  chenai: "Chennai",
  dindugul: "Dindigul",
  dindugal: "Dindigul",
  dindigull: "Dindigul",
  banglore: "Bangalore",
  coimbature: "Coimbatore",
  coimbator: "Coimbatore",
  hydrabad: "Hyderabad",
  hyderbad: "Hyderabad",
  ahmadabad: "Ahmedabad",
  ahemdabad: "Ahmedabad",
  trivandram: "Trivandrum",
  pondichery: "Pondicherry",
};

export function normalizeCityName(raw?: string | null): string {
  const cleaned = String(raw || "").trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  const mapped = CITY_TYPO_MAP[cleaned.toLowerCase()];
  return mapped || cleaned;
}

const PROFESSION_CANONICAL_MAP: Record<string, string[]> = {
  "academician": ["Academician"],
  "academician / faculty": ["Academician"],
  "academician / professor / faculty": ["Academician"],
  "practising architect / principal architect": ["Practising Architect", "Principal Architect"],
  "practicing architect / principal architect": ["Practising Architect", "Principal Architect"],
  "practising architect": ["Practising Architect"],
  "practicing architect": ["Practising Architect"],
  "principal architect / partner": ["Principal Architect"],
  "project architect / senior architect": ["Project Architect"],
  "interior designing studio": ["Interior Designer"],
  "interior designer": ["Interior Designer"],
  "interior architect": ["Interior Designer"],
  "interior architect / designer": ["Interior Designer"],
  "urban designer / planner": ["Urban Designer"],
  "urban designer / urban planner": ["Urban Designer"],
  "bim coordinator / architect": ["BIM Architect"],
  "bim coordinator / computational designer": ["BIM Architect"],
  "architectural visualizer / 3d artist": ["Architectural Visualizer"],
  "conservation / heritage architect": ["Conservation Architect"],
  "research scholar / phd": ["Research Scholar"],
  "research scholar / phd candidate": ["Research Scholar"],
  "visiting faculty / juror": ["Visiting Faculty"],
  "dean / director / hod": ["Dean / HOD"],
  "freelancer": ["Freelance Architect"],
  "freelance architect / consultant": ["Freelance Architect"],
  "undergraduate student": ["Architecture Student"],
};

function toTitleCase(str: string): string {
  return str.replace(/\b\w+/g, (w) => {
    if (w.toUpperCase() === w && w.length <= 4) return w; // keep BIM, HOD, 3D, etc.
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  });
}

export function normalizeProfessions(raw?: string | null): string[] {
  if (!raw) return [];
  const parts = String(raw)
    .split(",")
    .map((x) => x.trim().replace(/\s+/g, " "))
    .filter(Boolean);

  const seen = new Map<string, string>();
  for (const part of parts) {
    const mapped = PROFESSION_CANONICAL_MAP[part.toLowerCase()];
    const items = mapped || [part === part.toLowerCase() ? toTitleCase(part) : part];
    for (const item of items) {
      const key = item.toLowerCase();
      if (!seen.has(key)) seen.set(key, item);
    }
  }
  return Array.from(seen.values());
}
