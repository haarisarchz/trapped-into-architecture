/**
 * Assembles 8 Non-Overlapping Full-Length NATA Part B Mock Papers (4 Free + 4 Paid)
 * and 12 Section-Wise Papers (6 Free + 6 Paid) into `exam_papers` & `exam_paper_questions`.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getClients } from "./config.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");

async function main() {
  const { supabase } = getClients(PROJECT_ROOT, { requireGemini: false });
  const { data: exam } = await supabase.from("exam_resources").select("id").eq("slug", "nata").single();
  if (!exam) throw new Error("NATA not found");
  const examId = exam.id;

  const { data: nodes } = await supabase
    .from("exam_syllabus_nodes")
    .select("id, node_type, title")
    .eq("exam_id", examId)
    .neq("node_type", "part_a")
    .order("sort_order", { ascending: true });

  const { data: qs, error: qErr } = await supabase
    .from("exam_questions")
    .select("id, syllabus_node_id, question_type, difficulty, access_tier")
    .eq("exam_id", examId)
    .eq("verification_status", "verified")
    .neq("question_type", "drawing_prompt")
    .order("created_at", { ascending: true });
  if (qErr) throw qErr;

  const freeNcqs = qs.filter((q) => q.access_tier === "free" && q.question_type === "nat");
  const freeMcqs = qs.filter((q) => q.access_tier === "free" && q.question_type !== "nat");
  const paidNcqs = qs.filter((q) => q.access_tier === "paid" && q.question_type === "nat");
  const paidMcqs = qs.filter((q) => q.access_tier === "paid" && q.question_type !== "nat");

  const papersToBuild = [];

  // 4 Free Full Mocks (Mock 1 = free_guest, Mocks 2-4 = free_registered)
  for (let m = 0; m < 4; m++) {
    const mcqs = freeMcqs.slice(m * 42, (m + 1) * 42);
    const ncqs = freeNcqs.slice(m * 8, (m + 1) * 8);
    if (mcqs.length + ncqs.length >= 40) {
      papersToBuild.push({
        slug: `nata-full-mock-${m + 1}`,
        title: `NATA Part B Full Mock Paper ${m + 1}`,
        paper_type: "full_mock",
        access_tier: m === 0 ? "free_guest" : "free_registered",
        duration_mins: 90,
        total_marks: 120,
        price_inr: 0,
        sort_order: m + 1,
        qIds: [...mcqs, ...ncqs].map((q) => q.id),
      });
    }
  }

  // 4 Paid Full Mocks (Mocks 5-8 = paid)
  for (let m = 0; m < 4; m++) {
    const mcqs = paidMcqs.slice(m * 42, (m + 1) * 42);
    const ncqs = paidNcqs.slice(m * 8, (m + 1) * 8);
    if (mcqs.length + ncqs.length >= 40) {
      papersToBuild.push({
        slug: `nata-full-mock-${m + 5}`,
        title: `NATA Part B Full Mock Paper ${m + 5} (Advanced)`,
        paper_type: "full_mock",
        access_tier: "paid",
        duration_mins: 90,
        total_marks: 120,
        price_inr: 49,
        sort_order: m + 5,
        qIds: [...mcqs, ...ncqs].map((q) => q.id),
      });
    }
  }

  // 12 Section-Wise Papers (2 per topic: Set A Free + Set B Paid)
  let sOrder = 10;
  for (const node of nodes || []) {
    const topicFree = qs.filter((q) => q.syllabus_node_id === node.id && q.access_tier === "free").slice(0, 25);
    const topicPaid = qs.filter((q) => q.syllabus_node_id === node.id && q.access_tier === "paid").slice(0, 25);

    papersToBuild.push({
      slug: `section-${node.id.slice(0, 8)}-free`,
      title: `${node.title} — Practice Paper 1`,
      syllabus_node_id: node.id,
      paper_type: "section_paper",
      access_tier: "free_registered",
      duration_mins: 25,
      total_marks: topicFree.length * 2,
      price_inr: 0,
      sort_order: sOrder++,
      qIds: topicFree.map((q) => q.id),
    });

    papersToBuild.push({
      slug: `section-${node.id.slice(0, 8)}-paid`,
      title: `${node.title} — Advanced Paper 2`,
      syllabus_node_id: node.id,
      paper_type: "section_paper",
      access_tier: "paid",
      duration_mins: 25,
      total_marks: topicPaid.length * 2,
      price_inr: 29,
      sort_order: sOrder++,
      qIds: topicPaid.map((q) => q.id),
    });
  }

  // Upsert into exam_papers
  for (const p of papersToBuild) {
    const { data: row, error } = await supabase
      .from("exam_papers")
      .upsert(
        {
          exam_id: examId,
          syllabus_node_id: p.syllabus_node_id || null,
          slug: p.slug,
          title: p.title,
          paper_type: p.paper_type,
          access_tier: p.access_tier,
          duration_mins: p.duration_mins,
          total_marks: p.total_marks,
          question_count: p.qIds.length,
          price_inr: p.price_inr,
          sort_order: p.sort_order,
          is_published: true,
        },
        { onConflict: "exam_id,slug" }
      )
      .select("id")
      .single();

    if (error) {
      if (error.code === "PGRST205" || error.message?.includes("Could not find the table")) {
        console.log("exam_papers table not created in Supabase yet. Run supabase/migrations/20261221_create_exam_papers_tables.sql in SQL Editor, then re-run this script.");
        return;
      }
      throw error;
    }

    await supabase.from("exam_paper_questions").delete().eq("paper_id", row.id);
    if (p.qIds.length > 0) {
      await supabase.from("exam_paper_questions").insert(
        p.qIds.map((qid, idx) => ({ paper_id: row.id, question_id: qid, order_index: idx + 1 }))
      );
    }
  }

  console.log(`Successfully assembled ${papersToBuild.length} structured NATA papers!`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
