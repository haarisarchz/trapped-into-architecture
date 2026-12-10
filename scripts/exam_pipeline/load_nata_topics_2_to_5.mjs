/**
 * Loads 200 verified NATA Part B questions (50 each for Topics 2, 3, 4, 5) into Supabase.
 * Combined with Topics 1 & 6 (50 each), this gives 300 verified NATA questions total.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getClients } from "./config.mjs";
import {
  generateTopic2LogicalQuestions,
  generateTopic3AwarenessQuestions,
  generateTopic4MaterialsClimateQuestions,
  generateTopic5DesignColourQuestions,
} from "./nata_topics_2_to_5.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");

async function main() {
  const { supabase } = getClients(PROJECT_ROOT, { requireGemini: false });

  const { data: examRow, error: examErr } = await supabase
    .from("exam_resources")
    .select("id")
    .eq("slug", "nata")
    .single();

  if (examErr || !examRow) {
    throw new Error("NATA exam_resources row not found.");
  }
  const examId = examRow.id;

  const { data: nodes, error: nodeErr } = await supabase
    .from("exam_syllabus_nodes")
    .select("id, title")
    .eq("exam_id", examId);
  if (nodeErr) throw nodeErr;

  const nodeByTitle = Object.fromEntries((nodes || []).map((n) => [n.title, n.id]));

  const batches = [
    { title: "Logical & Analytical Reasoning", questions: generateTopic2LogicalQuestions() },
    { title: "Architectural Awareness & History", questions: generateTopic3AwarenessQuestions() },
    { title: "Building Materials, Construction & Climatology", questions: generateTopic4MaterialsClimateQuestions() },
    { title: "Design Sensitivity & Colour Theory", questions: generateTopic5DesignColourQuestions() },
  ];

  for (const batch of batches) {
    const nodeId = nodeByTitle[batch.title];
    if (!nodeId) {
      throw new Error(`Missing syllabus node: ${batch.title}`);
    }

    const rows = batch.questions.map((q) => ({
      exam_id: examId,
      syllabus_node_id: nodeId,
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
      verification_notes: "Curated & verified NATA Part B bank",
      content_hash: q.content_hash,
    }));

    const { error } = await supabase
      .from("exam_questions")
      .upsert(rows, { onConflict: "exam_id,content_hash" });
    if (error) throw error;

    console.log(`Loaded ${rows.length} verified questions into "${batch.title}".`);
  }

  // Verify final counts per syllabus node
  const { data: allQs } = await supabase
    .from("exam_questions")
    .select("syllabus_node_id, verification_status")
    .eq("exam_id", examId);

  const counts = {};
  for (const q of allQs || []) {
    counts[q.syllabus_node_id] = (counts[q.syllabus_node_id] || 0) + 1;
  }

  console.log("\n=== NATA Question Counts in Supabase ===");
  let total = 0;
  for (const n of nodes || []) {
    const c = counts[n.id] || 0;
    total += c;
    console.log(`- ${n.title}: ${c}`);
  }
  console.log(`Total NATA questions: ${total}`);
}

main().catch((err) => {
  console.error("Error loading Topics 2-5:", err);
  process.exit(1);
});
