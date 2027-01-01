import { fetchAllLandmarks, LandmarkItem, slugifyLandmark } from "@/lib/landmarks";
import { ARCHITECT_BIO_DATA, ArchitectReference } from "@/lib/architectBioData";
import { LANDMARK_VERIFIED_DATA } from "@/lib/landmarkVerifiedData";

export interface ArchitectProfile {
  slug: string;
  name: string;
  photo: string;
  nationality: string;
  pritzkerYear: string | null;
  awards: string[];
  biography: string;
  styles: string[];
  countries: string[];
  projects: LandmarkItem[];
  references: ArchitectReference[];
}

export interface AwardHubMeta {
  slug: string;
  title: string;
  shortName: string;
  matchPattern: RegExp;
  officialOrg: string;
  officialUrl: string;
  description: string;
  references: ArchitectReference[];
}

export const MAJOR_AWARDS: AwardHubMeta[] = [
  {
    slug: "pritzker-prize",
    title: "Pritzker Architecture Prize Laureates & Iconic Buildings",
    shortName: "Pritzker Architecture Prize",
    matchPattern: /pritzker/i,
    officialOrg: "The Hyatt Foundation",
    officialUrl: "https://www.pritzkerprize.com/laureates",
    description:
      "Often referred to as architecture's highest honor, the Pritzker Architecture Prize recognizes living architects whose built work demonstrates talent, vision, and commitment to humanity and the built environment.",
    references: [
      { label: "The Pritzker Architecture Prize — Official Laureates", url: "https://www.pritzkerprize.com/laureates" },
      { label: "Wikipedia — Pritzker Architecture Prize", url: "https://en.wikipedia.org/wiki/Pritzker_Architecture_Prize" },
      { label: "Wikidata — Pritzker Architecture Prize (Q160602)", url: "https://www.wikidata.org/wiki/Q160602" },
    ],
  },
  {
    slug: "royal-gold-medal",
    title: "RIBA Royal Gold Medal Architects & Masterworks",
    shortName: "Royal Gold Medal",
    matchPattern: /royal gold medal/i,
    officialOrg: "Royal Institute of British Architects (RIBA)",
    officialUrl: "https://www.architecture.com/awards-and-competitions-landing-page/awards/royal-gold-medal",
    description:
      "Awarded annually by the Royal Institute of British Architects on behalf of the British monarch since 1848, the Royal Gold Medal honors an architect or practice whose work has had a significant influence on the advancement of architecture.",
    references: [
      { label: "RIBA — Royal Gold Medal Official Page", url: "https://www.architecture.com/awards-and-competitions-landing-page/awards/royal-gold-medal" },
      { label: "Wikipedia — Royal Gold Medal", url: "https://en.wikipedia.org/wiki/Royal_Gold_Medal" },
    ],
  },
  {
    slug: "aia-gold-medal",
    title: "AIA Gold Medal Architects & Landmarks",
    shortName: "AIA Gold Medal",
    matchPattern: /aia gold medal/i,
    officialOrg: "American Institute of Architects (AIA)",
    officialUrl: "https://www.aia.org/awards/gold-medal",
    description:
      "The AIA Gold Medal is the highest annual honor awarded by the American Institute of Architects, recognizing an individual whose significant body of work has had a lasting influence on the theory and practice of architecture.",
    references: [
      { label: "AIA — Gold Medal Official Page", url: "https://www.aia.org/awards/gold-medal" },
      { label: "Wikipedia — AIA Gold Medal", url: "https://en.wikipedia.org/wiki/AIA_Gold_Medal" },
    ],
  },
  {
    slug: "praemium-imperiale",
    title: "Praemium Imperiale Architecture Laureates & Projects",
    shortName: "Praemium Imperiale",
    matchPattern: /praemium imperiale/i,
    officialOrg: "Japan Art Association",
    officialUrl: "https://www.praemiumimperiale.org/en/",
    description:
      "Awarded annually by the Japan Art Association since 1989, the Praemium Imperiale recognizes lifetime achievement in five arts categories, including Architecture.",
    references: [
      { label: "Praemium Imperiale — Official Website", url: "https://www.praemiumimperiale.org/en/" },
      { label: "Wikipedia — Praemium Imperiale", url: "https://en.wikipedia.org/wiki/Praemium_Imperiale" },
    ],
  },
];

export async function fetchAllArchitects(): Promise<ArchitectProfile[]> {
  const landmarks = await fetchAllLandmarks();
  const bySlug = new Map<string, ArchitectProfile>();

  for (const lm of landmarks) {
    const slug = slugifyLandmark(lm.architect);
    const bio = ARCHITECT_BIO_DATA[slug];
    let existing = bySlug.get(slug);
    if (!existing) {
      existing = {
        slug,
        name: lm.architect,
        photo: lm.architectPhoto || "",
        nationality: bio?.nationality || lm.architectNative || "",
        pritzkerYear: bio?.pritzkerYear || lm.pritzkerPrizeYear || null,
        awards: bio?.awards || [],
        biography:
          bio?.biography ||
          `${lm.architect} is an acclaimed architect featured in the TI2A architectural catalog.`,
        styles: [],
        countries: [],
        projects: [],
        references: bio?.references || [],
      };
      bySlug.set(slug, existing);
    }

    if (!existing.photo && lm.architectPhoto) existing.photo = lm.architectPhoto;
    if (lm.style && !existing.styles.includes(lm.style)) existing.styles.push(lm.style);
    if (lm.country && !existing.countries.includes(lm.country)) existing.countries.push(lm.country);
    existing.projects.push(lm);
  }

  return Array.from(bySlug.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchArchitectBySlug(slug: string): Promise<{
  architect: ArchitectProfile | null;
  relatedArchitects: ArchitectProfile[];
}> {
  const all = await fetchAllArchitects();
  const architect = all.find((a) => a.slug === slug) || null;
  if (!architect) return { architect: null, relatedArchitects: [] };

  const relatedArchitects = all
    .filter(
      (a) =>
        a.slug !== architect.slug &&
        ((architect.nationality && a.nationality === architect.nationality) ||
          (architect.pritzkerYear && a.pritzkerYear) ||
          a.styles.some((s) => architect.styles.includes(s)))
    )
    .slice(0, 6);

  return { architect, relatedArchitects };
}

export async function fetchCountryHubList(): Promise<
  Array<{ slug: string; country: string; buildingsCount: number; architectsCount: number }>
> {
  const landmarks = await fetchAllLandmarks();
  const architects = await fetchAllArchitects();
  const map = new Map<string, { country: string; buildingsCount: number; architectsCount: number }>();

  for (const lm of landmarks) {
    const c = (lm.country || "").trim();
    if (!c) continue;
    const slug = slugifyLandmark(c);
    const cur = map.get(slug) || { country: c, buildingsCount: 0, architectsCount: 0 };
    cur.buildingsCount += 1;
    map.set(slug, cur);
  }

  for (const arch of architects) {
    const nats = arch.nationality
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    for (const n of nats) {
      const slug = slugifyLandmark(n);
      const cur = map.get(slug);
      if (cur) cur.architectsCount += 1;
    }
  }

  return Array.from(map.entries())
    .map(([slug, v]) => ({ slug, ...v }))
    .sort((a, b) => b.buildingsCount - a.buildingsCount);
}

export function getLandmarkReferences(landmark: LandmarkItem): ArchitectReference[] {
  const verified = LANDMARK_VERIFIED_DATA[landmark.slug];
  const archBio = ARCHITECT_BIO_DATA[landmark.architectSlug];
  const refs: ArchitectReference[] = [];

  if (verified?.wikiTitle) {
    refs.push({
      label: `Wikipedia — ${verified.wikiTitle}`,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(verified.wikiTitle.replace(/ /g, "_"))}`,
    });
  }
  if (archBio?.references) {
    for (const r of archBio.references) {
      if (!refs.some((x) => x.url === r.url)) refs.push(r);
    }
  }
  if (refs.length === 0) {
    refs.push({
      label: `Wikipedia Search — ${landmark.name}`,
      url: `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(landmark.name)}`,
    });
  }
  return refs.slice(0, 4);
}
