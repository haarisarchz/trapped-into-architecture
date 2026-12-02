/**
 * Automated Exam Source Ingestion, Structuring & Blind-Solve Verification Pipeline
 * Targets: NATA & GATE (Architecture and Planning - AR) first.
 *
 * Usage:
 *   node scripts/exam_pipeline/ingest_and_verify.mjs --exam nata --dry-run
 *   node scripts/exam_pipeline/ingest_and_verify.mjs --exam gate-ar
 *   node scripts/exam_pipeline/ingest_and_verify.mjs --exam all
 *
 * Place official downloaded PDFs in:
 *   scripts/exam_pipeline/sources/nata/*.pdf
 *   scripts/exam_pipeline/sources/gate-ar/*.pdf
 * The script also fetches official public pages when available and combines them.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { getClients, sha256, chunkText } from "./config.mjs";
import { generatePolygonSymmetryQuestions, generateGridAreaRatioQuestions } from "./spatial_svg_generator.mjs";

const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");

const EXAM_SEEDS = {
  nata: {
    slug: "nata",
    title: "NATA (National Aptitude Test in Architecture)",
    short_name: "NATA",
    category: "ug_entrance",
    version_label: "NATA 2026",
    conducting_body: "Council of Architecture (COA), India",
    official_urls: [
      { label: "Official NATA Portal", url: "https://www.nata.in/" },
      { label: "Council of Architecture (COA)", url: "https://www.coa.gov.in/" },
    ],
    baseline_urls: ["https://www.nata.in/", "https://www.coa.gov.in/"],
  },
  "gate-ar": {
    slug: "gate-ar",
    title: "GATE Architecture and Planning (AR)",
    short_name: "GATE AR",
    category: "pg_entrance",
    version_label: "GATE AR 2026",
    conducting_body: "IITs / IISc (National Coordination Board - GATE)",
    official_urls: [
      { label: "GATE Official Archive & Syllabus", url: "https://gate2025.iitr.ac.in/" },
      { label: "NPTEL / GATE PYQ Repository", url: "https://gate.iitk.ac.in/" },
    ],
    baseline_urls: ["https://gate2025.iitr.ac.in/"],
  },
};

function parseArgs() {
  const args = process.argv.slice(2);
  const examIdx = args.indexOf("--exam");
  const exam = examIdx !== -1 ? args[examIdx + 1] : "all";
  const dryRun = args.includes("--dry-run");
  const questionsPerNode = args.includes("--full") ? 10 : 4;
  return { exam, dryRun, questionsPerNode };
}

async function extractLocalPdfs(examSlug) {
  const dir = path.join(__dirname, "sources", examSlug);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    return [];
  }
  const files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".pdf"));
  const docs = [];
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const buffer = fs.readFileSync(fullPath);
    const parsed = await pdfParse(buffer);
    if (parsed?.text?.trim()) {
      docs.push({
        source_title: file.replace(/\.pdf$/i, ""),
        source_url: `local://sources/${examSlug}/${file}`,
        version_year: "2026",
        section_tag: "official_pdf",
        text: parsed.text,
      });
    }
  }
  return docs;
}

async function fetchOfficialWebText(url) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "TrappedIntoArchitecture-IngestionBot/1.0" },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    const html = await res.text();
    const cleaned = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return cleaned.length > 200 ? cleaned.slice(0, 18000) : null;
  } catch {
    return null;
  }
}

async function generateExamGuideAndSyllabus(ai, seed, sourceChunksText) {
  const prompt = `You are compiling an authoritative, exam-accurate reference database for "${seed.title}" (${seed.conducting_body}).
Use the provided official source excerpts where available, and clearly flag any details that depend on annual brochure updates rather than inventing exact dates or fees.

Official Source Excerpts:
${sourceChunksText.slice(0, 16000) || "No local PDF uploaded yet; use verified official COA/IIT exam structure."}

Return ONLY valid JSON matching this exact shape:
{
  "what_is_it": "Markdown explaining what the exam is, conducting body, format, and purpose.",
  "history": "Markdown explaining the history and major format evolutions of the exam.",
  "benefits": "Markdown explaining admissions, career scope, fellowships/scholarships, and why students write it.",
  "eligibility": "Markdown explaining who can write: educational qualification, minimum marks, subject rules, age/attempts.",
  "rules_and_regulations": "Markdown explaining score validity, marking scheme, negative marking, exam-day rules, and tie-breaking.",
  "exam_pattern_json": {
    "mode": "Computer-Based Test / Drawing",
    "duration_mins": 180,
    "total_marks": 200,
    "negative_marking": "Describe exact rule",
    "sections": [{ "name": "Section Name", "marks": 100, "question_types": ["MCQ"] }]
  },
  "syllabus_nodes": [
    {
      "node_type": "section",
      "title": "Main Section Name",
      "weightage_pct": 30,
      "key_concepts": ["Concept 1", "Concept 2"],
      "study_notes": "What to study and official focus areas"
    }
  ],
  "pyq_papers": [
    {
      "year": 2025,
      "shift_label": "Main",
      "title": "${seed.short_name} 2025 Question Paper",
      "paper_url": "${seed.official_urls[0]?.url || ""}",
      "total_questions": 65,
      "notes": "Official paper reference"
    }
  ]
}`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: { responseMimeType: "application/json" },
  });
  return JSON.parse(response.text);
}

async function generateGroundedQuestions(ai, seed, node, chunkTextInput, count) {
  const allowedTypes = seed.slug === "gate-ar" ? "mcq, msq, nat" : "mcq";
  const prompt = `Generate ${count} high-accuracy, exam-oriented practice questions for "${seed.short_name}" on the syllabus topic:
Topic: "${node.title}"
Study Focus: "${node.study_notes || ""}"
Key Concepts: ${JSON.stringify(node.key_concepts || [])}

Source Context:
${chunkTextInput.slice(0, 4000)}

Rules:
1. Allowed question_type values: ${allowedTypes}.
2. Every question must have ONE unambiguous correct answer grounded in standard architectural / exam facts.
3. For MCQ: 4 plausible options (A, B, C, D) of similar length and style. answer_json = {"correct": "A"}.
4. For MSQ: 4 options where 2 or more are correct. answer_json = {"correct_set": ["A", "C"]}.
5. For NAT: numerical question with answer_json = {"exact": 25, "min": 24.5, "max": 25.5, "unit": "..."} and options_json = [].
6. Provide a clear explanation_md explaining why the correct answer is right and why distractors are wrong.

Return ONLY a JSON array of question objects:
[
  {
    "question_type": "mcq",
    "stem": "...",
    "options_json": [{"id":"A","text":"..."},{"id":"B","text":"..."},{"id":"C","text":"..."},{"id":"D","text":"..."}],
    "answer_json": {"correct": "A"},
    "explanation_md": "...",
    "marks": 1,
    "negative_marks": 0,
    "difficulty": "medium"
  }
]`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: { responseMimeType: "application/json" },
  });
  return JSON.parse(response.text);
}

/**
 * Independent Blind-Solve Verification Gate:
 * Receives ONLY the stem + options (never the generator's answer) and solves it independently.
 */
async function blindVerifyQuestion(ai, q, seed) {
  const prompt = `You are an independent exam quality auditor for ${seed.short_name}.
Solve the following question from scratch WITHOUT any prior answer key, and check if it is unambiguous and factually accurate.

Question Type: ${q.question_type}
Question: ${q.stem}
Options: ${JSON.stringify(q.options_json || [])}

Return ONLY valid JSON:
{
  "is_unambiguous": true,
  "solved_answer_json": {"correct": "A"},
  "issue_reason": ""
}`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: { responseMimeType: "application/json" },
  });
  const verdict = JSON.parse(response.text);
  if (!verdict.is_unambiguous) {
    return { passed: false, reason: verdict.issue_reason || "Ambiguous question" };
  }

  if (q.question_type === "mcq") {
    const match = verdict.solved_answer_json?.correct === q.answer_json?.correct;
    return {
      passed: match,
      reason: match ? "Blind-solve matched" : `Mismatch: generator=${q.answer_json?.correct}, verifier=${verdict.solved_answer_json?.correct}`,
    };
  }

  if (q.question_type === "msq") {
    const a = [...(q.answer_json?.correct_set || [])].sort().join(",");
    const b = [...(verdict.solved_answer_json?.correct_set || [])].sort().join(",");
    const match = a.length > 0 && a === b;
    return { passed: match, reason: match ? "Blind-solve MSQ matched" : `MSQ mismatch: ${a} vs ${b}` };
  }

  if (q.question_type === "nat") {
    const val = Number(verdict.solved_answer_json?.exact);
    const min = Number(q.answer_json?.min ?? q.answer_json?.exact);
    const max = Number(q.answer_json?.max ?? q.answer_json?.exact);
    const match = Number.isFinite(val) && val >= min && val <= max;
    return { passed: match, reason: match ? "Blind-solve NAT within tolerance" : `NAT mismatch: verifier=${val}, expected=[${min},${max}]` };
  }

  return { passed: false, reason: "Unsupported type" };
}

async function processExam(slug, { dryRun, questionsPerNode }) {
  const seed = EXAM_SEEDS[slug];
  if (!seed) throw new Error(`Unknown exam slug: ${slug}`);

  const { supabase, ai } = getClients(PROJECT_ROOT);
  console.log(`\n=== Processing ${seed.title} (${dryRun ? "DRY RUN" : "LIVE DB"}) ===`);

  // 1. Gather official PDFs + web text
  const pdfDocs = await extractLocalPdfs(slug);
  console.log(`Found ${pdfDocs.length} local official PDF(s) in scripts/exam_pipeline/sources/${slug}/`);

  const webDocs = [];
  for (const url of seed.baseline_urls) {
    const text = await fetchOfficialWebText(url);
    if (text) {
      webDocs.push({
        source_title: `Official Web (${new URL(url).hostname})`,
        source_url: url,
        version_year: "2026",
        section_tag: "official_web",
        text,
      });
    }
  }

  const allDocs = [...pdfDocs, ...webDocs];
  const combinedText = allDocs.map((d) => `[${d.source_title}]\n${d.text}`).join("\n\n");

  // 2. Generate Guide & Syllabus
  console.log("Structuring Guide (What it is, History, Benefits, Eligibility, Rules) & Syllabus...");
  const structured = await generateExamGuideAndSyllabus(ai, seed, combinedText);

  if (dryRun) {
    console.log("Dry-run structured preview:", {
      syllabus_count: structured.syllabus_nodes?.length || 0,
      pyqs_count: structured.pyq_papers?.length || 0,
      has_history: Boolean(structured.history),
      has_rules: Boolean(structured.rules_and_regulations),
    });
    return;
  }

  // 3. Upsert exam_resources in DRAFT mode
  const { data: examRow, error: examErr } = await supabase
    .from("exam_resources")
    .upsert(
      {
        slug: seed.slug,
        title: seed.title,
        short_name: seed.short_name,
        category: seed.category,
        status: "draft",
        version_label: seed.version_label,
        conducting_body: seed.conducting_body,
        official_urls: seed.official_urls,
        what_is_it: structured.what_is_it || "",
        history: structured.history || "",
        benefits: structured.benefits || "",
        eligibility: structured.eligibility || "",
        rules_and_regulations: structured.rules_and_regulations || "",
        exam_pattern_json: structured.exam_pattern_json || {},
        updated_at: new Date().toISOString(),
      },
      { onConflict: "slug" }
    )
    .select()
    .single();

  if (examErr) throw examErr;
  const examId = examRow.id;
  console.log(`Upserted exam_resources id=${examId} (status=draft)`);

  // 4. Store source chunks
  const insertedChunkIds = [];
  for (const doc of allDocs) {
    const parts = chunkText(doc.text);
    for (let i = 0; i < parts.length; i++) {
      const content = parts[i];
      const content_hash = sha256(content);
      const { data: chunkData } = await supabase
        .from("exam_source_chunks")
        .upsert(
          {
            exam_id: examId,
            source_title: doc.source_title,
            source_url: doc.source_url,
            version_year: doc.version_year,
            section_tag: doc.section_tag,
            chunk_index: i,
            content,
            content_hash,
          },
          { onConflict: "exam_id,content_hash" }
        )
        .select("id")
        .single();
      if (chunkData?.id) insertedChunkIds.push(chunkData.id);
    }
  }
  console.log(`Stored ${insertedChunkIds.length} source chunk(s).`);

  // 5. Insert syllabus nodes (replace draft nodes cleanly if none exist yet)
  const { data: existingNodes } = await supabase
    .from("exam_syllabus_nodes")
    .select("*")
    .eq("exam_id", examId);

  let nodes = existingNodes || [];
  if (nodes.length === 0 && Array.isArray(structured.syllabus_nodes)) {
    const toInsert = structured.syllabus_nodes.map((n, idx) => ({
      exam_id: examId,
      node_type: n.node_type || "module",
      title: n.title,
      weightage_pct: n.weightage_pct ?? null,
      key_concepts: n.key_concepts || [],
      study_notes: n.study_notes || "",
      sort_order: idx + 1,
    }));
    const { data: createdNodes, error: nodeErr } = await supabase
      .from("exam_syllabus_nodes")
      .insert(toInsert)
      .select();
    if (nodeErr) throw nodeErr;
    nodes = createdNodes || [];
  }
  console.log(`Syllabus nodes ready: ${nodes.length}`);

  // 6. Insert PYQ metadata
  if (Array.isArray(structured.pyq_papers) && structured.pyq_papers.length > 0) {
    const { data: existingPyqs } = await supabase
      .from("exam_pyq_papers")
      .select("year, title")
      .eq("exam_id", examId);
    const existingSet = new Set((existingPyqs || []).map((p) => `${p.year}-${p.title}`));
    const freshPyqs = structured.pyq_papers
      .filter((p) => !existingSet.has(`${p.year}-${p.title}`))
      .map((p) => ({ exam_id: examId, ...p }));
    if (freshPyqs.length > 0) {
      await supabase.from("exam_pyq_papers").insert(freshPyqs);
    }
  }

  // 7. Generate & Blind-Solve Verify Questions per syllabus node
  let verifiedTotal = 0;
  let rejectedTotal = 0;
  for (const node of nodes) {
    const generated = await generateGroundedQuestions(ai, seed, node, combinedText || node.study_notes, questionsPerNode);
    for (let i = 0; i < generated.length; i++) {
      const q = generated[i];
      const verdict = await blindVerifyQuestion(ai, q, seed);
      const access_tier = i < Math.max(1, Math.floor(generated.length / 2)) ? "free" : "paid";
      const content_hash = sha256(`${slug}:${q.stem}`);

      if (verdict.passed) verifiedTotal++;
      else rejectedTotal++;

      await supabase.from("exam_questions").upsert(
        {
          exam_id: examId,
          syllabus_node_id: node.id,
          source_chunk_id: insertedChunkIds[0] || null,
          source_type: "ai_grounded",
          question_type: q.question_type || "mcq",
          stem: q.stem,
          options_json: q.options_json || [],
          answer_json: q.answer_json || {},
          explanation_md: q.explanation_md || "",
          marks: q.marks || 1,
          negative_marks: q.negative_marks || 0,
          difficulty: q.difficulty || "medium",
          access_tier,
          verification_status: verdict.passed ? "verified" : "rejected",
          verification_notes: verdict.reason,
          content_hash,
        },
        { onConflict: "exam_id,content_hash" }
      );
    }
  }

  // 8. Add Deterministic Spatial SVG Questions (100% accurate)
  const spatialQuestions = [
    ...generatePolygonSymmetryQuestions(),
    ...generateGridAreaRatioQuestions(),
  ];
  for (const sq of spatialQuestions) {
    await supabase.from("exam_questions").upsert(
      {
        exam_id: examId,
        syllabus_node_id: nodes[0]?.id || null,
        ...sq,
      },
      { onConflict: "exam_id,content_hash" }
    );
  }

  console.log(
    `Finished ${seed.short_name}: ${verifiedTotal} verified AI questions, ${rejectedTotal} auto-rejected, ${spatialQuestions.length} deterministic SVG questions.`
  );
}

async function main() {
  const opts = parseArgs();
  const targets = opts.exam === "all" ? Object.keys(EXAM_SEEDS) : [opts.exam];
  for (const slug of targets) {
    await processExam(slug, opts);
  }
}

main().catch((err) => {
  console.error("Pipeline error:", err);
  process.exit(1);
});
