/**
 * Loads the complete NATA Database into Supabase:
 *   - Official 53-question / 200-mark NATA exam pattern (Part A: 3 Qs / 80m + Part B: 42 MCQ + 8 NCQ / 120m)
 *   - Part A Study Material (A1, A2, A3) with instructional SVG sketches & evaluation rubrics
 *   - Part B 6 Core Topics with study guides
 *   - 50 deterministic SVG questions for Topic 1 (Visual & Spatial)
 *   - 50 deterministic NCQ questions for Topic 6 (Quantitative & Numerical)
 *   - AI-grounded + Blind-Solve verified questions (up to 50/topic) for Topics 2–5 when Gemini key is active
 *
 * Usage:
 *   node scripts/exam_pipeline/load_nata_database.mjs
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getClients, sha256 } from "./config.mjs";
import { generateTopic1SpatialQuestions, generateTopic6QuantitativeQuestions } from "./nata_generators.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");

const NATA_PATTERN = {
  mode: "Hybrid (Part A Offline Drawing/3D + Part B Computer-Based Adaptive Test)",
  duration_mins: 180,
  total_marks: 200,
  negative_marking: "No negative marking in Part A or Part B.",
  sections: [
    { name: "Part A1: Composition and Colour (Offline)", marks: 25, question_types: ["1 Drawing Question"] },
    { name: "Part A2: Sketching & Composition B&W (Offline)", marks: 25, question_types: ["1 Sketching Question"] },
    { name: "Part A3: 3D Composition (Offline Kit)", marks: 30, question_types: ["1 3D Model Question"] },
    { name: "Part B1: Aptitude MCQs (CBT)", marks: 120, question_types: ["42 MCQs + 8 NCQs (Total 50 Qs)"] },
  ],
};

const NATA_SYLLABUS_MODULES = [
  // PART A (3 Study Modules with instructional sketches)
  {
    node_type: "part_a",
    title: "Part A1: Composition & Colour (25 Marks)",
    weightage_pct: 12.5,
    key_concepts: ["Color Wheel & Harmonies", "Figure-Ground Balance", "2D Geometric Abstraction", "Warm vs Cool Moods", "Rhythm & Focal Point"],
    study_notes: `### Core Understanding
Part A1 tests your ability to arrange 2D shapes/forms into a balanced composition and apply **purposeful color schemes** for a given theme (e.g., *festival, market, calm morning, speed*).

### Key Rules to Remember
- **Color Harmonies:** Use **Analogous** (neighboring colors for calm), **Complementary** (opposite colors for contrast/focal point), or **Triadic** schemes—avoid random rainbow coloring.
- **Hierarchy:** Keep 1 clear **focal point** (largest contrast/size), supported by secondary and background elements.
- **Clean Rendering:** Crisp edges, tonal gradation (light-to-dark), and intentional negative space.

### Sketch Example: Rule of Thirds & Focal Balance
<svg viewBox="0 0 300 160" xmlns="http://www.w3.org/2000/svg" width="300" height="160">
  <rect width="300" height="160" fill="#fffbeb" stroke="#d97706" stroke-width="2" rx="8"/>
  <line x1="100" y1="0" x2="100" y2="160" stroke="#fcd34d" stroke-dasharray="4 4"/>
  <line x1="200" y1="0" x2="200" y2="160" stroke="#fcd34d" stroke-dasharray="4 4"/>
  <line x1="0" y1="53" x2="300" y2="53" stroke="#fcd34d" stroke-dasharray="4 4"/>
  <line x1="0" y1="107" x2="300" y2="107" stroke="#fcd34d" stroke-dasharray="4 4"/>
  <circle cx="100" cy="53" r="28" fill="#ea580c" opacity="0.85"/>
  <polygon points="160,140 220,40 270,140" fill="#0284c7" opacity="0.75"/>
  <rect x="30" y="95" width="90" height="40" fill="#f59e0b" opacity="0.7"/>
  <text x="150" y="152" text-anchor="middle" font-size="10" fill="#78350f">Focal point placed on Rule-of-Thirds intersection + Complementary Orange/Blue</text>
</svg>`,
  },
  {
    node_type: "part_a",
    title: "Part A2: Sketching & Composition B&W (25 Marks)",
    weightage_pct: 12.5,
    key_concepts: ["1-Point & 2-Point Perspective", "Human Figure Proportion", "Eye-Level / Horizon Line", "Light, Shade & Cast Shadow", "Material Textures"],
    study_notes: `### Core Understanding
Part A2 evaluates freehand **black-and-white pencil sketching** of scenes, buildings, interiors, or everyday objects with realistic **scale, proportion, perspective, and shadow**.

### Key Rules to Remember
- **Horizon Line (HL) = Eye Level:** Standing viewer HL is ~1.6 m above ground; seated viewer HL is ~1.1 m. All vertical edges stay vertical in 1-point and 2-point perspective.
- **Human Scale:** Use the **7.5 to 8 heads** proportion rule. Never draw tiny doors or giant furniture next to people.
- **3-Value Shading:** Always show **Highlight**, **Mid-tone**, and **Core/Cast Shadow** from a single consistent light direction.

### Sketch Example: 2-Point Perspective Setup
<svg viewBox="0 0 320 150" xmlns="http://www.w3.org/2000/svg" width="320" height="150">
  <rect width="320" height="150" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5" rx="8"/>
  <line x1="10" y1="65" x2="310" y2="65" stroke="#64748b" stroke-dasharray="5 3"/>
  <circle cx="30" cy="65" r="4" fill="#dc2626"/>
  <circle cx="290" cy="65" r="4" fill="#dc2626"/>
  <text x="30" y="56" text-anchor="middle" font-size="9" font-weight="bold" fill="#dc2626">VP1</text>
  <text x="290" y="56" text-anchor="middle" font-size="9" font-weight="bold" fill="#dc2626">VP2</text>
  <line x1="160" y1="35" x2="160" y2="115" stroke="#0f172a" stroke-width="2.5"/>
  <line x1="160" y1="35" x2="30" y2="65" stroke="#94a3b8" stroke-width="1"/>
  <line x1="160" y1="115" x2="30" y2="65" stroke="#94a3b8" stroke-width="1"/>
  <line x1="160" y1="35" x2="290" y2="65" stroke="#94a3b8" stroke-width="1"/>
  <line x1="160" y1="115" x2="290" y2="65" stroke="#94a3b8" stroke-width="1"/>
  <polygon points="110,47 160,35 160,115 110,96" fill="#cbd5e1" opacity="0.6" stroke="#0f172a" stroke-width="1.5"/>
  <polygon points="160,35 215,48 215,96 160,115" fill="#94a3b8" opacity="0.6" stroke="#0f172a" stroke-width="1.5"/>
  <text x="160" y="140" text-anchor="middle" font-size="10" fill="#334155">Horizon Line (HL) + Vanishing Points (VP1, VP2) + Shaded Right Plane</text>
</svg>`,
  },
  {
    node_type: "part_a",
    title: "Part A3: 3D Composition (30 Marks)",
    weightage_pct: 15,
    key_concepts: ["Massing & Hierarchy", "Cantilever & Interlocking", "Void & Solid Rhythm", "Structural Stability", "360-Degree Viewing"],
    study_notes: `### Core Understanding
Part A3 requires assembling a physical **3D spatial model** using the provided kit (blocks/cards/foam) responding to a theme (e.g., *gateway, pavilion, stepped plaza*).

### Key Rules to Remember
- **Primary–Secondary–Tertiary Massing:** Avoid placing identical blocks in a flat row; vary height, orientation, and projection.
- **Create Thresholds & Voids:** Use **voids, overhangs, and framing** so light and sightlines pass through the composition.
- **Check All Sides:** Examiners inspect your 3D model from multiple angles—ensure stability and clean joints.`,
  },

  // PART B (6 Core Topics — 50 questions target per topic)
  {
    node_type: "section",
    title: "Visual & Spatial Reasoning",
    weightage_pct: 20,
    key_concepts: ["Lines of Symmetry", "Mental Rotation & Compass", "Grid Area & Proportion", "Cube & Surface Counting", "Orthographic to Isometric"],
    study_notes: `### What to Study
- **Symmetry:** Regular *n*-sided polygons have *n* lines of reflection symmetry.
- **Cube Counting:** Total outer unit faces of an *l × w × h* block = *2(lw + wh + lh)*.
- **Mental Rotation:** Track a reference edge/arrow in 45° or 90° clockwise/counter-clockwise steps.`,
  },
  {
    node_type: "section",
    title: "Logical & Analytical Reasoning",
    weightage_pct: 15,
    key_concepts: ["Number & Letter Series", "Visual Pattern Sequences", "Coding-Decoding", "Spatial & Verbal Analogies", "Syllogisms"],
    study_notes: `### What to Study
- Identify first/second differences in number series, alternating patterns, and prime/square progressions.
- For visual series, track **element rotation**, **shading inversion**, and **stepwise count changes** independently.`,
  },
  {
    node_type: "section",
    title: "Architectural Awareness & History",
    weightage_pct: 20,
    key_concepts: ["Indian Heritage & Temples", "Modernist & Contemporary Masters", "Pritzker Laureates", "Iconic World Landmarks", "Architectural Terminology"],
    study_notes: `### What to Study
- **Indian Masters:** B.V. Doshi (Aranya, IIM Bangalore, Amdavad ni Gufa), Charles Correa (Jawahar Kala Kendra, Bharat Bhavan, Kanchanjunga), Laurie Baker, Achyut Kanvinde, Raj Rewal.
- **World Masters:** Le Corbusier (Villa Savoye, Chandigarh Capitol), Frank Lloyd Wright (Fallingwater), Mies van der Rohe (Barcelona Pavilion), Zaha Hadid, Tadao Ando, Frank Gehry.`,
  },
  {
    node_type: "section",
    title: "Building Materials, Construction & Climatology",
    weightage_pct: 15,
    key_concepts: ["Brick Bonds & Masonry", "Concrete, Steel & Timber", "Arches, Vaults & Trusses", "Sun Path & Orientation", "Passive Cooling & Ventilation"],
    study_notes: `### What to Study
- **Masonry:** English bond (alternating header/stretcher courses), Flemish bond (alternating header/stretcher in every course).
- **Climatology:** Hot-dry (courtyards, thick thermal mass, evaporative cooling), Warm-humid (cross-ventilation, stilted floors, deep overhangs).`,
  },
  {
    node_type: "section",
    title: "Design Sensitivity & Colour Theory",
    weightage_pct: 15,
    key_concepts: ["Elements of Design", "Principles of Design", "Primary/Secondary/Tertiary Colours", "Tint, Shade & Tone", "Ergonomics & Anthropometrics"],
    study_notes: `### What to Study
- **Elements:** Point, Line, Shape, Form, Space, Texture, Value, Colour.
- **Principles:** Balance (symmetrical/asymmetrical/radial), Rhythm, Proportion, Scale, Emphasis, Contrast, Unity/Harmony.
- **Colour:** Tint = Colour + White; Shade = Colour + Black; Tone = Colour + Grey.`,
  },
  {
    node_type: "section",
    title: "Quantitative & Numerical Aptitude (NCQ Focus)",
    weightage_pct: 15,
    key_concepts: ["Architectural Scale (1:N)", "Mensuration (Area & Volume)", "Tile & Material Estimation", "Heights & Distances (Trigonometry)", "Ramp & Staircase Ratios"],
    study_notes: `### Key Formulas for NCQs
- **Scale:** Actual Length (m) = Drawing Length (cm) × Scale / 100.
- **Cylinder Volume:** πr²h | **Cone Volume:** (1/3)πr²h | **Sphere Volume:** (4/3)πr³.
- **Ramp Slope 1:N:** Horizontal Run = Vertical Rise × N.`,
  },
];

async function generateBatchWithGemini(ai, topicNode, count) {
  const prompt = `Generate ${count} accurate, exam-oriented NATA Part B MCQ questions for the topic: "${topicNode.title}".
Key concepts: ${JSON.stringify(topicNode.key_concepts)}
Study focus: ${topicNode.study_notes.slice(0, 800)}

Rules:
- question_type must be "mcq".
- 4 plausible options (A, B, C, D).
- answer_json = {"correct": "A"} (vary the correct letter across questions if desired, or keep clean).
- Clear explanation_md explaining why the answer is right.
Return ONLY a JSON array:
[{"question_type":"mcq","stem":"...","options_json":[{"id":"A","text":"..."},{"id":"B","text":"..."},{"id":"C","text":"..."},{"id":"D","text":"..."}],"answer_json":{"correct":"A"},"explanation_md":"...","difficulty":"medium"}]`;

  const res = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: { responseMimeType: "application/json" },
  });
  return JSON.parse(res.text);
}

async function blindVerify(ai, q) {
  const prompt = `Solve this NATA MCQ from scratch without any answer key. Check if unambiguous.
Question: ${q.stem}
Options: ${JSON.stringify(q.options_json)}
Return ONLY JSON: {"is_unambiguous": true, "correct": "A"}`;
  const res = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: { responseMimeType: "application/json" },
  });
  const v = JSON.parse(res.text);
  return Boolean(v.is_unambiguous && v.correct === q.answer_json?.correct);
}

async function main() {
  const { supabase, ai } = getClients(PROJECT_ROOT, { requireGemini: false });

  // 1. Ensure NATA exists & update official 53-question / 200-mark pattern
  const { data: examRow, error: examErr } = await supabase
    .from("exam_resources")
    .update({
      exam_pattern_json: NATA_PATTERN,
      version_label: "NATA 2026",
      updated_at: new Date().toISOString(),
    })
    .eq("slug", "nata")
    .select()
    .single();

  if (examErr || !examRow) {
    throw new Error(`NATA exam_resources row not found. Run seed_official_baseline.mjs first. (${examErr?.message})`);
  }
  const examId = examRow.id;
  console.log(`Updated NATA exam_pattern_json (id=${examId})`);

  // 2. Replace syllabus nodes cleanly with Part A (3 modules) + Part B (6 topics)
  await supabase.from("exam_syllabus_nodes").delete().eq("exam_id", examId);
  const { data: insertedNodes, error: nodeErr } = await supabase
    .from("exam_syllabus_nodes")
    .insert(
      NATA_SYLLABUS_MODULES.map((m, idx) => ({
        exam_id: examId,
        node_type: m.node_type,
        title: m.title,
        weightage_pct: m.weightage_pct,
        key_concepts: m.key_concepts,
        study_notes: m.study_notes,
        sort_order: idx + 1,
      }))
    )
    .select()
    .order("sort_order", { ascending: true });

  if (nodeErr) throw nodeErr;
  console.log(`Loaded ${insertedNodes.length} NATA syllabus/study modules (3 Part A + 6 Part B).`);

  const nodeByTitle = Object.fromEntries(insertedNodes.map((n) => [n.title, n]));

  // 3. Load 50 Deterministic Spatial SVG questions into Topic 1
  const t1Node = nodeByTitle["Visual & Spatial Reasoning"];
  const t1Questions = generateTopic1SpatialQuestions();
  for (const q of t1Questions) {
    await supabase.from("exam_questions").upsert(
      {
        exam_id: examId,
        syllabus_node_id: t1Node.id,
        source_type: "spatial_svg",
        question_type: q.question_type,
        stem: q.stem,
        svg_spec: q.svg_spec,
        options_json: q.options_json,
        answer_json: q.answer_json,
        explanation_md: q.explanation_md,
        marks: 2,
        negative_marks: 0,
        difficulty: q.difficulty,
        access_tier: "free",
        verification_status: "verified",
        verification_notes: "Deterministic SVG geometry computation",
        content_hash: q.content_hash,
      },
      { onConflict: "exam_id,content_hash" }
    );
  }
  console.log(`Loaded ${t1Questions.length} verified questions for Topic 1 (Visual & Spatial Reasoning).`);

  // 4. Load 50 Deterministic Quantitative NCQ questions into Topic 6
  const t6Node = nodeByTitle["Quantitative & Numerical Aptitude (NCQ Focus)"];
  const t6Questions = generateTopic6QuantitativeQuestions();
  for (const q of t6Questions) {
    await supabase.from("exam_questions").upsert(
      {
        exam_id: examId,
        syllabus_node_id: t6Node.id,
        source_type: "ai_grounded",
        question_type: q.question_type,
        stem: q.stem,
        options_json: q.options_json,
        answer_json: q.answer_json,
        explanation_md: q.explanation_md,
        marks: 2,
        negative_marks: 0,
        difficulty: q.difficulty,
        access_tier: "free",
        verification_status: "verified",
        verification_notes: "Deterministic formula computation",
        content_hash: q.content_hash,
      },
      { onConflict: "exam_id,content_hash" }
    );
  }
  console.log(`Loaded ${t6Questions.length} verified questions for Topic 6 (Quantitative & Numerical Aptitude).`);

  // 5. Try AI generation + blind-solve verification for Topics 2, 3, 4, 5 (50 each)
  const aiTopics = [
    "Logical & Analytical Reasoning",
    "Architectural Awareness & History",
    "Building Materials, Construction & Climatology",
    "Design Sensitivity & Colour Theory",
  ];

  if (!ai) {
    console.log("No Gemini key found in .env.local — skipping AI topics 2–5.");
    return;
  }

  for (const title of aiTopics) {
    const node = nodeByTitle[title];
    const { count: existingCount } = await supabase
      .from("exam_questions")
      .select("*", { count: "exact", head: true })
      .eq("exam_id", examId)
      .eq("syllabus_node_id", node.id)
      .eq("verification_status", "verified");

    const needed = Math.max(0, 50 - (existingCount || 0));
    if (needed === 0) {
      console.log(`Topic "${title}" already has 50+ verified questions.`);
      continue;
    }

    console.log(`Generating up to ${needed} verified questions for "${title}"...`);
    try {
      let added = 0;
      const batchSize = 10;
      for (let b = 0; b < Math.ceil(needed / batchSize); b++) {
        const batch = await generateBatchWithGemini(ai, node, Math.min(batchSize, needed - added));
        for (const q of batch) {
          const ok = await blindVerify(ai, q);
          await supabase.from("exam_questions").upsert(
            {
              exam_id: examId,
              syllabus_node_id: node.id,
              source_type: "ai_grounded",
              question_type: "mcq",
              stem: q.stem,
              options_json: q.options_json || [],
              answer_json: q.answer_json || {},
              explanation_md: q.explanation_md || "",
              marks: 2,
              negative_marks: 0,
              difficulty: q.difficulty || "medium",
              access_tier: "free",
              verification_status: ok ? "verified" : "rejected",
              verification_notes: ok ? "Blind-solve verified" : "Failed blind-solve check",
              content_hash: sha256(`nata-${node.id}-${q.stem}`),
            },
            { onConflict: "exam_id,content_hash" }
          );
          if (ok) added++;
        }
      }
      console.log(`Added ${added} verified questions for "${title}".`);
    } catch (err) {
      console.warn(`Gemini call failed for "${title}": ${err.message || err}`);
      console.warn("Update GEMINI_API_KEY in .env.local with an active key and re-run this script to fill Topics 2–5.");
      break;
    }
  }
}

main().catch((err) => {
  console.error("Loader error:", err);
  process.exit(1);
});
