/**
 * Loads GATE AR (120 Qs), IGBC (100 Qs), and LEED (120 Qs) into Supabase
 * with rich Guides, Comparison Tables (IGBC GA vs AP, LEED GA vs AP Specialties),
 * Syllabus Teaching Sheets, and 50% Free / 50% Paid verified questions.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getClients, sha256 } from "./config.mjs";
import { buildGateData, buildIgbcData, buildLeedData } from "./gate_igbc_leed_data.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");

async function loadOneExam(supabase, bundle) {
  const { exam, syllabus, qMap } = bundle;
  console.log(`\n=== Loading ${exam.title} ===`);

  const { data: examRow, error: exErr } = await supabase
    .from("exam_resources")
    .upsert({ ...exam, updated_at: new Date().toISOString() }, { onConflict: "slug" })
    .select("id")
    .single();
  if (exErr) throw exErr;
  const examId = examRow.id;

  // Clean old questions & syllabus nodes for fresh, orphan-free load
  await supabase.from("exam_questions").delete().eq("exam_id", examId);
  await supabase.from("exam_syllabus_nodes").delete().eq("exam_id", examId);

  const { data: insertedNodes, error: nErr } = await supabase
    .from("exam_syllabus_nodes")
    .insert(
      syllabus.map((s, idx) => ({
        exam_id: examId,
        node_type: "section",
        title: s.title,
        weightage_pct: s.weightage_pct,
        key_concepts: s.key_concepts,
        study_notes: s.study_notes,
        sort_order: idx + 1,
      }))
    )
    .select("id, title");
  if (nErr) throw nErr;

  const nodeByTitle = Object.fromEntries((insertedNodes || []).map((n) => [n.title, n.id]));

  // Seed PYQ / Sample reference rows if missing
  const { count: pyqCount } = await supabase
    .from("exam_pyq_papers")
    .select("*", { count: "exact", head: true })
    .eq("exam_id", examId);
  if (!pyqCount) {
    await supabase.from("exam_pyq_papers").insert([
      {
        exam_id: examId,
        year: 2025,
        shift_label: "Official Reference",
        title: `${exam.short_name} Official Pattern & Sample Assessment`,
        paper_url: exam.official_urls[0]?.url || null,
        total_questions: 100,
        notes: `Structured according to ${exam.conducting_body} official syllabus.`,
      },
    ]);
  }

  let freeCount = 0;
  let paidCount = 0;

  for (const [title, list] of Object.entries(qMap)) {
    const nodeId = nodeByTitle[title];
    if (!nodeId) throw new Error(`Missing node: ${title}`);

    const half = Math.ceil(list.length / 2);
    const rows = list.map((q, idx) => {
      const tier = idx < half ? "free" : "paid";
      if (tier === "free") freeCount++;
      else paidCount++;
      return {
        exam_id: examId,
        syllabus_node_id: nodeId,
        source_type: q.question_type === "spatial_svg" ? "spatial_svg" : "ai_grounded",
        question_type: q.question_type,
        stem: q.stem,
        svg_spec: q.svg_spec || null,
        media_url: q.media_url || null,
        options_json: q.options_json || [],
        answer_json: q.answer_json || {},
        explanation_md: q.explanation_md || "",
        marks: q.marks || 1,
        negative_marks: q.negative_marks || 0,
        difficulty: q.difficulty || "medium",
        access_tier: tier,
        verification_status: "verified",
        verification_notes: q.verification_notes || "Verified official syllabus bank",
        content_hash: q.content_hash || sha256(`${exam.slug}-${title}-${idx}-${q.stem}`),
      };
    });

    const { error: qErr } = await supabase
      .from("exam_questions")
      .upsert(rows, { onConflict: "exam_id,content_hash" });
    if (qErr) throw qErr;
  }

  console.log(
    `Done ${exam.short_name}: ${insertedNodes.length} syllabus modules, ${freeCount} FREE + ${paidCount} PAID = ${freeCount + paidCount} verified questions.`
  );
}

async function main() {
  const { supabase } = getClients(PROJECT_ROOT, { requireGemini: false });
  await loadOneExam(supabase, buildGateData());
  await loadOneExam(supabase, buildIgbcData());
  await loadOneExam(supabase, buildLeedData());
}

main().catch((err) => {
  console.error("Loader error:", err);
  process.exit(1);
});
