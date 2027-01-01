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
