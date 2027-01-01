import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { LANDMARK_VERIFIED_DATA } from "@/lib/landmarkVerifiedData";
import { slugifyLandmark } from "@/lib/landmarks";

export type MicroActivityType =
  | "sliding_puzzle"
  | "guess_building"
  | "guess_architect"
  | "style_match"
  | "plan_recognition";

export type MicroDifficulty = "easy" | "medium" | "hard";

export interface CatalogBuilding {
  id: string;
  slug: string;
  name: string;
  architect: string;
  city: string;
  stateRegion: string;
  country: string;
  openedYear: string | number | null;
  style: string;
  buildingPhoto: string;
  architectPhoto: string;
  facts: string[];
  overview: string;
  planUrl?: string;
  sectionUrl?: string;
}

const SITE = "https://trappedintoarchitecture.com";

export const ACTIVITY_LABELS: Record<MicroActivityType, string> = {
  sliding_puzzle: "3×3 Sliding Building Puzzle",
  guess_building: "Guess the Building",
  guess_architect: "Guess the Architect",
  style_match: "Identify Architectural Style",
  plan_recognition: "Plan / Section Recognition",
};

export const DIFFICULTY_PRESETS: Record<
  MicroDifficulty,
  { moveLimit: number; timeLimitSec: number; shuffleSteps: number }
> = {
  easy: { moveLimit: 30, timeLimitSec: 180, shuffleSteps: 8 },
  medium: { moveLimit: 20, timeLimitSec: 120, shuffleSteps: 14 },
  hard: { moveLimit: 10, timeLimitSec: 60, shuffleSteps: 9 },
};

function parseClues(raw?: string): string[] {
  if (!raw || typeof raw !== "string") return [];
  return raw
    .split(/\r?\n+/)
    .map((l) => l.replace(/^\d+[\).\-\s]+/, "").trim())
    .filter(Boolean);
}

export async function loadCatalogBuildings(): Promise<CatalogBuilding[]> {
  const { data, error } = await supabaseAdmin
    .from("architecture_catalog")
    .select("id, data");

  if (error || !data) return [];

  const list: CatalogBuilding[] = [];
  for (const row of data) {
    const d = (row as any).data || {};
    const name = (
      d.base_building_name ||
      (d.building_name ? String(d.building_name).split(",")[0].trim() : "") ||
      (d.display_name ? String(d.display_name).split(",")[0].trim() : "")
    ).trim();
    if (!name || !d.building_photo) continue;

    const slug = slugifyLandmark(name);
    const verified = LANDMARK_VERIFIED_DATA[slug];
    const clues = parseClues(d.puzzle_clues);
    const spatial = verified?.spatialPoints || [];
    const facts = Array.from(new Set([...spatial, ...clues])).slice(0, 4);

    list.push({
      id: row.id,
      slug,
      name,
      architect: String(d.architect || "Master Architect").trim(),
      city: String(d.city || "").trim(),
      stateRegion: String(d.state_region || "").trim(),
      country: String(d.country || "").trim(),
      openedYear: d.opened_year || null,
      style: String(d.architectural_style || "Modern & Contemporary").trim(),
      buildingPhoto: String(d.building_photo).trim(),
      architectPhoto: String(d.architect_photo || "").trim(),
      facts,
      overview: verified?.overview || "",
      planUrl: verified?.drawings?.plan,
      sectionUrl: verified?.drawings?.section,
    });
  }

  return list;
}

/**
 * Generates a guaranteed-solvable 3x3 sliding puzzle board (0..7 tiles, 8 = empty)
 * by applying N legal random moves backwards from the solved state.
 */
export function generateSolvableBoard(shuffleSteps = 14): number[] {
  const board = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  let emptyIdx = 8;
  let lastIdx = -1;

  for (let i = 0; i < shuffleSteps; i++) {
    const r = Math.floor(emptyIdx / 3);
    const c = emptyIdx % 3;
    const neighbors: number[] = [];
    if (r > 0) neighbors.push(emptyIdx - 3);
    if (r < 2) neighbors.push(emptyIdx + 3);
    if (c > 0) neighbors.push(emptyIdx - 1);
    if (c < 2) neighbors.push(emptyIdx + 1);

    const candidates = neighbors.filter((n) => n !== lastIdx);
    const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? neighbors[0];
    [board[emptyIdx], board[pick]] = [board[pick], board[emptyIdx]];
    lastIdx = emptyIdx;
    emptyIdx = pick;
  }

  // Ensure it's not accidentally solved
  if (board.every((v, idx) => v === idx)) {
    [board[7], board[8]] = [board[8], board[7]];
  }
  return board;
}

function pickDistractors(
  all: CatalogBuilding[],
  excludeValue: string,
  extractor: (b: CatalogBuilding) => string,
  count = 3
): string[] {
  const pool = Array.from(
    new Set(
      all
        .map(extractor)
        .map((v) => v.trim())
        .filter((v) => v && v.toLowerCase() !== excludeValue.trim().toLowerCase())
    )
  );
  // Shuffle deterministically-enough for draft variety
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildMicroChallengeDraft(
  building: CatalogBuilding,
  allBuildings: CatalogBuilding[],
  activityType: MicroActivityType,
  difficulty: MicroDifficulty = "medium",
  scheduledFor?: string
) {
  const dateTag = scheduledFor || new Date().toISOString().slice(0, 10);
  const randSuffix = Math.random().toString(36).slice(2, 6);
  const slug = `${activityType.replace(/_/g, "-")}-${building.slug}-${dateTag}-${randSuffix}`;

  const location = [building.city, building.country].filter(Boolean).join(", ");
  const landmarkUrl = `${SITE}/resources/landmarks/${building.slug}`;
  const challengeUrl = `${SITE}/c/${slug}`;

  let question = "";
  let correctAnswer = "";
  let options: string[] = [];
  let imageUrl = building.buildingPhoto;
  let instructions = "";

  if (activityType === "sliding_puzzle") {
    const preset = DIFFICULTY_PRESETS[difficulty];
    question = `Reconstruct this iconic landmark in ${preset.moveLimit} moves or less!`;
    correctAnswer = building.name;
    imageUrl = building.buildingPhoto;
    instructions = `Tap or click any tile next to the empty space to slide it into place (${preset.moveLimit} moves max, ${preset.timeLimitSec}s timer).`;
  } else if (activityType === "guess_building") {
    question = "Identify this famous architectural landmark:";
    correctAnswer = building.name;
    options = shuffleArray([
      correctAnswer,
      ...pickDistractors(allBuildings, correctAnswer, (b) => b.name, 3),
    ]);
    instructions = "Select the correct building name below to unlock its architectural facts.";
  } else if (activityType === "guess_architect") {
    question = `Who designed ${building.name}${location ? ` (${location})` : ""}?`;
    correctAnswer = building.architect;
    options = shuffleArray([
      correctAnswer,
      ...pickDistractors(allBuildings, correctAnswer, (b) => b.architect, 3),
    ]);
    instructions = "Choose the architect or studio behind this landmark.";
  } else if (activityType === "style_match") {
    question = `Which architectural style best defines ${building.name}?`;
    correctAnswer = building.style;
    options = shuffleArray([
      correctAnswer,
      ...pickDistractors(allBuildings, correctAnswer, (b) => b.style, 3),
    ]);
    instructions = "Pick the architectural movement or style.";
  } else {
    // plan_recognition
    const useSection = !building.planUrl && building.sectionUrl;
    imageUrl = (useSection ? building.sectionUrl : building.planUrl) || building.buildingPhoto;
    question = useSection
      ? "Identify this famous building from its architectural section:"
      : "Identify this famous building from its floor plan:";
    correctAnswer = building.name;
    options = shuffleArray([
      correctAnswer,
      ...pickDistractors(allBuildings, correctAnswer, (b) => b.name, 3),
    ]);
    instructions = "Study the spatial layout and choose the matching landmark.";
  }

  const preset = DIFFICULTY_PRESETS[difficulty];
  const stage1_payload = {
    question,
    options,
    correct_answer: correctAnswer,
    image_url: imageUrl,
    instructions,
    puzzle_config:
      activityType === "sliding_puzzle"
        ? {
            grid: 3,
            move_limit: preset.moveLimit,
            time_limit_sec: preset.timeLimitSec,
            initial_board: generateSolvableBoard(preset.shuffleSteps),
          }
        : null,
  };

  const stage2_payload = {
    answer: correctAnswer,
    building_name: building.name,
    architect: building.architect,
    location,
    year: building.openedYear,
    style: building.style,
    facts: building.facts,
    overview: building.overview,
    building_photo: building.buildingPhoto,
    landmark_url: landmarkUrl,
  };

  const factLine = building.facts[0] ? `💡 ${building.facts[0]}` : "";

  const whatsapp_group =
    activityType === "sliding_puzzle"
      ? [
          `🧩 *TI2A Architecture Puzzle Challenge!*`,
          ``,
          `Can you solve this 3×3 building puzzle in *${preset.moveLimit} moves*?`,
          `👉 Play now (no signup needed): ${challengeUrl}?utm_source=wa_group`,
          ``,
          `Drop a screenshot when you finish! 👇`,
        ].join("\n")
      : [
          `🏛️ *TI2A Micro-Challenge: ${ACTIVITY_LABELS[activityType]}*`,
          ``,
          `❓ ${question}`,
          ...options.map((opt, i) => `${["A", "B", "C", "D"][i]}) ${opt}`),
          ``,
          `Reply with A / B / C / D below, or check the answer & facts here:`,
          `👉 ${challengeUrl}?utm_source=wa_group`,
        ].join("\n");

  const whatsapp_channel = [
    `🏛️ *Architecture Challenge:* ${question}`,
    `Tap to play & see the architectural breakdown → ${challengeUrl}?utm_source=wa_channel`,
  ].join("\n");

  const instagram_caption = [
    `🏛️ ${question}`,
    ``,
    activityType === "sliding_puzzle"
      ? `Solve the interactive 3×3 puzzle on TI2A (link in bio) — beat ${preset.moveLimit} moves! 🧩`
      : `Drop your answer in the comments or vote in our Story poll! 👇`,
    ``,
    `🔗 Play full challenge: ${challengeUrl}?utm_source=instagram`,
    ``,
    `#Architecture #ArchitectureStudents #IndianArchitects #ArchitecturalHistory #TrappedIntoArchitecture #TI2A`,
  ].join("\n");

  const instagram_poll =
    options.length >= 2
      ? `Quiz Sticker: "${question}" | Options: ${options.join(" / ")} (Correct: ${correctAnswer})`
      : `Poll Sticker: "Solved the 3×3 puzzle under ${preset.moveLimit} moves?" | Options: "Nailed it! 🧩" / "Still trying 😅"`;

  const facebook_post = [
    `🏛️ TI2A Daily Architecture Challenge — ${ACTIVITY_LABELS[activityType]}`,
    ``,
    `${question}`,
    options.length > 0 ? `\n${options.map((o, i) => `${["A", "B", "C", "D"][i]}. ${o}`).join("\n")}` : "",
    ``,
    `Play interactively & unlock architectural insights on TI2A:`,
    `👉 ${challengeUrl}?utm_source=facebook`,
  ]
    .filter(Boolean)
    .join("\n");

  const reveal_post = [
    `✅ *Answer Reveal: ${building.name}*`,
    ``,
    `👤 Architect: *${building.architect}*`,
    location ? `📍 Location: ${location}${building.openedYear ? ` (${building.openedYear})` : ""}` : "",
    `🎨 Style: ${building.style}`,
    factLine,
    ``,
    `📖 Explore full architectural notes & drawings:`,
    `${landmarkUrl}?utm_source=reveal`,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    slug,
    building_id: building.id,
    building_name: building.name,
    activity_type: activityType,
    status: "draft",
    scheduled_for: scheduledFor || dateTag,
    difficulty,
    stage1_payload,
    stage2_payload,
    social_copy: {
      whatsapp_group,
      whatsapp_channel,
      instagram_caption,
      instagram_poll,
      facebook_post,
      reveal_post,
    },
  };
}
