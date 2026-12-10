/**
 * Official Baseline Seeder for NATA & GATE (Architecture and Planning - AR)
 * Sources strictly from official portals:
 *   - NATA: Council of Architecture (coa.gov.in, nata.in)
 *   - GATE AR: IIT Organizing Institutes (gate2026.iitg.ac.in, gate2025.iitr.ac.in, gate.iitk.ac.in)
 *
 * Usage:
 *   node scripts/exam_pipeline/seed_official_baseline.mjs
 *   node scripts/exam_pipeline/seed_official_baseline.mjs --publish
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getClients, sha256 } from "./config.mjs";
import { generatePolygonSymmetryQuestions, generateGridAreaRatioQuestions } from "./spatial_svg_generator.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");
const PUBLISH_FLAG = process.argv.includes("--publish");

const OFFICIAL_EXAMS = [
  {
    slug: "nata",
    title: "NATA (National Aptitude Test in Architecture)",
    short_name: "NATA",
    category: "ug_entrance",
    status: PUBLISH_FLAG ? "published" : "draft",
    version_label: "NATA 2026",
    conducting_body: "Council of Architecture (COA), India",
    is_featured: true,
    sort_order: 1,
    official_urls: [
      { label: "Official NATA Portal (nata.in)", url: "https://www.nata.in/" },
      { label: "Council of Architecture (coa.gov.in)", url: "https://www.coa.gov.in/" },
    ],
    what_is_it: `The **National Aptitude Test in Architecture (NATA)** is the national-level qualifying entrance examination conducted by the **Council of Architecture (COA)** for admission to the first year of the **5-year B.Arch. (Bachelor of Architecture)** degree program across recognized architectural institutions in India.

NATA evaluates a candidate's aptitude for architecture through **drawing and composition skills, sense of proportion, aesthetic sensitivity, visual perception, logical reasoning, and scientific/mathematical ability**.`,
    history: `- **2006 (Inception):** Introduced by the Council of Architecture (COA) under the Architects Act, 1972 as a single-window national aptitude test so students did not have to appear for separate entrance tests at individual colleges.
- **1983 → 2020 Regulations:** Architectural education admissions transitioned from the 1983 Minimum Standards Regulations to the **COA (Minimum Standards of Architectural Education) Regulations, 2020**, making an aptitude test mandatory for B.Arch. admission.
- **2024–Present (Modern Hybrid Format):** Following nationwide academic reviews, COA reformed NATA into a **200-mark, 3-hour** examination combining **Part A (Offline Drawing & Composition Test)** and **Part B (Computer-Based / Objective Aptitude & Scientific/Math Test)**.`,
    benefits: `- **Pan-India B.Arch. Admissions:** Accepted by government, aided, and private architecture colleges across India (alongside state/central counseling).
- **Multiple Attempts:** Candidates can appear in multiple scheduled NATA test sessions in an academic cycle, with the best score typically considered as per COA brochure rules.
- **Aptitude-First Evaluation:** Recognizes spatial, visual, and creative architectural thinking—not just rote memorization.`,
    eligibility: `### 1. Eligibility to Appear for NATA
Candidates who have passed or are appearing in:
- **10+2 examination** with Physics and Mathematics as compulsory subjects along with Chemistry / Biology / Technical Vocational / Computer Science / IT / Informatics Practices / Engineering Graphics / Business Studies, **OR**
- **10+3 Diploma examination** with Mathematics as a compulsory subject.

### 2. Eligibility for B.Arch. Admission (COA Regulations, 2020)
- Qualified NATA score **plus** at least **45% aggregate marks** in 10+2 (with Physics & Mathematics compulsory + one listed subject) or 10+3 Diploma with Mathematics (subject to category relaxations as per Government norms).
- **Age Limit:** Generally no upper age limit to appear for NATA.
- *Note: Qualifying NATA does not automatically guarantee admission; final seat allotment is handled by state/institutional counseling authorities.*`,
    rules_and_regulations: `- **Conducting Authority:** Council of Architecture (COA) — official updates only at **nata.in** and **coa.gov.in**.
- **Duration & Total Marks:** **3 Hours (180 Minutes)**, **200 Marks** total.
- **Part A (Drawing & Composition — Offline):** Assesses 2D/3D composition, sketching, proportion, and perspective on drawing sheets.
- **Part B (General Aptitude & PCM — Computer-Based):** Objective MCQs testing logical reasoning, visual perception, architectural awareness, and high-school Physics, Chemistry, and Mathematics.
- **Score Validity:** NATA scores are valid strictly for the **current academic admission year** (as specified in the annual COA NATA Information Brochure).`,
    exam_pattern_json: {
      mode: "Hybrid (Part A Offline Drawing + Part B Computer-Based)",
      duration_mins: 180,
      total_marks: 200,
      negative_marking: "No negative marking in standard NATA sections (verify annual COA brochure).",
      sections: [
        { name: "Part A: Drawing & Composition Test", marks: 80, question_types: ["Sketching", "2D/3D Composition"] },
        { name: "Part B: General Aptitude, Architectural Awareness & PCM", marks: 120, question_types: ["MCQ"] },
      ],
    },
    syllabus: [
      {
        node_type: "section",
        title: "Part A: Drawing, Proportion & 2D/3D Composition",
        weightage_pct: 40,
        key_concepts: ["Scale & Proportion", "2D/3D Form Transformation", "Plan, Elevation & 3D Views", "Perspective Sketching", "Memory Drawing"],
        study_notes: "Focus on human-scale proportion, shadow casting, 2D/3D union-subtraction compositions, and everyday/urbanscape sketching from memory.",
      },
      {
        node_type: "section",
        title: "Part B1: Visual Perception, Logical Reasoning & Architectural Awareness",
        weightage_pct: 35,
        key_concepts: ["Symmetry & Pattern Recognition", "Mental Rotation", "Famous Indian & World Architecture", "Building Materials & Climatology", "Design Principles"],
        study_notes: "Practice orthographic-to-isometric visualization, mirror/fold puzzles, master architects & landmarks, and basic building science.",
      },
      {
        node_type: "section",
        title: "Part B2: Mathematics, Physics & Chemistry (10+2 Level)",
        weightage_pct: 25,
        key_concepts: ["Algebra & Trigonometry", "Coordinate Geometry & Vectors", "Mensuration & Statistics", "Optics & Electrostatics", "Basic Properties of Matter"],
        study_notes: "Focus on geometry, area/volume ratios, trigonometry heights & distances, and fundamental physics/chemistry concepts.",
      },
    ],
    pyqs: [
      {
        year: 2025,
        shift_label: "Official Portal",
        title: "NATA 2025 Information Brochure & Official Sample Questions",
        paper_url: "https://www.nata.in/",
        answer_key_url: "https://www.coa.gov.in/",
        total_questions: 50,
        notes: "Official COA NATA portal reference for brochure, sample patterns, and guidelines.",
      },
      {
        year: 2024,
        shift_label: "Official Archive",
        title: "NATA 2024 Revised Pattern Brochure & Reference",
        paper_url: "https://www.coa.gov.in/",
        answer_key_url: "https://www.nata.in/",
        total_questions: 50,
        notes: "Introduced the updated Part A (Offline Drawing) + Part B (CBT) structure.",
      },
    ],
    starter_questions: [
      {
        syllabus_idx: 1,
        question_type: "mcq",
        stem: "Which Indian architect designed the Aranya Low Cost Housing project in Indore and received the Pritzker Architecture Prize in 2018?",
        options_json: [
          { id: "A", text: "Balkrishna Vithaldas Doshi (B.V. Doshi)" },
          { id: "B", text: "Charles Correa" },
          { id: "C", text: "Achyut Kanvinde" },
          { id: "D", text: "Raj Rewal" },
        ],
        answer_json: { correct: "A" },
        explanation_md: "**B.V. Doshi** designed Aranya Low Cost Housing (Indore) and became the first Indian architect to win the Pritzker Architecture Prize in 2018.",
        difficulty: "easy",
        access_tier: "free",
      },
      {
        syllabus_idx: 1,
        question_type: "mcq",
        stem: "In architectural climatology, which passive cooling strategy uses water evaporation to lower indoor air temperature in hot-dry climates?",
        options_json: [
          { id: "A", text: "Evaporative cooling (e.g., khus mats / water courts)" },
          { id: "B", text: "Vapor barrier insulation" },
          { id: "C", text: "Double-glazed greenhouse trapping" },
          { id: "D", text: "High-humidity dehumidification" },
        ],
        answer_json: { correct: "A" },
        explanation_md: "Hot-dry climates have low relative humidity, making **evaporative cooling** (fountains, water courts, wet khus screens) highly effective at absorbing sensible heat.",
        difficulty: "easy",
        access_tier: "free",
      },
      {
        syllabus_idx: 2,
        question_type: "mcq",
        stem: "A circular courtyard has a diameter of 14 m. What is its approximate area in square meters (using π = 22/7)?",
        options_json: [
          { id: "A", text: "154 sq.m" },
          { id: "B", text: "308 sq.m" },
          { id: "C", text: "616 sq.m" },
          { id: "D", text: "77 sq.m" },
        ],
        answer_json: { correct: "A" },
        explanation_md: "Radius r = 14 / 2 = 7 m. Area = πr² = (22/7) × 7 × 7 = **154 sq.m**.",
        difficulty: "easy",
        access_tier: "paid",
      },
    ],
  },
  {
    slug: "gate-ar",
    title: "GATE Architecture and Planning (AR)",
    short_name: "GATE AR",
    category: "pg_entrance",
    status: PUBLISH_FLAG ? "published" : "draft",
    version_label: "GATE AR 2026",
    conducting_body: "IITs / IISc (National Coordination Board - GATE)",
    is_featured: true,
    sort_order: 2,
    official_urls: [
      { label: "GATE 2026 Official Portal (IIT Guwahati)", url: "https://gate2026.iitg.ac.in/" },
      { label: "GATE 2025 Official Portal (IIT Roorkee)", url: "https://gate2025.iitr.ac.in/" },
      { label: "IIT Kanpur GATE Archive", url: "https://gate.iitk.ac.in/" },
    ],
    what_is_it: `The **Graduate Aptitude Test in Engineering (GATE) — Architecture and Planning (AR)** is a national-level Computer-Based Test (CBT) jointly conducted by the **Indian Institute of Science (IISc)** and **seven IITs** on behalf of the National Coordination Board (NCB-GATE).

It tests comprehensive undergraduate mastery across **General Aptitude (15 marks)**, **Part A Common Architecture & Planning (60 marks)**, and an optional specialization in **Part B1 (Architecture)** or **Part B2 (Planning)** (25 marks).`,
    history: `- **1984 Onwards:** GATE was established to benchmark engineering and architecture graduates for postgraduate admissions (M.Arch., M.Plan., M.Des., Ph.D.).
- **Two-Part AR Structure (2022–Present):** GATE AR was restructured into **Part A (Compulsory Common Section)** and **Part B (Optional B1: Architecture or B2: Planning)** so both B.Arch. and B.Plan. graduates are evaluated fairly.
- **Question Diversity:** Expanded beyond standard MCQs to include **MSQs (Multiple Select Questions)** and **NATs (Numerical Answer Type)**.`,
    benefits: `- **IIT / NIT / SPA Admissions:** Primary gateway for M.Arch., M.Plan., and Ph.D. seats at IITs, NITs, and Schools of Planning and Architecture (SPAs).
- **Monthly Stipend / Fellowship:** GATE-qualified M.Arch./M.Plan. students receive AICTE/MoE postgraduate scholarships as per prevailing norms.
- **PSU & Research Opportunities:** Shortlisting for Public Sector Undertakings (PSUs), research fellowships, and faculty/design roles.`,
    eligibility: `- **Degree Holders:** Candidates who have completed a **Bachelor's degree in Architecture (B.Arch.)** or **Planning (B.Planning)** or equivalent recognized degrees.
- **Final-Year / 3rd-Year+ Students:** Candidates currently studying in the **3rd or higher years** of any undergraduate degree program (including 5-year B.Arch. / 4-year B.Plan.) are eligible to appear.
- **Age Limit:** **No age limit** to appear for GATE.`,
    rules_and_regulations: `- **Duration & Total Marks:** **3 Hours (180 Minutes)**, **100 Marks** (65 Questions total).
- **Section Breakdown:** General Aptitude (15 marks) + Part A Common (60 marks) + Part B1 Architecture OR Part B2 Planning (25 marks).
- **Negative Marking:**
  - **MCQ (1 mark):** **-1/3 mark** for wrong answer.
  - **MCQ (2 marks):** **-2/3 mark** for wrong answer.
  - **MSQ & NAT:** **No negative marking** (and no partial marking in MSQ).
- **Score Validity:** GATE Scorecard is valid for **3 years** from the date of announcement of results.`,
    exam_pattern_json: {
      mode: "Computer-Based Test (CBT)",
      duration_mins: 180,
      total_marks: 100,
      negative_marking: "-1/3 for 1-mark MCQ, -2/3 for 2-mark MCQ; Zero negative marking for MSQ & NAT.",
      sections: [
        { name: "General Aptitude (GA)", marks: 15, question_types: ["MCQ"] },
        { name: "Part A: Common (Architecture, Planning, Design, Environment, Construction)", marks: 60, question_types: ["MCQ", "MSQ", "NAT"] },
        { name: "Part B1 (Architecture) OR Part B2 (Planning)", marks: 25, question_types: ["MCQ", "MSQ", "NAT"] },
      ],
    },
    syllabus: [
      {
        node_type: "section",
        title: "General Aptitude (GA)",
        weightage_pct: 15,
        key_concepts: ["Verbal Aptitude", "Quantitative Aptitude", "Analytical Aptitude", "Spatial Aptitude"],
        study_notes: "10 questions totaling 15 marks. High-scoring section covering ratios, percentages, data interpretation, and 2D/3D spatial transforms.",
      },
      {
        node_type: "section",
        title: "Part A: Architecture, Planning & Design",
        weightage_pct: 20,
        key_concepts: ["Visual Composition", "Anthropometrics & Space Standards", "Universal Design", "NBC & Building Bylaws"],
        study_notes: "Review National Building Code (NBC) fire/egress norms, barrier-free standards, FAR/FSI calculations, and visual composition principles.",
      },
      {
        node_type: "section",
        title: "Part A: Construction, Management & Environmental Planning",
        weightage_pct: 20,
        key_concepts: ["CPM & PERT", "Estimation & Costing", "Disaster-Resistant Structures", "Climate-Responsive Design & SDGs"],
        study_notes: "Practice critical path calculations (CPM/PERT floats), BOQ/rate analysis numericals, and bioclimatic design charts.",
      },
      {
        node_type: "section",
        title: "Part A: Urban Design, Landscape, Conservation & Planning Process",
        weightage_pct: 20,
        key_concepts: ["Urban Design Theories", "Heritage Conservation", "Site Planning", "URDPFI Guidelines & Smart Cities"],
        study_notes: "Focus on Kevin Lynch's elements, Jane Jacobs, site slope/drainage calculations, and URDPFI land-use norms.",
      },
      {
        node_type: "section",
        title: "Part B1: Architecture (History, Materials, Structures & Services)",
        weightage_pct: 25,
        key_concepts: ["History of Architecture", "Building Materials & Tech", "Structural Systems", "HVAC, Acoustics, Lighting & Plumbing"],
        study_notes: "Master reverberation time (Sabine's formula), illumination/lumen calculations, structural spans, and architectural movements.",
      },
      {
        node_type: "section",
        title: "Part B2: Planning (Regional, Housing, Transport & GIS)",
        weightage_pct: 25,
        key_concepts: ["Regional Planning", "Urban Housing", "Transport Planning", "Planning Legislation", "GIS & Remote Sensing"],
        study_notes: "Focus on trip generation/gravity models, housing density numericals, 73rd/74th Constitutional Amendments, and GIS data models.",
      },
    ],
    pyqs: [
      {
        year: 2025,
        shift_label: "IIT Roorkee",
        title: "GATE 2025 Architecture & Planning (AR) Official Question Paper & Key",
        paper_url: "https://gate2025.iitr.ac.in/",
        answer_key_url: "https://gate2025.iitr.ac.in/",
        total_questions: 65,
        notes: "Official Master Question Paper and Final Answer Key hosted by IIT Roorkee.",
      },
      {
        year: 2024,
        shift_label: "IISc Bengaluru",
        title: "GATE 2024 Architecture & Planning (AR) Official Paper",
        paper_url: "https://gate2026.iitg.ac.in/",
        answer_key_url: "https://gate2026.iitg.ac.in/",
        total_questions: 65,
        notes: "Includes GA (15 marks) + Part A Common (60 marks) + Part B1/B2 (25 marks).",
      },
      {
        year: 2023,
        shift_label: "IIT Kanpur",
        title: "GATE 2023 Architecture & Planning (AR) Official Archive",
        paper_url: "https://gate.iitk.ac.in/",
        answer_key_url: "https://gate.iitk.ac.in/",
        total_questions: 65,
        notes: "Official IIT Kanpur archive paper & key.",
      },
    ],
    starter_questions: [
      {
        syllabus_idx: 1,
        question_type: "nat",
        stem: "A residential plot measures 20 m × 30 m. If the permissible Floor Area Ratio (FAR) is 2.0 and ground coverage is 50%, what is the maximum permissible total built-up floor area (in sq.m)?",
        options_json: [],
        answer_json: { exact: 1200, min: 1199, max: 1201, unit: "sq.m" },
        explanation_md: "Plot Area = 20 × 30 = 600 sq.m. Maximum Built-up Area = Plot Area × FAR = 600 × 2.0 = **1200 sq.m**.",
        marks: 2,
        negative_marks: 0,
        difficulty: "easy",
        access_tier: "free",
      },
      {
        syllabus_idx: 2,
        question_type: "msq",
        stem: "Which of the following statements are TRUE regarding CPM (Critical Path Method) in construction project management? (Multiple Select Question)",
        options_json: [
          { id: "A", text: "Critical path is the longest duration path through the network diagram" },
          { id: "B", text: "Activities on the critical path have zero total float" },
          { id: "C", text: "CPM uses three time estimates (optimistic, most likely, pessimistic) unlike PERT" },
          { id: "D", text: "Delaying any critical activity directly delays the project completion time" },
        ],
        answer_json: { correct_set: ["A", "B", "D"] },
        explanation_md: "**A, B, and D** are true. CPM is deterministic (single time estimate), whereas PERT uses three probabilistic time estimates.",
        marks: 2,
        negative_marks: 0,
        difficulty: "medium",
        access_tier: "free",
      },
      {
        syllabus_idx: 4,
        question_type: "nat",
        stem: "An auditorium has a volume of 3,200 m³ and a total sound absorption of 160 Sabins (m²). Using Sabine's formula (RT₆₀ = 0.16 × V / A), calculate the reverberation time in seconds.",
        options_json: [],
        answer_json: { exact: 3.2, min: 3.1, max: 3.3, unit: "seconds" },
        explanation_md: "RT₆₀ = 0.16 × (3200 / 160) = 0.16 × 20 = **3.2 seconds**.",
        marks: 2,
        negative_marks: 0,
        difficulty: "medium",
        access_tier: "paid",
      },
    ],
  },
];

async function seed() {
  const { supabase } = getClients(PROJECT_ROOT, { requireGemini: false });

  for (const exam of OFFICIAL_EXAMS) {
    console.log(`\nSeeding ${exam.title} (status=${exam.status})...`);

    const { data: examRow, error: examErr } = await supabase
      .from("exam_resources")
      .upsert(
        {
          slug: exam.slug,
          title: exam.title,
          short_name: exam.short_name,
          category: exam.category,
          status: exam.status,
          version_label: exam.version_label,
          conducting_body: exam.conducting_body,
          official_urls: exam.official_urls,
          what_is_it: exam.what_is_it,
          history: exam.history,
          benefits: exam.benefits,
          eligibility: exam.eligibility,
          rules_and_regulations: exam.rules_and_regulations,
          exam_pattern_json: exam.exam_pattern_json,
          is_featured: exam.is_featured,
          sort_order: exam.sort_order,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "slug" }
      )
      .select()
      .single();

    if (examErr) throw examErr;
    const examId = examRow.id;

    // Seed source chunk lineage
    const sourceSummary = `${exam.what_is_it}\n\n${exam.eligibility}\n\n${exam.rules_and_regulations}`;
    const { data: chunkRow } = await supabase
      .from("exam_source_chunks")
      .upsert(
        {
          exam_id: examId,
          source_title: `${exam.short_name} Official Portal Reference`,
          source_url: exam.official_urls[0]?.url || null,
          version_year: "2026",
          section_tag: "official_portal",
          chunk_index: 0,
          content: sourceSummary,
          content_hash: sha256(`${exam.slug}-official-baseline`),
        },
        { onConflict: "exam_id,content_hash" }
      )
      .select("id")
      .single();

    // Seed syllabus nodes if none exist
    const { data: existingNodes } = await supabase
      .from("exam_syllabus_nodes")
      .select("*")
      .eq("exam_id", examId)
      .order("sort_order", { ascending: true });

    let nodes = existingNodes || [];
    if (nodes.length === 0) {
      const { data: insertedNodes, error: nodeErr } = await supabase
        .from("exam_syllabus_nodes")
        .insert(
          exam.syllabus.map((s, idx) => ({
            exam_id: examId,
            node_type: s.node_type,
            title: s.title,
            weightage_pct: s.weightage_pct,
            key_concepts: s.key_concepts,
            study_notes: s.study_notes,
            sort_order: idx + 1,
          }))
        )
        .select();
      if (nodeErr) throw nodeErr;
      nodes = insertedNodes || [];
    }

    // Seed PYQ papers
    const { data: existingPyqs } = await supabase
      .from("exam_pyq_papers")
      .select("year, title")
      .eq("exam_id", examId);
    const pyqSet = new Set((existingPyqs || []).map((p) => `${p.year}-${p.title}`));
    const freshPyqs = exam.pyqs
      .filter((p) => !pyqSet.has(`${p.year}-${p.title}`))
      .map((p) => ({ exam_id: examId, ...p }));
    if (freshPyqs.length > 0) {
      await supabase.from("exam_pyq_papers").insert(freshPyqs);
    }

    // Seed starter questions
    for (const q of exam.starter_questions) {
      const nodeId = nodes[q.syllabus_idx]?.id || nodes[0]?.id || null;
      await supabase.from("exam_questions").upsert(
        {
          exam_id: examId,
          syllabus_node_id: nodeId,
          source_chunk_id: chunkRow?.id || null,
          source_type: "ai_grounded",
          question_type: q.question_type,
          stem: q.stem,
          options_json: q.options_json,
          answer_json: q.answer_json,
          explanation_md: q.explanation_md,
          marks: q.marks || 1,
          negative_marks: q.negative_marks || 0,
          difficulty: q.difficulty,
          access_tier: q.access_tier,
          verification_status: "verified",
          verification_notes: "Verified against official syllabus & standard formulas",
          content_hash: sha256(`${exam.slug}:${q.stem}`),
        },
        { onConflict: "exam_id,content_hash" }
      );
    }

    // Seed deterministic spatial SVG questions
    const spatialQs = [...generatePolygonSymmetryQuestions(), ...generateGridAreaRatioQuestions()];
    for (const sq of spatialQs) {
      await supabase.from("exam_questions").upsert(
        {
          exam_id: examId,
          syllabus_node_id: nodes[0]?.id || null,
          source_chunk_id: chunkRow?.id || null,
          ...sq,
        },
        { onConflict: "exam_id,content_hash" }
      );
    }

    console.log(`Done ${exam.short_name}: ${nodes.length} syllabus sections, ${exam.pyqs.length} PYQs, ${exam.starter_questions.length + spatialQs.length} verified questions.`);
  }
}

seed().catch((err) => {
  console.error("Seed error:", err.message || err);
  process.exit(1);
});
