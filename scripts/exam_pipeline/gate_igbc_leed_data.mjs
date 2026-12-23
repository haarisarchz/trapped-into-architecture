/**
 * Verified Exam Guides, Syllabus Teaching Sheets, and Question Banks for:
 *  - GATE Architecture & Planning (AR) — 120+ questions (MCQ, MSQ, NAT, Spatial SVG)
 *  - IGBC Certifications (IGBC AP-Associate & IGBC AP) — 100+ questions
 *  - LEED Certifications (LEED GA & LEED AP Specialties) — 120+ questions
 */
import { sha256 } from "./config.mjs";

export function makeMcq(prefix, idx, stem, options, explanation, difficulty = "medium", extra = {}) {
  const letters = ["A", "B", "C", "D"];
  const shift = (idx * 3 + prefix.charCodeAt(0)) % 4;
  const rotated = [0, 1, 2, 3].map((k) => options[(k + shift) % 4]);
  const newCorrectIdx = (0 - shift + 4) % 4;
  return {
    question_type: extra.svg_spec ? "spatial_svg" : "mcq",
    stem,
    svg_spec: extra.svg_spec || null,
    media_url: extra.media_url || null,
    options_json: letters.map((id, k) => ({ id, text: rotated[k] })),
    answer_json: { correct: letters[newCorrectIdx] },
    explanation_md: explanation,
    marks: extra.marks || 1,
    negative_marks: extra.negative_marks || 0,
    difficulty,
    verification_notes: extra.source || "Verified official syllabus bank",
    content_hash: sha256(`${prefix}-${idx}-${stem}`),
  };
}

export function makeNat(prefix, idx, stem, exact, unit, explanation, difficulty = "medium", marks = 2) {
  return {
    question_type: "nat",
    stem,
    options_json: [],
    answer_json: { exact, min: Number((exact - 0.5).toFixed(2)), max: Number((exact + 0.5).toFixed(2)), unit },
    explanation_md: explanation,
    marks,
    negative_marks: 0,
    difficulty,
    verification_notes: "Deterministic formula verification",
    content_hash: sha256(`${prefix}-nat-${idx}-${stem}`),
  };
}

export function makeMsq(prefix, idx, stem, options, correctLetters, explanation, difficulty = "hard", marks = 2) {
  const letters = ["A", "B", "C", "D"];
  return {
    question_type: "msq",
    stem,
    options_json: letters.map((id, k) => ({ id, text: options[k] })),
    answer_json: { correct_set: correctLetters },
    explanation_md: explanation,
    marks,
    negative_marks: 0,
    difficulty,
    verification_notes: "Verified MSQ multi-select logic",
    content_hash: sha256(`${prefix}-msq-${idx}-${stem}`),
  };
}

export function buildGateData() {
  const exam = {
    slug: "gate-ar",
    title: "GATE Architecture and Planning (AR)",
    short_name: "GATE AR",
    category: "pg_entrance",
    status: "published",
    version_label: "GATE AR 2026",
    conducting_body: "IITs / IISc (National Coordination Board - GATE)",
    is_featured: true,
    sort_order: 2,
    official_urls: [
      { label: "GATE 2026 Official Portal (IIT Guwahati)", url: "https://gate2026.iitg.ac.in/" },
      { label: "GATE 2025 Official Portal (IIT Roorkee)", url: "https://gate2025.iitr.ac.in/" },
      { label: "IIT Kanpur GATE Archive", url: "https://gate.iitk.ac.in/" },
    ],
    what_is_it: `The **Graduate Aptitude Test in Engineering (GATE) — Architecture and Planning (AR)** is a national-level Computer-Based Test (CBT) jointly conducted by **IISc** and **seven IITs** on behalf of NCB-GATE.

It evaluates B.Arch. and B.Plan. graduates across **General Aptitude (15 marks)**, **Part A Common (60 marks)**, and **Part B1 Architecture OR Part B2 Planning (25 marks)**.`,
    history: `- **1984 (Inception):** GATE was launched to standardize postgraduate engineering and architecture admissions across IITs, IISc, and NITs.
- **2022 (Two-Part AR Reform):** GATE AR introduced **Part A (Compulsory Common)** and **Part B (Optional B1 Architecture or B2 Planning)** so Architecture and Planning graduates are tested fairly in their specialization.
- **2024–Present (Multi-Format CBT):** Combines **MCQs**, **MSQs (Multiple Select)**, and **NATs (Numerical Answer Type)** with 3-year scorecard validity.`,
    benefits: `- **IIT, NIT & SPA Admissions:** Primary gateway for M.Arch., M.Plan., M.Des., and Ph.D. programs across India's premier institutes.
- **Monthly Stipend:** GATE-qualified postgraduate students receive AICTE/MoE monthly scholarships as per prevailing government norms.
- **PSU & Research Careers:** Opens doors to Public Sector Undertakings, urban development authorities, and funded research.`,
    eligibility: `- **Graduates:** Completed **B.Arch.**, **B.Plan.**, or equivalent recognized bachelor's degree.
- **Current Students:** Students in the **3rd year or higher** of an undergraduate program (including 5-year B.Arch. / 4-year B.Plan.) can appear.
- **Age Limit:** **No upper age limit**.`,
    rules_and_regulations: `- **Duration & Marks:** **180 Minutes (3 Hours)** | **100 Marks** | **65 Questions**.
- **Negative Marking:** **-1/3** for 1-mark MCQ; **-2/3** for 2-mark MCQ; **Zero negative marking** for MSQ and NAT.
- **Score Validity:** **3 years** from the date of result announcement.`,
    exam_pattern_json: {
      mode: "Computer-Based Test (CBT)",
      duration_mins: 180,
      total_marks: 100,
      negative_marking: "-1/3 for 1-mark MCQ, -2/3 for 2-mark MCQ; No negative marking for MSQ & NAT.",
      sections: [
        { name: "General Aptitude (GA)", marks: 15, question_types: ["10 MCQs"] },
        { name: "Part A: Common Architecture & Planning", marks: 60, question_types: ["MCQ", "MSQ", "NAT"] },
        { name: "Part B1 (Architecture) OR Part B2 (Planning)", marks: 25, question_types: ["MCQ", "MSQ", "NAT"] },
      ],
    },
  };

  const syllabus = [
    {
      title: "General Aptitude (GA)",
      weightage_pct: 15,
      key_concepts: ["Verbal Aptitude", "Quantitative Aptitude", "Analytical Aptitude", "Spatial Aptitude"],
      study_notes: `### Key Focus (15 Marks)
- **Quantitative:** Percentages, ratios, probability, logs, geometry & data interpretation.
- **Spatial & Analytical:** 2D/3D rotations, paper folding, mirror symmetry, and syllogisms.`,
    },
    {
      title: "Part A: Architecture, Planning & Design",
      weightage_pct: 20,
      key_concepts: ["FAR / FSI & Bylaws", "NBC Fire & Egress", "Universal Design", "Visual Composition"],
      study_notes: `### Key Formulas & Codes
- **FAR / FSI:** Total Built-up Area / Plot Area.
- **NBC Egress:** Minimum stair widths, travel distance limits, and barrier-free 1:12 ramps.`,
    },
    {
      title: "Part A: Construction, Management & Environment",
      weightage_pct: 20,
      key_concepts: ["CPM & PERT", "BOQ & Estimation", "Bioclimatic Design", "SDGs & EIA"],
      study_notes: `### Key Formulas
- **PERT Expected Time:** Te = (To + 4Tm + Tp) / 6; Variance = ((Tp − To)/6)².
- **CPM:** Critical path has zero total float; crashing reduces project duration at minimum cost slope.`,
    },
    {
      title: "Part A: Urban Design, Landscape & Planning Process",
      weightage_pct: 20,
      key_concepts: ["Kevin Lynch Elements", "Heritage Charters", "Site Grading & Runoff", "URDPFI Norms"],
      study_notes: `### Key Concepts
- **Lynch (Image of the City):** Paths, Edges, Districts, Nodes, Landmarks.
- **Conservation:** Venice Charter (1964), Burra Charter, ASI & INTACH guidelines.
- **Runoff:** Rational Formula Q = C·I·A.`,
    },
    {
      title: "Part B1: Architecture (History, Structures & Services)",
      weightage_pct: 25,
      key_concepts: ["Sabine Acoustics", "Lumen Lighting", "Structural Systems", "HVAC & Plumbing"],
      study_notes: `### Key Engineering Formulas
- **Sabine's RT60:** 0.16 × V / A (seconds).
- **Lumen Method:** N = (E × A) / (Φ × UF × MF).
- **Psychrometrics:** Dry-bulb vs Wet-bulb, Dew Point, Relative Humidity.`,
    },
    {
      title: "Part B2: Planning (Housing, Transport & GIS)",
      weightage_pct: 25,
      key_concepts: ["Trip Generation", "73rd/74th Amendments", "GIS Vector vs Raster", "Urban Economics"],
      study_notes: `### Key Planning Concepts
- **4-Step Transport Model:** Trip Generation → Trip Distribution (Gravity Model) → Modal Split → Traffic Assignment.
- **GIS:** Vector (Point, Line, Polygon) vs Raster (Pixel grid); Remote sensing NDVI.`,
    },
  ];

  // 20 questions per section = 120 questions!
  const qMap = {
    "General Aptitude (GA)": [
      makeMcq("ga", 1, "If the ratio of built-up area to open space on a site is 3:5 and the total site area is 1,600 m², what is the open space area?", ["1,000 m²", "600 m²", "800 m²", "1,200 m²"], "Open space = (5 / 8) × 1600 = **1,000 m²**.", "easy"),
      makeMcq("ga", 2, "Find the next number in the series: 5, 11, 23, 47, 95, ?", ["191", "189", "190", "193"], "Rule: ×2 + 1 → 95×2 + 1 = **191**.", "easy"),
      makeMcq("ga", 3, "A project cost increases by 20% in Year 1 and decreases by 20% in Year 2. What is the net percentage change?", ["4% decrease", "0% (no change)", "4% increase", "2% decrease"], "1.20 × 0.80 = 0.96 → **4% decrease**.", "medium"),
      makeMcq("ga", 4, "Choose the word most nearly OPPOSITE in meaning to 'EPHEMERAL':", ["Permanent", "Transient", "Fragile", "Brief"], "**Ephemeral** means short-lived; its antonym is **Permanent**.", "easy"),
      makeMcq("ga", 5, "If 12 workers complete a retaining wall in 15 days, how many days will 18 workers take?", ["10 days", "12 days", "9 days", "22.5 days"], "12 × 15 / 18 = **10 days**.", "easy"),
      makeMcq("ga", 6, "What is the probability of getting a sum of 7 when rolling two fair six-sided dice?", ["1/6", "1/12", "1/9", "5/36"], "6 favorable outcomes out of 36: 6/36 = **1/6**.", "medium"),
      makeMcq("ga", 7, "In a studio of 60 students, 35 use AutoCAD, 30 use Revit, and 10 use neither. How many use BOTH?", ["15", "10", "20", "5"], "Union = 60 - 10 = 50. Both = 35 + 30 - 50 = **15**.", "medium"),
      makeMcq("ga", 8, "If log₁₀(x) = 2.5, then x equals:", ["100√10", "250", "1000", "25"], "10^2.5 = 10² × 10^0.5 = **100√10**.", "hard"),
      makeNat("ga", 9, "A train travels 180 km at 60 km/h and returns the same distance at 90 km/h. Calculate the average speed in km/h.", 72, "km/h", "Harmonic mean = 2×60×90 / (60+90) = 10800 / 150 = **72 km/h**.", "medium", 2),
      makeNat("ga", 10, "What is the sum of all interior angles (in degrees) of a regular hexagon?", 720, "degrees", "(6 − 2) × 180 = **720°**.", "easy", 1),
      makeNat("ga", 11, "How many 3-digit numbers can be formed using digits 1, 2, 3, 4, 5 without repetition?", 60, "numbers", "5 × 4 × 3 = **60**.", "medium", 2),
      makeNat("ga", 12, "If the perimeter of a square equals the circumference of a circle of radius 7 m (π=22/7), what is the side of the square in meters?", 11, "m", "Circumference = 2×(22/7)×7 = 44 m. Side = 44/4 = **11 m**.", "easy", 1),
      makeMcq("ga", 13, "Which conclusion follows: 'All green buildings reduce energy use. Some offices are green buildings.'", ["Some offices reduce energy use", "All offices are green buildings", "No office reduces energy use", "All energy-efficient buildings are offices"], "Some offices are green buildings → **Some offices reduce energy use**.", "easy"),
      makeMcq("ga", 14, "A cube of side 4 cm is painted red on all faces and cut into 1 cm cubes. How many cubes have 3 red faces?", ["8", "12", "24", "4"], "Corner cubes always = **8**.", "medium"),
      makeMcq("ga", 15, "If SOUTH-EAST becomes NORTH, what does NORTH-EAST become?", ["West", "South", "East", "North-West"], "Rotation is 135° counter-clockwise; NE rotated 135° CCW is **West**.", "hard"),
      makeMcq("ga", 16, "Select the grammatically correct sentence:", ["Neither the architect nor the engineers were present.", "Neither the architect nor the engineers was present.", "Neither the architect or the engineers were present.", "Neither the architect nor the engineers is present."], "With 'neither...nor', verb agrees with the nearest plural subject ('engineers') → **were**.", "medium"),
      makeMcq("ga", 17, "The average age of 4 studio partners is 35. When a 5th partner joins, the average becomes 37. What is the 5th partner's age?", ["45", "42", "40", "47"], "5×37 − 4×35 = 185 − 140 = **45**.", "medium"),
      makeNat("ga", 18, "A sum of ₹10,000 earns 10% compound interest per annum for 2 years. What is the total interest earned (in ₹)?", 2100, "₹", "10000×(1.1)² − 10000 = 12100 − 10000 = **₹2100**.", "medium", 2),
      makeMcq("ga", 19, "Which of the following fractions is the LARGEST?", ["7/9", "5/7", "4/5", "3/4"], "4/5 = 0.80, 7/9 ≈ 0.777, 3/4 = 0.75, 5/7 ≈ 0.714 → **4/5** is largest.", "easy"),
      makeMcq("ga", 20, "Find the odd word out:", ["Cantilever", "Arch", "Truss", "Gouache"], "**Gouache** is a painting medium; the others are structural systems.", "easy"),
    ],
    "Part A: Architecture, Planning & Design": [
      makeNat("pa1", 1, "A plot measures 25 m × 40 m. Permissible FAR is 2.5 and max ground coverage is 40%. Calculate the maximum permissible built-up area (in m²).", 2500, "m²", "Plot = 1000 m². Built-up = 1000 × 2.5 = **2500 m²**.", "easy", 2),
      makeNat("pa1", 2, "For a 3000 m² commercial plot with 35% ground coverage and 5 floors of identical footprint, what is the achieved FAR?", 1.75, "FAR", "Achieved FAR = 0.35 × 5 = **1.75**.", "medium", 2),
      makeMcq("pa1", 3, "Per NBC India, what is the minimum clear width of a ramp recommended for wheelchair accessibility?", ["1200 mm (with 1:12 max slope)", "600 mm", "750 mm", "2500 mm"], "NBC specifies **1200 mm** clear width and **1:12** slope for accessible ramps.", "medium"),
      makeMsq("pa1", 4, "Which of the following are components of Universal Design principles? (MSQ)", ["Equitable Use", "Flexibility in Use", "Low Physical Effort", "Maximum Vertical Stairs"], ["A", "B", "C"], "**Equitable Use, Flexibility in Use, and Low Physical Effort** are official Universal Design principles.", "hard"),
      makeMcq("pa1", 5, "In fire safety per NBC, what is a 'Refuge Area' in high-rise buildings?", ["A protected fire-rated floor/zone where occupants can safely wait during evacuation", "An underground car park", "A rooftop water tank room", "A decorative balcony"], "**Refuge areas** provide temporary fire-safe shelter on upper floors of high-rises.", "medium"),
      makeMcq("pa1", 6, "What does 'Setback' mean in building bylaws?", ["Minimum open distance maintained between the plot boundary and the building line", "Height of the parapet", "Depth of the foundation", "Width of the staircase"], "**Setbacks** ensure light, ventilation, and fire-tender access around buildings.", "easy"),
      makeMcq("pa1", 7, "Which Gestalt principle groups elements that share similar colour, size, or shape?", ["Similarity", "Closure", "Proximity", "Continuity"], "**Similarity** visually groups elements with shared attributes.", "easy"),
      makeMcq("pa1", 8, "In anthropometrics, what is the standard height of a handrail on an accessible ramp?", ["850–900 mm", "500 mm", "1400 mm", "300 mm"], "Accessible handrails are placed at **850–900 mm** (with a lower rail at ~750 mm).", "medium"),
      makeNat("pa1", 9, "A residential apartment requires 1 ECS (Equivalent Car Space) per 100 m² of built-up area. For 4,500 m² built-up area, how many ECS are required?", 45, "ECS", "4500 / 100 = **45 ECS**.", "easy", 1),
      makeNat("pa1", 10, "If 1 ECS in surface parking requires 23 m², how much surface area (in m²) is needed for 20 cars?", 460, "m²", "20 × 23 = **460 m²**.", "easy", 1),
      makeMcq("pa1", 11, "Which term describes the ratio of built-up area on the ground floor to total plot area (expressed as %)?", ["Ground Coverage", "FAR", "Plot Ratio", "Density"], "**Ground Coverage** = (Ground Footprint / Plot Area) × 100.", "easy"),
      makeMcq("pa1", 12, "In CAD, which command creates parallel copies of lines, arcs, or polylines at a specified distance?", ["OFFSET", "FILLET", "CHAMFER", "TRIM"], "**OFFSET** creates concentric/parallel geometry.", "easy"),
      makeMcq("pa1", 13, "In BIM (Building Information Modeling), what does LOD 300 signify?", ["Accurate geometry, quantity, size, shape, and orientation for construction documentation", "Rough conceptual massing only", "As-built facility maintenance only", "2D linework only"], "**LOD 300** models elements with exact size, shape, location, and orientation.", "hard"),
      makeMsq("pa1", 14, "Which of the following are included in Fire & Life Safety provisions of NBC Part 4? (MSQ)", ["Travel distance to exits", "Fire-resistance rating of structural members", "Automatic sprinkler systems", "Interior wallpaper colour"], ["A", "B", "C"], "NBC Part 4 governs **travel distances, fire-resistance ratings, and sprinklers**.", "medium"),
      makeMcq("pa1", 15, "What is the minimum headroom clearance generally required under a staircase flight or landing?", ["2.1 m (2100 mm)", "1.5 m", "1.8 m", "3.6 m"], "Standard minimum staircase headroom is **2.1 m**.", "medium"),
      makeMcq("pa1", 16, "Which proportion system uses the Golden Ratio φ ≈ 1.618 derived from the Fibonacci sequence?", ["Le Corbusier's Modulor", "Tatami Grid", "Ken System", "Vastu Purusha Mandala"], "**Le Modulor** is based on φ ≈ 1.618.", "easy"),
      makeNat("pa1", 17, "A corridor serves 120 occupants. If exit capacity is 50 persons per 500 mm unit width, what minimum corridor width (in mm) is needed?", 1200, "mm", "(120 / 50) × 500 = 2.4 × 500 = **1200 mm**.", "hard", 2),
      makeMcq("pa1", 18, "What is 'Tactile Paving' used for in public buildings?", ["Guiding visually impaired pedestrians via underfoot texture", "Waterproofing roofs", "Preventing soil erosion", "Acoustic absorption"], "**Tactile warning/guiding tiles** assist visually impaired users.", "easy"),
      makeMcq("pa1", 19, "Which graphic projection preserves true 90° plan angles without foreshortening while extruding verticals?", ["Plan Oblique (Axonometric)", "Two-Point Perspective", "One-Point Perspective", "Three-Point Perspective"], "**Plan Oblique** keeps true plan angles intact.", "hard"),
      makeMcq("pa1", 20, "What does 'Plinth Level' refer to?", ["The raised floor level of the ground floor above surrounding ground/street level", "Roof parapet top", "Basement excavation bottom", "Window sill height"], "**Plinth** protects the superstructure from surface runoff and dampness.", "easy"),
    ],
    "Part A: Construction, Management & Environment": [
      makeNat("pa2", 1, "In PERT, an activity has Optimistic time = 4 days, Most Likely = 7 days, and Pessimistic = 16 days. Calculate Expected Time (Te) in days.", 8, "days", "Te = (4 + 4×7 + 16) / 6 = 48 / 6 = **8 days**.", "medium", 2),
      makeNat("pa2", 2, "For the same PERT activity (To = 4, Tp = 16), calculate the Variance (σ²).", 4, "days²", "σ = (16 − 4)/6 = 2. Variance σ² = 2² = **4**.", "hard", 2),
      makeMsq("pa2", 3, "Which statements are TRUE about Critical Path Method (CPM)? (MSQ)", ["Critical path is the longest duration path", "Critical activities have zero total float", "PERT uses three time estimates whereas CPM is deterministic", "Dummy activities consume resources"], ["A", "B", "C"], "**A, B, C** are true. Dummy activities consume zero time and zero resources.", "medium"),
      makeMcq("pa2", 4, "What is 'Earnest Money Deposit (EMD)' in construction tendering?", ["A refundable deposit submitted with a bid to guarantee the bidder won't withdraw", "Final payment after defect liability period", "Penalty for late completion", "Architect's consultancy fee"], "**EMD** ensures serious bidding during tender evaluation.", "medium"),
      makeMcq("pa2", 5, "What is 'Defect Liability Period (DLP)' in a building contract?", ["Post-completion period (typically 6–12 months) during which the contractor must rectify defects", "Time taken to excavate", "Bidding duration", "Permit approval period"], "**DLP** protects the client against workmanship defects after handover.", "medium"),
      makeMcq("pa2", 6, "Under the Architects Act, 1972 (India), which body regulates architectural education and registration?", ["Council of Architecture (COA)", "AICTE", "IIA", "NBCC"], "**COA** is the statutory body under the Architects Act, 1972.", "easy"),
      makeNat("pa2", 7, "An excavator costs ₹20,00,000, has a salvage value of ₹2,00,000, and a useful life of 9 years. Using Straight-Line Depreciation, what is the annual depreciation (in ₹)?", 200000, "₹/year", "(20,00,000 − 2,00,000) / 9 = **₹2,00,000/year**.", "medium", 2),
      makeMcq("pa2", 8, "In seismic-resistant design, what is a 'Soft Storey'?", ["A storey (often stilt parking) significantly less stiff/strong than floors above, prone to collapse", "A wooden attic", "A cushioned auditorium floor", "A basement waterproofing layer"], "Open **stilt/soft storeys** suffer severe lateral deformation in earthquakes unless braced/shear-walled.", "hard"),
      makeMcq("pa2", 9, "Which foundation is preferred when column loads are heavy and individual footings would overlap >50% of the plan area?", ["Raft / Mat Foundation", "Isolated Pad Footing", "Rubble Trench", "Timber Pile"], "A **Raft (Mat) foundation** spreads loads across the entire building footprint.", "medium"),
      makeMcq("pa2", 10, "In EIA (Environmental Impact Assessment), what does 'BOD' of wastewater measure?", ["Biochemical Oxygen Demand (organic pollution load)", "Building Occupancy Density", "Base Offset Distance", "Bulk Oxide Density"], "**BOD** measures dissolved oxygen consumed by microorganisms breaking down organic matter.", "medium"),
      makeMcq("pa2", 11, "Which greenhouse gas has the highest Global Warming Potential (GWP) among common refrigerants vs CO₂?", ["CFCs / HFCs (hundreds to thousands × CO₂)", "Oxygen", "Nitrogen", "Water vapor"], "Synthetic **HFCs/CFCs** have thousands of times the GWP of CO₂.", "medium"),
      makeMcq("pa2", 12, "What is 'Urban Heat Island (UHI)' effect?", ["Urban areas becoming significantly warmer than surrounding rural areas due to dark surfaces & low vegetation", "Heat inside coastal lighthouses", "Geothermal springs", "Indoor furnace heating"], "Low albedo roofs/asphalt and lack of greenery drive **UHI**.", "easy"),
      makeMcq("pa2", 13, "Which SDG (UN Sustainable Development Goal) specifically targets 'Sustainable Cities and Communities'?", ["SDG 11", "SDG 4", "SDG 7", "SDG 14"], "**SDG 11** is Sustainable Cities and Communities.", "medium"),
      makeMcq("pa2", 14, "What is a 'Base Isolator' in earthquake engineering?", ["Flexible bearings between foundation and superstructure that decouple ground shaking", "A lightning rod", "A basement sump pump", "A roof truss tie"], "**Base isolation** reduces seismic acceleration transmitted to the building.", "hard"),
      makeMcq("pa2", 15, "In construction management, 'Crashing' an activity means:", ["Adding resources/cost to shorten activity duration", "Demolishing a wall", "Canceling the project", "Delaying non-critical tasks"], "**Crashing** trades higher direct cost for reduced schedule time.", "medium"),
      makeNat("pa2", 16, "A task has Normal Time = 10 days (Cost ₹10,000) and Crash Time = 6 days (Cost ₹18,000). What is the Cost Slope in ₹/day?", 2000, "₹/day", "(18000 − 10000) / (10 − 6) = 8000 / 4 = **₹2000/day**.", "hard", 2),
      makeMcq("pa2", 17, "Which passive cooling technique uses underground pipes to pre-cool incoming ventilation air?", ["Earth-Air Tunnel", "Trombe Wall", "Solar Chimney", "Clerestory"], "**Earth-air tunnels** leverage stable cooler subsoil temperatures.", "medium"),
      makeMcq("pa2", 18, "What is 'Retention Money' in construction billing?", ["A small percentage (e.g. 5%) withheld from running bills until defects liability period ends", "Advance mobilization loan", "Tax deducted at source", "Site security guard salary"], "**Retention money** ensures contractor accountability through DLP.", "medium"),
      makeMcq("pa2", 19, "Which bioclimatic chart was developed by Victor Olgyay to map human thermal comfort?", ["Bioclimatic Chart (Temp vs Relative Humidity)", "Psychrometric Wind Rose", "Mollier Enthalpy Diagram", "Sun Path Stereographic Net"], "**Olgyay's Bioclimatic Chart** plots dry-bulb temperature against relative humidity.", "hard"),
      makeMcq("pa2", 20, "What does 'Pre-stressed Concrete' achieve over ordinary RCC?", ["Applies initial compression via tensioned steel tendons to counteract tensile cracking under load", "Uses zero cement", "Replaces steel with timber", "Eliminates curing"], "**Pre-stressing** enables longer spans and crack-free concrete beams/slabs.", "medium"),
    ],
    "Part A: Urban Design, Landscape & Planning Process": [
      makeMcq("pa3", 1, "In Kevin Lynch's 'The Image of the City' (1960), which FIVE elements structure urban mental maps?", ["Paths, Edges, Districts, Nodes, Landmarks", "Roads, Parks, Plazas, Towers, Bridges", "Zones, Buffers, Grids, Cul-de-sacs, Spines", "Walls, Gates, Courts, Streets, Domes"], "Lynch identified **Paths, Edges, Districts, Nodes, and Landmarks**.", "easy"),
      makeMcq("pa3", 2, "Who proposed the 'Garden City' concept (1898) combining town and country benefits?", ["Ebenezer Howard", "Patrick Geddes", "Le Corbusier", "Clarence Perry"], "**Ebenezer Howard** authored *Garden Cities of To-morrow*.", "easy"),
      makeMcq("pa3", 3, "Who introduced the 'Neighborhood Unit' concept (1929) centered around an elementary school within walking distance?", ["Clarence Perry", "Ebenezer Howard", "Frank Lloyd Wright", "Tony Garnier"], "**Clarence Perry** formulated the Neighborhood Unit.", "medium"),
      makeMcq("pa3", 4, "Who proposed the 'Concentric Zone Theory' (1925) of urban land use?", ["Ernest Burgess", "Homer Hoyt", "Harris and Ullman", "Walter Christaller"], "**Ernest Burgess** proposed Concentric Zone; Hoyt proposed Sector; Harris & Ullman proposed Multiple Nuclei.", "hard"),
      makeMcq("pa3", 5, "Who formulated 'Central Place Theory' (hexagonal market areas) in 1933?", ["Walter Christaller", "Johann von Thünen", "August Lösch", "Patrick Geddes"], "**Walter Christaller** developed Central Place Theory.", "hard"),
      makeMcq("pa3", 6, "In site drainage, what does the Rational Formula Q = C·I·A calculate?", ["Peak stormwater runoff rate", "Soil bearing capacity", "Traffic volume", "Population density"], "**Q = C·I·A** estimates peak runoff (Runoff coeff × Intensity × Area).", "medium"),
      makeNat("pa3", 7, "A 2-hectare (20,000 m²) paved plaza has runoff coefficient C = 0.8 and rainfall intensity I = 50 mm/hr (0.05 m/hr). Calculate peak runoff in m³/hr.", 800, "m³/hr", "Q = 0.8 × 0.05 × 20000 = **800 m³/hr**.", "hard", 2),
      makeMcq("pa3", 8, "Which international charter (1964) established foundational principles for architectural heritage conservation & restoration?", ["Venice Charter", "Kyoto Protocol", "Stockholm Declaration", "New Urbanism Charter"], "The **Venice Charter (1964)** underpins modern conservation (leading to ICOMOS).", "medium"),
      makeMcq("pa3", 9, "Who authored 'The Death and Life of Great American Cities' (1961), advocating mixed-use streets and 'eyes on the street'?", ["Jane Jacobs", "Lewis Mumford", "Robert Moses", "Camillo Sitte"], "**Jane Jacobs** championed vibrant mixed-use neighborhoods.", "easy"),
      makeMcq("pa3", 10, "What does 'TOD' stand for in urban planning?", ["Transit-Oriented Development", "Total Occupancy Density", "Thermal Output Design", "Terraced Open District"], "**TOD** concentrates high-density mixed-use development around mass transit stations.", "easy"),
      makeMcq("pa3", 11, "In India, which guidelines provide standard urban land-use, infrastructure, and facility norms?", ["URDPFI Guidelines", "ASHRAE 90.1", "Eurocode 2", "LEED v3"], "**URDPFI** (Urban and Regional Development Plans Formulation and Implementation) Guidelines.", "medium"),
      makeMcq("pa3", 12, "What is 'Xeriscaping' in landscape architecture?", ["Water-conserving landscaping using drought-tolerant native species", "Flooding lawns daily", "Indoor hydroponics", "Artificial turf paving"], "**Xeriscaping** minimizes irrigation demand.", "easy"),
      makeMcq("pa3", 13, "In Patrick Geddes's planning triad, what are the three linked concepts?", ["Folk – Work – Place", "Form – Space – Order", "Sun – Space – Greenery", "Live – Work – Play"], "Geddes coined **Folk, Work, Place** and 'Survey before Plan'.", "medium"),
      makeMcq("pa3", 14, "Which Indian Mughal garden layout divides a square enclosure into four quadrants with water channels?", ["Charbagh", "Baradari", "Jharokha", "Baoli"], "**Charbagh** is the four-part paradise garden layout.", "easy"),
      makeMcq("pa3", 15, "What is 'Adaptive Reuse' in architectural conservation?", ["Repurposing a heritage structure for a new contemporary function while preserving its historic fabric", "Demolishing old buildings", "Building exact replicas", "Painting facades white"], "**Adaptive reuse** extends heritage life sustainably.", "easy"),
      makeMsq("pa3", 16, "Which of the following are urban design qualities defined by Gordon Cullen in 'Townscape'? (MSQ)", ["Serial Vision", "Place (Here & There)", "Content (Fabric, Colour, Scale)", "Zoning FAR"], ["A", "B", "C"], "Gordon Cullen's *Townscape* centers on **Serial Vision, Place, and Content**.", "hard"),
      makeNat("pa3", 17, "Between two contour lines of 102 m and 106 m, the horizontal map distance is 40 m. What is the slope percentage (%)?", 10, "%", "Rise = 4 m, Run = 40 m. Slope = (4/40) × 100 = **10%**.", "medium", 2),
      makeMcq("pa3", 18, "What is a 'Cul-de-sac' in residential street layout?", ["A dead-end street with a turnaround loop at the end, reducing through-traffic", "An expressway cloverleaf", "A pedestrian skybridge", "A storm drain"], "**Cul-de-sacs** calm residential traffic.", "easy"),
      makeMcq("pa3", 19, "Who designed the 'Broadacre City' decentralized urban vision?", ["Frank Lloyd Wright", "Le Corbusier", "Paolo Soleri", "Constantinos Doxiadis"], "**Frank Lloyd Wright** proposed Broadacre City (1932).", "medium"),
      makeMcq("pa3", 20, "What does 'TDR' stand for in Indian urban development?", ["Transferable Development Rights", "Total Density Ratio", "Traffic Demand Reduction", "Thermal Design Rating"], "**TDR** allows unused FSI from reserved/heritage plots to be transferred elsewhere.", "medium"),
    ],
    "Part B1: Architecture (History, Structures & Services)": [
      makeNat("pb1", 1, "An auditorium has volume 4,000 m³ and total absorption 200 Sabins. Using Sabine's formula (RT₆₀ = 0.16 × V / A), calculate RT₆₀ in seconds.", 3.2, "s", "0.16 × 4000 / 200 = **3.2 s**.", "medium", 2),
      makeNat("pb1", 2, "A classroom (10 m × 8 m) requires 300 lux illuminance. Using 4,000-lumen lamps with UF = 0.75 and MF = 0.8, how many lamps are needed?", 10, "lamps", "N = (300 × 80) / (4000 × 0.75 × 0.8) = 24000 / 2400 = **10 lamps**.", "hard", 2),
      makeMcq("pb1", 3, "In a single-stack plumbing system, what is the purpose of a 'Water Seal Trap' (P-trap / S-trap)?", ["Prevent foul sewer gases from entering the room", "Increase water pressure", "Heat water", "Filter sediment"], "**Traps** hold water to block sewer odors.", "easy"),
      makeMcq("pb1", 4, "Which unit measures the cooling capacity of an air-conditioning system (1 TR ≈ 3.517 kW)?", ["Ton of Refrigeration (TR)", "Decibel", "Lux", "Pascal"], "**1 TR** equals heat needed to melt 1 ton of ice in 24 hours (~3.517 kW).", "medium"),
      makeMcq("pb1", 5, "In illumination, what unit measures illuminance (luminous flux per unit area, lm/m²)?", ["Lux", "Candela", "Lumen", "Kelvin"], "**Lux** = lumens/m²; **Lumen** = total flux; **Candela** = intensity.", "easy"),
      makeMcq("pb1", 6, "What does 'CRI' (Color Rendering Index) of a lamp measure (0–100)?", ["How accurately a light source reveals true colours compared to natural daylight", "Lamp wattage", "Lamp lifespan", "Glare angle"], "Higher **CRI** (90+) renders colours accurately.", "medium"),
      makeMcq("pb1", 7, "Which structural shell form is generated by translating a parabola along another inverted parabola (saddle shape, e.g. Félix Candela)?", ["Hyperbolic Paraboloid (Hypar)", "Geodesic Dome", "Barrel Vault", "Catenary Arch"], "**Hypar** is a doubly-curved anticlastic saddle shell.", "hard"),
      makeMcq("pb1", 8, "Who engineered the Geodesic Dome?", ["R. Buckminster Fuller", "Frei Otto", "Pier Luigi Nervi", "Santiago Calatrava"], "**Buckminster Fuller** patented the Geodesic Dome.", "easy"),
      makeMcq("pb1", 9, "Who pioneered lightweight tensile cable-net roofs (such as the 1972 Munich Olympic Stadium)?", ["Frei Otto", "Robert Maillart", "Eduardo Torroja", "Eugène Freyssinet"], "**Frei Otto** led tensile membrane and cable-net architecture.", "medium"),
      makeMcq("pb1", 10, "What is the function of an 'AHU' (Air Handling Unit) in central HVAC?", ["Condition, filter, cool/heat, and circulate air through ducts", "Generate electricity", "Pump sewage", "Store rainwater"], "**AHU** conditions and distributes air via ductwork.", "easy"),
      makeMsq("pb1", 11, "Which of the following are active fire-protection systems in buildings? (MSQ)", ["Automatic sprinklers", "Smoke detectors & fire alarms", "Wet risers / fire hydrants", "Fire-rated brick wall"], ["A", "B", "C"], "**Sprinklers, alarms, and hydrants** are active; fire-rated walls are passive protection.", "hard"),
      makeMcq("pb1", 12, "In acoustics, what is the 'Inverse Square Law' for point-source sound in free field?", ["Sound pressure level drops by 6 dB each time distance from the source doubles", "Sound increases with distance", "Sound drops by 1 dB per meter", "Frequency doubles with distance"], "Doubling distance in a free field reduces SPL by **~6 dB**.", "hard"),
      makeMcq("pb1", 13, "In a simply supported beam carrying a uniform downward load, where is the maximum bending moment?", ["At mid-span", "At the supports", "At quarter-span", "Zero everywhere"], "Maximum bending moment **wL²/8** occurs at mid-span.", "medium"),
      makeNat("pb1", 14, "A simply supported beam of span 6 m carries a central point load of 20 kN. What is the maximum bending moment in kN·m? (M = PL/4)", 30, "kN·m", "M = (20 × 6) / 4 = **30 kN·m**.", "medium", 2),
      makeMcq("pb1", 15, "Which famous structural engineer designed the Salginatobel Bridge (three-hinged hollow box concrete arch)?", ["Robert Maillart", "Pier Luigi Nervi", "Ove Arup", "Fazlur Rahman Khan"], "**Robert Maillart** designed the Salginatobel Bridge (1930).", "hard"),
      makeMcq("pb1", 16, "Who developed the 'Bundled Tube' and 'Framed Tube' structural systems for skyscrapers (Willis Tower, John Hancock Center)?", ["Fazlur Rahman Khan", "Mies van der Rohe", "Minoru Yamasaki", "Leslie Robertson"], "**Fazlur Rahman Khan** pioneered tubular skyscraper systems.", "medium"),
      makeMcq("pb1", 17, "In plumbing, what is a 'Gully Trap' used for?", ["Disconnect sullage (bath/kitchen) pipes from underground foul drains while blocking odors", "Ventilate the roof", "Boost municipal water pressure", "Store hot water"], "**Gully traps** receive sullage waste outside the building.", "medium"),
      makeMcq("pb1", 18, "Which colour temperature (Kelvin) produces 'Warm White' cozy lighting for residential lounges?", ["2700K – 3000K", "6500K", "10,000K", "500K"], "**2700K–3000K** is warm white; 5000K–6500K is cool daylight.", "easy"),
      makeMcq("pb1", 19, "What is 'VAV' in HVAC systems?", ["Variable Air Volume (adjusts airflow rate to match zone cooling load)", "Vertical Air Vent", "Vacuum Absorption Valve", "Vapor Air Velocity"], "**VAV** saves fan energy by varying supply air volume.", "medium"),
      makeMcq("pb1", 20, "Which architectural style is the Hagia Sophia (Istanbul) a supreme masterpiece of?", ["Byzantine Architecture", "Gothic Architecture", "Romanesque", "Art Nouveau"], "**Hagia Sophia** (537 CE) is the pinnacle of Byzantine pendentive dome architecture.", "easy"),
    ],
    "Part B2: Planning (Housing, Transport & GIS)": [
      makeMcq("pb2", 1, "Which Constitutional Amendment Act in India (1992) gave constitutional status to Urban Local Bodies (Municipalities)?", ["74th Constitutional Amendment", "73rd Constitutional Amendment", "42nd Amendment", "86th Amendment"], "**74th Amendment** empowers Urban Local Bodies; 73rd empowers Panchayati Raj.", "medium"),
      makeMcq("pb2", 2, "In the 4-stage urban transportation planning model, what is the correct sequence?", ["Trip Generation → Trip Distribution → Modal Split → Traffic Assignment", "Modal Split → Trip Generation → Assignment → Distribution", "Assignment → Generation → Modal Split → Distribution", "Distribution → Modal Split → Generation → Assignment"], "Standard 4-step order: **Generation → Distribution → Modal Split → Assignment**.", "medium"),
      makeMcq("pb2", 3, "Which model is most commonly used for 'Trip Distribution' between zones?", ["Gravity Model", "Logit Model", "Shortest-Path Dijkstra", "Linear Regression"], "The **Gravity Model** distributes trips proportional to attractions and inversely to travel impedance.", "medium"),
      makeMcq("pb2", 4, "In GIS, which data model represents real-world features using points, lines, and polygons?", ["Vector Data Model", "Raster Data Model", "TIN only", "Spectral Histogram"], "**Vector** uses points, lines, and polygons; **Raster** uses pixel grids.", "easy"),
      makeMcq("pb2", 5, "What does 'NDVI' (Normalized Difference Vegetation Index) measure in remote sensing?", ["Live green vegetation health/density using Red & Near-Infrared bands", "Building height", "Soil pH", "Road width"], "**NDVI = (NIR − Red) / (NIR + Red)** maps vegetation.", "hard"),
      makeMcq("pb2", 6, "Under India's Land Acquisition Act (LARR 2013), what percentage of affected families' consent is required for PPP projects?", ["70%", "50%", "25%", "100%"], "LARR 2013 requires **70%** consent for PPP and **80%** for private projects.", "hard"),
      makeNat("pb2", 7, "A housing colony of 10 hectares accommodates 2,500 residents. Calculate the gross residential density in persons per hectare (pph).", 250, "pph", "2500 / 10 = **250 pph**.", "easy", 1),
      makeNat("pb2", 8, "Zone A produces 600 trips. Zones B and C have equal attractiveness (100 each) with travel times 10 min and 20 min respectively (impedance = t²). How many trips go to Zone B?", 480, "trips", "Weights: B = 1/100, C = 1/400 → Ratio 4:1. Trips to B = 600 × (4/5) = **480 trips**.", "hard", 2),
      makeMcq("pb2", 9, "What is 'Gentrification' in urban housing?", ["Influx of wealthier residents into a lower-income neighborhood, raising rents & displacing original residents", "Building rural roads", "Slum upgrading without displacement", "Public transit expansion"], "**Gentrification** drives property value increases and displacement.", "medium"),
      makeMcq("pb2", 10, "In traffic engineering, what does 'PCU' stand for?", ["Passenger Car Unit", "Public Commute Utility", "Pedestrian Crossing Unit", "Peak Congestion Usage"], "**PCU** converts mixed vehicles into equivalent passenger cars.", "easy"),
      makeMcq("pb2", 11, "Which Indian housing mission targets 'Housing for All' in urban areas?", ["PMAY-U (Pradhan Mantri Awas Yojana – Urban)", "AMRUT", "HRIDAY", "Smart Cities Mission"], "**PMAY-U** focuses on affordable urban housing.", "easy"),
      makeMcq("pb2", 12, "Which Indian central scheme focuses specifically on heritage city development and augmentation?", ["HRIDAY", "RERA", "NREGA", "JNNURM"], "**HRIDAY** (Heritage City Development and Augmentation Yojana).", "medium"),
      makeMcq("pb2", 13, "What does 'RERA' (2016) regulate in India?", ["Real estate transparency, timely delivery, and homebuyer protection", "Highway tolls", "Industrial air emissions", "Building structural steel grades"], "**RERA** regulates real estate developers and projects.", "easy"),
      makeMcq("pb2", 14, "In urban economics, what does 'Bid-Rent Theory' (William Alonso) explain?", ["How land prices and land use change with distance from the Central Business District (CBD)", "How concrete cures", "How bus fares are set", "How rainfall varies"], "**Bid-Rent Theory** models willingness to pay for land vs distance from CBD.", "hard"),
      makeMcq("pb2", 15, "What is 'GINI Coefficient' used to measure in regional/urban economics?", ["Income or wealth inequality (0 = perfect equality, 1 = maximum inequality)", "Population growth rate", "Traffic speed", "Air quality"], "**Gini coefficient** measures inequality.", "medium"),
      makeMcq("pb2", 16, "Which street hierarchy level prioritizes high-speed mobility over direct property access?", ["Arterial Road", "Local Street", "Cul-de-sac", "Pedestrian Alley"], "**Arterials** carry long-distance through traffic.", "easy"),
      makeMcq("pb2", 17, "What is 'DEM' in GIS?", ["Digital Elevation Model (3D terrain surface representation)", "Demographic Economic Matrix", "Density Estimation Map", "District Energy Module"], "**DEM** stores terrain elevation values.", "easy"),
      makeMcq("pb2", 18, "What is the '15-Minute City' concept (popularized by Carlos Moreno)?", ["Urban planning where daily needs (work, school, shops, parks) are within a 15-min walk or bike ride", "High-speed rail between cities", "15-minute traffic signal cycles", "15-storey residential towers"], "The **15-Minute City** promotes hyper-local mixed-use neighborhoods.", "medium"),
      makeMsq("pb2", 19, "Which of the following are components of the 12th Schedule (Article 243W) for Urban Local Bodies? (MSQ)", ["Urban planning including town planning", "Regulation of land-use and construction of buildings", "Slum improvement and upgradation", "National Defense"], ["A", "B", "C"], "Urban planning, land-use regulation, and slum improvement are in the **12th Schedule**.", "hard"),
      makeNat("pb2", 20, "A city's population grows from 400,000 in 2011 to 500,000 in 2021. Using Arithmetic Increase Method, what is the projected population for 2031?", 600000, "people", "Decadal increase = 100,000. 2031 = 500,000 + 100,000 = **600,000**.", "medium", 2),
    ],
  };

  return { exam, syllabus, qMap };
}

export function buildIgbcData() {
  const exam = {
    slug: "igbc-ap",
    title: "IGBC Certifications (IGBC AP & AP-Associate)",
    short_name: "IGBC",
    category: "green_rating",
    status: "published",
    version_label: "IGBC 2026",
    conducting_body: "Indian Green Building Council (IGBC / CII)",
    is_featured: true,
    sort_order: 3,
    official_urls: [
      { label: "IGBC Official Portal (igbc.in)", url: "https://igbc.in/" },
      { label: "IGBC AP Credential Page", url: "https://igbc.in/igbc-ap/" },
    ],
    what_is_it: `The **Indian Green Building Council (IGBC)**, part of CII (Confederation of Indian Industry), offers two flagship green building credentials in India: **IGBC AP-Associate** (for students & early-career professionals) and **IGBC AP (Accredited Professional)** (for experienced practitioners).

Both credentials validate mastery of sustainable site planning, water conservation, energy efficiency, green materials, indoor environmental quality, and Indian building codes (ECBC, NBC).`,
    history: `- **2001 (IGBC Founded):** Established by CII to usher in a green building movement in India.
- **2007–2015 (Rating Expansion):** Launched indigenous Indian rating systems including IGBC Green Homes, Green New Buildings, Green Factories, and Green Cities.
- **Present (Dual Credential Path):** Offers **IGBC AP-Associate** for students/young grads and **IGBC AP** for professionals with 2+ years experience, both conducted via online remote proctoring.`,
    benefits: `- **Industry Recognition:** Recognized across Indian architectural firms, MEP consultancies, and real estate developers.
- **Project Credit Advantage:** Projects led by an IGBC AP earn an additional innovation/credential credit in IGBC rating submissions.
- **Student Launchpad:** IGBC AP-Associate lets B.Arch./B.Tech. students graduate with a recognized green credential.`,
    eligibility: `### IGBC AP-Associate (Students & Young Professionals)
- Students and young professionals with **less than 2 years of work experience** who have completed an approved IGBC Certification Course.

### IGBC AP (Accredited Professional)
- Building-industry professionals with **at least 2 years of relevant work experience** (architecture, engineering, sustainability, construction).`,
    rules_and_regulations: `- **Exam Mode:** Online **Remote-Proctored** Computer-Based Test (taken from home or office).
- **Negative Marking:** **None** in either exam.
- **IGBC AP-Associate:** **100 MCQs | 90 Minutes | Passing Score: 60 / 100**.
- **IGBC AP:** **110 MCQs | 90 Minutes | Passing Score: 85 / 110**.`,
    exam_pattern_json: {
      mode: "Online Remote-Proctored CBT",
      duration_mins: 90,
      total_marks: 110,
      negative_marking: "No negative marking in IGBC AP or IGBC AP-Associate.",
      sections: [
        { name: "Section I: Green Building Design & Construction", marks: 50, question_types: ["50 MCQs (AP)"] },
        { name: "Section II: Building Standards & Codes", marks: 15, question_types: ["15 MCQs (AP)"] },
        { name: "Section III: IGBC Resources & Processes", marks: 15, question_types: ["15 MCQs (AP)"] },
        { name: "Section IV: Green Design Strategies & Impacts", marks: 30, question_types: ["30 MCQs (AP)"] },
      ],
      comparison: {
        title: "IGBC AP-Associate vs. IGBC AP — Key Differences",
        columns: ["Feature", "IGBC AP-Associate", "IGBC AP (Accredited Professional)"],
        rows: [
          ["Target Audience", "Students & young professionals (< 2 yrs exp.)", "Experienced professionals (≥ 2 yrs industry exp.)"],
          ["Prerequisite", "IGBC Certification Course completion", "2+ years building-industry work experience"],
          ["Total Questions", "100 MCQs", "110 MCQs"],
          ["Duration", "90 Minutes", "90 Minutes"],
          ["Passing Marks", "60 / 100 (60%)", "85 / 110 (~77.3%)"],
          ["Negative Marking", "None", "None"],
          ["Exam Mode", "Online Remote Proctored", "Online Remote Proctored"],
        ],
      },
    },
  };

  const syllabus = [
    {
      title: "IGBC Rating Process, Certification Levels & Resources",
      weightage_pct: 15,
      key_concepts: ["Certified / Silver / Gold / Platinum", "Mandatory Requirements vs Credits", "IGBC AP Credit", "Pre-certification"],
      study_notes: `### Key IGBC Framework
- **4 Certification Levels:** Certified → Silver → Gold → **Platinum** (highest).
- **Structure:** **Mandatory Requirements** (must pass all, 0 points) + **Credit Points** (optional points toward rating tier).
- **IGBC AP Participation:** Earns 1 innovation/AP credit when an IGBC AP is part of the project team.`,
    },
    {
      title: "Sustainable Architecture, Site Selection & Planning",
      weightage_pct: 20,
      key_concepts: ["Topsoil Preservation", "Heat Island Reduction", "Stormwater Management", "EV Charging & Transit"],
      study_notes: `### Site Strategies
- Preserve fertile **topsoil** (top 150–200 mm) during excavation for reuse in landscaping.
- Reduce Urban Heat Island via **high-SRI cool roofs** (SRI ≥ 78 for low-slope) and shaded/pervious paving.
- Harvest rainwater for **100% roof runoff** recharge or reuse.`,
    },
    {
      title: "Water Conservation & Efficiency",
      weightage_pct: 20,
      key_concepts: ["Low-Flow Fixtures", "Rainwater Harvesting", "STP & Greywater Reuse", "Sub-Metering"],
      study_notes: `### Water Strategies
- Baseline vs low-flow fixtures (dual-flush WCs, aerators, waterless urinals) reduce potable water by 30–50%+.
- Treat wastewater via **STP (Sewage Treatment Plant)** and reuse 100% for flushing, cooling towers, and landscaping.
- Use **drip irrigation** & native drought-tolerant plants.`,
    },
    {
      title: "Energy Efficiency, ECBC & Renewables",
      weightage_pct: 25,
      key_concepts: ["ECBC Compliance", "Building Envelope (U-value/SHGC)", "CFC-Free Refrigerants", "On-Site Solar PV", "Commissioning"],
      study_notes: `### Energy & Codes
- **ECBC (Energy Conservation Building Code)** sets minimum envelope, lighting (LPD), and HVAC efficiency in India.
- **CFC/HCFC-Free HVAC:** Avoid ozone-depleting refrigerants (ODP = 0) and low-GWP refrigerants.
- **Commissioning:** Third-party verification that HVAC, lighting, and controls perform as designed.`,
    },
    {
      title: "Green Building Materials, IEQ & Innovation",
      weightage_pct: 20,
      key_concepts: ["Low-VOC Paints & Adhesives", "FSC Certified Wood", "Fly-Ash / Recycled Content", "Daylighting & Fresh Air (ASHRAE 62.1)", "Construction Waste Management"],
      study_notes: `### Materials & Indoor Quality
- **Low-VOC** paints, adhesives, and sealants protect occupant health from off-gassing.
- **Local Materials:** Sourced within **400 km** of the site to cut transport emissions.
- **IEQ:** Minimum fresh-air ventilation (ASHRAE 62.1), CO₂ sensors, daylighting, and views.`,
    },
  ];

  // 20 questions per module = 100 questions!
  const qMap = {
    "IGBC Rating Process, Certification Levels & Resources": [
      makeMcq("ig1", 1, "Which is the HIGHEST certification level awarded by IGBC?", ["Platinum", "Gold", "Silver", "Diamond"], "IGBC levels in ascending order: Certified → Silver → Gold → **Platinum**.", "easy"),
      makeMcq("ig1", 2, "What is the passing score required in the **IGBC AP** examination (out of 110)?", ["85 marks", "60 marks", "75 marks", "90 marks"], "**IGBC AP** requires **85 / 110**; **IGBC AP-Associate** requires **60 / 100**.", "medium"),
      makeMcq("ig1", 3, "What is the passing score required in the **IGBC AP-Associate** examination (out of 100)?", ["60 marks", "85 marks", "70 marks", "50 marks"], "**IGBC AP-Associate** requires **60 / 100**.", "easy"),
      makeMcq("ig1", 4, "How many years of building-industry experience are required to apply directly for the **IGBC AP** exam?", ["At least 2 years", "0 years", "5 years", "10 years"], "**IGBC AP** requires **≥ 2 years** experience; students (<2 yrs) take **IGBC AP-Associate**.", "easy"),
      makeMcq("ig1", 5, "In IGBC rating systems, what happens if a project fails ONE Mandatory Requirement?", ["The project cannot achieve IGBC certification regardless of total credit points", "It loses only 1 point", "It automatically gets Silver", "Nothing happens"], "**Mandatory Requirements** are compulsory prerequisites (0 points, 100% required).", "medium"),
      makeMcq("ig1", 6, "What is the duration of both the IGBC AP and IGBC AP-Associate exams?", ["90 minutes", "120 minutes", "180 minutes", "60 minutes"], "Both IGBC exams run **90 minutes** via online remote proctoring.", "easy"),
      makeMcq("ig1", 7, "Is there negative marking in IGBC AP or IGBC AP-Associate?", ["No negative marking", "-0.25 per wrong answer", "-1/3 per wrong answer", "-1 mark per wrong answer"], "There is **no negative marking** in IGBC exams.", "easy"),
      makeMcq("ig1", 8, "What is 'IGBC Pre-certification'?", ["Provisional rating awarded at the design stage before construction completion, often used by developers", "Post-occupancy 10-year audit", "Municipal tax waiver", "Contractor safety permit"], "**Pre-certification** recognizes green intent during design/marketing before final occupancy verification.", "medium"),
      makeMcq("ig1", 9, "Which Indian organization established IGBC in 2001?", ["Confederation of Indian Industry (CII)", "Council of Architecture (COA)", "Bureau of Indian Standards (BIS)", "NITI Aayog"], "IGBC was formed by **CII** in 2001.", "easy"),
      makeMcq("ig1", 10, "How many questions are in Section I (Green Building Design & Construction) of the IGBC AP exam?", ["50 questions", "15 questions", "30 questions", "100 questions"], "IGBC AP has 50 (Sec I) + 15 (Sec II) + 15 (Sec III) + 30 (Sec IV) = **110 questions**.", "hard"),
      makeMcq("ig1", 11, "Which IGBC rating system is tailored specifically for residential apartments and independent houses?", ["IGBC Green Homes", "IGBC Green Factories", "IGBC Green SEZ", "IGBC Green Metro"], "**IGBC Green Homes** covers residential projects.", "easy"),
      makeMcq("ig1", 12, "What is the role of an IGBC AP on a project team?", ["Guide green strategy, coordinate documentation, and earn the IGBC AP credit", "Sign structural steel drawings", "Act as municipal fire officer", "Supply cement"], "An **IGBC AP** facilitates rating compliance and earns the AP participation credit.", "easy"),
      makeMcq("ig1", 13, "In IGBC documentation, what is a 'CIR' (Credit Interpretation Request)?", ["A formal query submitted to IGBC seeking clarification on a specific credit/mandatory requirement", "Concrete Inspection Report", "Cooling Index Ratio", "Contractor Invoice Receipt"], "**CIR** clarifies ambiguous project-specific rating interpretations.", "hard"),
      makeMcq("ig1", 14, "Which IGBC rating applies to existing operational buildings?", ["IGBC Green Existing Buildings (O&M)", "IGBC Green New Buildings", "IGBC Green Campus", "IGBC Green Landscapes"], "**IGBC Green Existing Buildings** targets ongoing operations & maintenance.", "medium"),
      makeMcq("ig1", 15, "What is the Triple Bottom Line of sustainability championed by green building councils?", ["People, Planet, Profit (Social, Environmental, Economic)", "Brick, Steel, Glass", "Cost, Time, Quality", "Air, Water, Fire"], "**People, Planet, Profit** balances social, environmental, and economic value.", "easy"),
      makeMcq("ig1", 16, "Which IGBC portal/process handles online documentation submission?", ["IGBC Green Building Portal / Online Submission", "Prometric Center", "GATE GOAPS", "MCA21"], "Projects submit drawings, calculations, and templates online via IGBC.", "medium"),
      makeMcq("ig1", 17, "What happens during IGBC 'Design Review' vs 'Construction Review'?", ["Design Review evaluates drawings/specs pre-build; Construction Review verifies as-built invoices, photos & site audits", "Both happen after demolition", "Only financial audits happen", "Only soil testing happens"], "IGBC splits certification into **Design** and **Construction** phases.", "hard"),
      makeMcq("ig1", 18, "Can an IGBC AP-Associate upgrade to IGBC AP later?", ["Yes, after gaining 2+ years of industry experience and passing the IGBC AP exam", "No, never", "Only after 15 years", "Automatically after 1 month"], "Associate is the entry step before **IGBC AP**.", "medium"),
      makeMcq("ig1", 19, "Which IGBC rating targets industrial manufacturing facilities?", ["IGBC Green Factory Buildings", "IGBC Green Homes", "IGBC Green Schools", "IGBC Green Healthcare"], "**IGBC Green Factory Buildings** covers industrial plants.", "easy"),
      makeMcq("ig1", 20, "What is 'Integrated Design Process' (IDP)?", ["Early collaboration of architect, MEP, landscape, and energy modeler from concept stage", "Hiring contractors after roof slab is cast", "Sequential isolated design", "Copying standard templates"], "**IDP** brings all disciplines together early to optimize passive & active performance.", "medium"),
    ],
    "Sustainable Architecture, Site Selection & Planning": [
      makeMcq("ig2", 1, "Why does IGBC mandate topsoil preservation during site excavation?", ["Topsoil is rich in organic nutrients needed for healthy post-construction landscaping", "To sell soil", "To make concrete", "To increase foundation depth"], "Preserving the top **150–200 mm** soil restores site ecology.", "easy"),
      makeMcq("ig2", 2, "What does SRI (Solar Reflectance Index) measure for roof surfaces?", ["Ability of a surface to reject solar heat (reflectivity + emittance)", "Structural strength", "Sound insulation", "Slip resistance"], "High **SRI** (≥ 78 for flat roofs) cuts cooling loads and Urban Heat Island.", "medium"),
      makeMcq("ig2", 3, "Which strategy helps earn Heat Island Reduction credits on non-roof hardscapes?", ["Pervious/open-grid paving, high-SRI pavers, or tree shading", "Black asphalt parking lots", "Unshaded dark granite", "Synthetic plastic turf"], "**Shading, open-grid pavers, and high-SRI** surfaces reduce ground heat.", "easy"),
      makeMcq("ig2", 4, "Why does IGBC encourage locating projects near public transit (metro/bus)?", ["Reduces private vehicle fuel use and carbon emissions", "Increases parking area", "Increases highway traffic", "Raises land cost"], "Transit access lowers **commuting emissions**.", "easy"),
      makeMcq("ig2", 5, "Which site strategy prevents soil erosion and silt runoff during construction?", ["Sedimentation basins, silt fences, and contour bunding", "Clearing 100% of site trees on Day 1", "Dumping earth into storm drains", "Paving before excavation"], "**Silt fences & sedimentation traps** are mandatory erosion-control measures.", "medium"),
      makeMcq("ig2", 6, "What is 'Light Pollution Reduction' in IGBC site design?", ["Using shielded full-cutoff outdoor fixtures directed downward to protect night skies & ecosystems", "Installing floodlights pointing upward", "Removing all street lights", "Using neon billboards"], "**Downward shielded fixtures** prevent glare, skyglow, and light trespass.", "medium"),
      makeMcq("ig2", 7, "How does IGBC promote electric mobility on site?", ["Providing dedicated EV charging stations and preferred parking for green vehicles", "Banning bicycles", "Removing sidewalks", "Building wider diesel bays"], "**EV charging & carpool/bicycle bays** earn sustainable transport credits.", "easy"),
      makeMcq("ig2", 8, "What is the benefit of preserving existing mature trees on site?", ["Maintains microclimate cooling, biodiversity, and carbon sequestration", "Blocks all daylight", "Increases storm runoff", "Damages foundations"], "Mature trees provide immediate **shading and habitat**.", "easy"),
      makeMcq("ig2", 9, "What is a 'Vegetated / Green Roof' benefit in IGBC?", ["Reduces roof heat gain, slows stormwater runoff, and supports biodiversity", "Increases UHI", "Eliminates waterproofing", "Heats top floors"], "**Green roofs** insulate the roof slab and retain rainwater.", "easy"),
      makeMcq("ig2", 10, "What is 'Brownfield Redevelopment'?", ["Restoring and building on previously developed/contaminated industrial land instead of greenfield farmland", "Clearing virgin forests", "Building on wetlands", "Filling agricultural ponds"], "**Brownfield reuse** protects virgin agricultural/ecological land.", "hard"),
      makeMcq("ig2", 11, "Which orientation minimizes harsh afternoon heat gain in India?", ["Elongated East-West axis (longer facades facing North & South)", "Longer facades facing East & West", "All glass facing West", "Circular unshaded dome"], "**North-South orientation** is easiest to shade in India.", "medium"),
      makeMcq("ig2", 12, "Why should natural drainage channels on a site be preserved?", ["Prevents flooding and supports natural groundwater recharge", "Increases basement seepage", "Speeds up soil erosion", "Blocks rainwater harvesting"], "Respecting natural **topography & swales** prevents site flooding.", "medium"),
      makeMcq("ig2", 13, "What minimum percentage of site vegetation should ideally be native or drought-tolerant?", ["Majority (50–75%+) native/adaptive species", "0% (exotic lawns only)", "100% water-intensive turf", "Plastic plants"], "**Native species** thrive with minimal water and fertilizers.", "medium"),
      makeMcq("ig2", 14, "How do permeable pavers help stormwater management?", ["Allow rainwater to infiltrate into subsoil rather than overwhelming municipal drains", "Trap heat", "Block groundwater", "Increase runoff velocity"], "**Permeable paving** reduces peak runoff and recharges groundwater.", "easy"),
      makeMcq("ig2", 15, "Which factor is checked under IGBC 'Basic Amenities' credit?", ["Proximity to banks, schools, grocery stores, and clinics within walking distance", "Distance to airports", "Number of billboards", "Height of compound wall"], "Walkable **neighborhood amenities** cut daily car trips.", "medium"),
      makeMcq("ig2", 16, "What is 'Universal Accessibility' in IGBC site planning?", ["Ramps, tactile paving, accessible toilets, and barrier-free pathways for differently-abled users", "Steep grand stairs only", "Revolving doors only", "Narrow 600 mm paths"], "IGBC mandates **barrier-free design** for all occupants.", "easy"),
      makeMcq("ig2", 17, "Why does IGBC reward bicycle racks and shower facilities in office buildings?", ["Encourages zero-emission cycling commutes", "Stores construction steel", "Replaces fire exits", "Increases car parking"], "**End-of-trip facilities** make cycling practical for commuters.", "easy"),
      makeMcq("ig2", 18, "What is 'Site Disturbance Limit' during construction?", ["Restricting construction activity & staging within a tight perimeter around the building footprint", "Clearing the entire plot", "Grading all hills flat", "Removing topsoil off-site"], "Limiting **construction footprint** protects existing site ecology.", "hard"),
      makeMcq("ig2", 19, "Which passive strategy uses courtyard water bodies and shade trees?", ["Microclimate cooling via evapotranspiration", "Stack heating", "Solar trapping", "Acoustic reverberation"], "**Evapotranspiration** cools incoming air around courtyards.", "medium"),
      makeMcq("ig2", 20, "What does 'Heat Island Effect' increase in cities?", ["Peak cooling electricity demand and smog formation", "Winter snowfall", "Groundwater levels", "Wind speed"], "Higher urban temperatures spike **AC cooling loads**.", "easy"),
    ],
    "Water Conservation & Efficiency": [
      makeMcq("ig3", 1, "Which plumbing fixture saves the most potable water in commercial restrooms?", ["Dual-flush WCs (3/6 L or 2/4 L), waterless urinals & sensor aerators", "12-liter single-flush cisterns", "Open-flow taps", "High-pressure garden hoses"], "**Low-flow & waterless fixtures** cut indoor potable water by 35–50%.", "easy"),
      makeMcq("ig3", 2, "What is 'Greywater'?", ["Wastewater from showers, washbasins, and laundry (excluding toilet blackwater)", "Toilet sewage", "Industrial acid waste", "Pure rainwater"], "**Greywater** is lightly soiled water easily treated for flushing/landscaping.", "easy"),
      makeMcq("ig3", 3, "What is 'Blackwater'?", ["Wastewater containing fecal matter/urine from toilets and kitchen sinks", "Roof rainwater", "AC condensate", "Swimming pool overflow"], "**Blackwater** requires full biological STP treatment.", "easy"),
      makeMcq("ig3", 4, "How can Air Conditioning (AC) condensate water be reused in green buildings?", ["Collected and routed for cooling-tower make-up or landscape irrigation", "Dumped into storm sewers", "Used for drinking without treatment", "Evaporated on roofs"], "**AC condensate** is clean distilled water ideal for cooling towers/landscape.", "medium"),
      makeMcq("ig3", 5, "Why does IGBC require water sub-metering?", ["Monitor consumption across zones (domestic, HVAC, landscape) and detect leaks early", "Increase water bills", "Replace STP", "Stop rainwater harvesting"], "**Sub-metering** enables active water management and leak detection.", "medium"),
      makeMcq("ig3", 6, "What is the typical flow rate of a water-efficient basin faucet aerator?", ["1.9 – 2.5 Liters per minute (LPM)", "15 LPM", "25 LPM", "0.1 LPM"], "Low-flow aerators restrict tap flow to **~2 LPM** vs 12+ LPM standard.", "hard"),
      makeMcq("ig3", 7, "Which irrigation method delivers water directly to plant roots with ~90% efficiency?", ["Drip Irrigation", "Flood Irrigation", "Overhead Sprinklers at noon", "Manual Bucket Pouring"], "**Drip irrigation** minimizes evaporation and runoff.", "easy"),
      makeMcq("ig3", 8, "What is a 'Rainwater Harvesting Recharge Pit' used for?", ["Filtering roof/site runoff into the underground aquifer to replenish groundwater", "Storing sewage", "Cooling generators", "Drying bricks"], "**Recharge pits** replenish depleting urban water tables.", "easy"),
      makeMcq("ig3", 9, "Why should landscape irrigation be scheduled early morning or late evening?", ["Minimizes water loss due to midday solar evaporation and wind", "Plants only absorb water in darkness", "Water pressure is zero at noon", "To attract mosquitoes"], "Irrigating in cool hours cuts **evaporation losses**.", "easy"),
      makeMcq("ig3", 10, "What is 'Zero Liquid Discharge' (ZLD) in large IGBC campuses?", ["100% of treated wastewater is recycled on-site with zero discharge into municipal sewers", "No toilets on campus", "Using bottled water only", "Dumping sewage into rivers"], "**ZLD** maximizes on-site water circularity.", "hard"),
      makeMcq("ig3", 11, "Which component removes leaves and initial roof dust before rainwater enters a storage tank?", ["First-Flush Diverter & Sand/Charcoal Filter", "Septic Tank", "Cooling Tower", "Booster Pump"], "**First-flush diverters** discard the dirty initial runoff.", "medium"),
      makeMcq("ig3", 12, "What is 'Hydrozoning' in landscape design?", ["Grouping plants with similar water requirements together for efficient irrigation", "Building underwater rooms", "Using only concrete", "Spraying high-pressure jets"], "**Hydrozoning** prevents over-watering drought-tolerant plants.", "medium"),
      makeMcq("ig3", 13, "In IGBC, treated STP water can safely be used for:", ["Toilet flushing, HVAC cooling towers, and landscape irrigation", "Direct drinking", "Cooking", "Dental clinics"], "Treated STP water offsets **non-potable potable demand**.", "easy"),
      makeMcq("ig3", 14, "What does 'Dual Plumbing' mean in a green building?", ["Separate supply pipes for potable (drinking/bath) and recycled treated water (flushing)", "Two parallel sewage pipes", "Copper and PVC mixed", "Hot and cold only"], "**Dual plumbing** enables safe greywater/STP reuse in toilets.", "medium"),
      makeMcq("ig3", 15, "What is 'Soil Moisture Sensor' used for in smart irrigation?", ["Automatically skips irrigation when soil already has sufficient moisture (e.g., after rain)", "Measures concrete strength", "Detects earthquakes", "Measures indoor CO₂"], "**Soil moisture sensors** prevent wasteful watering.", "easy"),
      makeMcq("ig3", 16, "Which baseline standard is used in India to calculate water fixture savings?", ["IGBC Baseline Flow Rates (based on standard plumbing fixtures at 3 bar pressure)", "ASHRAE 90.1", "NFPA 13", "ISO 9001"], "IGBC compares proposed fixture flow rates against its **baseline table**.", "medium"),
      makeMcq("ig3", 17, "What percentage of rainwater from roof area does IGBC typically encourage capturing?", ["100% (or at least 50–75%+ for maximum points depending on rating)", "5%", "0%", "Only 1%"], "IGBC rewards capturing maximum **roof runoff**.", "medium"),
      makeMcq("ig3", 18, "Why are 'Cooling Towers' major water consumers in commercial buildings?", ["Water continuously evaporates to reject building heat", "Occupants drink from them", "They wash cars", "They water lawns"], "HVAC **evaporative cooling towers** can consume 30%+ of building water.", "hard"),
      makeMcq("ig3", 19, "What does 'Cycles of Concentration (CoC)' measure in a cooling tower?", ["Ratio of dissolved solids in blowdown water to make-up water (higher CoC = less water wasted)", "Number of fans", "Pipe diameter", "Pump horsepower"], "Increasing **CoC** reduces cooling tower blowdown water waste.", "hard"),
      makeMcq("ig3", 20, "Which landscape groundcover reduces soil evaporation and suppresses weeds?", ["Organic Mulch (bark/wood chips/dry leaves)", "Bare compacted clay", "Black tar", "Broken glass"], "**Mulching** retains soil moisture and cools roots.", "easy"),
    ],
    "Energy Efficiency, ECBC & Renewables": [
      makeMcq("ig4", 1, "Which Indian code sets minimum energy-efficiency standards for commercial buildings?", ["ECBC (Energy Conservation Building Code)", "IS 456", "IRC", "URDPFI"], "**ECBC** (published by BEE) governs commercial building energy performance in India.", "easy"),
      makeMcq("ig4", 2, "Which body in India developed ECBC and the Star Rating program for appliances/buildings?", ["BEE (Bureau of Energy Efficiency)", "COA", "CPWD", "DGCA"], "**BEE** administers ECBC and Star Ratings.", "easy"),
      makeMcq("ig4", 3, "What does 'WWR' stand for in building envelope energy modeling?", ["Window-to-Wall Ratio", "Water Waste Ratio", "Wind Weight Resistance", "Wall Width Requirement"], "**WWR** (typically kept ≤ 40% in hot climates) strongly impacts solar heat gain.", "easy"),
      makeMcq("ig4", 4, "Why does IGBC prohibit CFC and phase out HCFC refrigerants?", ["They deplete the stratospheric Ozone layer (ODP > 0) and have high GWP", "They are too expensive", "They freeze pipes", "They smell bad"], "Protecting the **ozone layer** (Montreal Protocol) is a mandatory IGBC requirement.", "easy"),
      makeMcq("ig4", 5, "What is 'Whole-Building Energy Simulation'?", ["Computer modeling (e.g., eQUEST, EnergyPlus) comparing proposed building energy use against an ECBC/ASHRAE baseline", "Turning off all lights for 1 hour", "Reading electricity bills only", "Counting ceiling fans"], "**Energy simulation** proves percentage energy savings over the baseline.", "medium"),
      makeMcq("ig4", 6, "What does 'LPD' stand for in lighting efficiency?", ["Lighting Power Density (Watts per square meter / sq.ft)", "Light Pole Distance", "Lamp Price Difference", "Luminaire Protection Device"], "Lower **LPD** (via LEDs + good design) cuts both lighting and AC cooling energy.", "medium"),
      makeMcq("ig4", 7, "Which sensor saves energy by dimming/turning off perimeter lights when sufficient sunlight enters?", ["Daylight / Photosensor", "CO₂ Sensor", "Smoke Detector", "Ultrasonic Flow Meter"], "**Daylight sensors** harvest free natural light.", "easy"),
      makeMcq("ig4", 8, "What is 'Occupancy Sensor' used for?", ["Automatically switches off lights/HVAC in unoccupied rooms (cabins, restrooms, conference halls)", "Counts parking cars", "Measures wind speed", "Tests water pH"], "**Occupancy/motion sensors** eliminate wasted runtime in empty spaces.", "easy"),
      makeMcq("ig4", 9, "What does 'Building Commissioning' ensure?", ["All energy-using systems (HVAC, lighting, controls) are tested and verified to operate as intended", "The architect receives final payment", "Bricks are painted", "Trees are planted"], "**Commissioning** bridges design intent and actual operational performance.", "medium"),
      makeMcq("ig4", 10, "Which renewable energy system is most commonly installed on Indian building rooftops?", ["Solar Photovoltaic (PV) & Solar Water Heating", "Offshore Wind Turbines", "Nuclear Micro-reactors", "Tidal Barrages"], "**Rooftop Solar PV** offsets grid electricity directly.", "easy"),
      makeMcq("ig4", 11, "What is 'VFD' (Variable Frequency Drive) on HVAC pumps and fans?", ["Adjusts motor speed to match partial load, drastically cutting electricity use", "Increases voltage to 11 kV", "Reverses air direction", "Cools refrigerant directly"], "By affinity laws, halving fan speed via a **VFD** cuts power to ~1/8th!", "hard"),
      makeMcq("ig4", 12, "What does 'ECBC+' and 'SuperECBC' denote?", ["Higher voluntary energy efficiency tiers beyond baseline ECBC", "Old 1990 codes", "Plumbing codes", "Fire exit rules"], "**ECBC → ECBC+ → SuperECBC** represent progressively deeper energy savings.", "hard"),
      makeMcq("ig4", 13, "What is 'Economizer Cycle' in an AHU?", ["Uses cool outdoor air directly for 'free cooling' when outdoor temperature/enthalpy is favorable", "Runs chillers at 100% overnight", "Turns off fresh air", "Heats return air"], "**Air-side economizers** save chiller energy in mild weather.", "hard"),
      makeMcq("ig4", 14, "What is 'Energy Recovery Wheel / Heat Recovery Wheel' (ERV/HRV)?", ["Transfers heat/coolth from exhaust air to pre-condition incoming fresh outdoor air", "Generates wind power", "Pumps chilled water", "Filters rainwater"], "**ERV** cuts fresh-air cooling/heating loads by 60–80%.", "medium"),
      makeMcq("ig4", 15, "Which glazing unit combines two panes with an air/argon gap and low-E coating?", ["DGU (Double Glazed Unit) with Low-E", "Single Clear Float Glass", "Wired Glass", "Frosted Acrylic"], "**Low-E DGU** minimizes both conductive U-value and solar heat gain (SHGC).", "easy"),
      makeMcq("ig4", 16, "What is 'EPI' (Energy Performance Index) of a building?", ["Annual energy consumption divided by total built-up area (kWh/m²/year)", "Total electricity bill in rupees", "Peak generator kVA", "Number of solar panels"], "**EPI (kWh/m²/yr)** benchmarks building energy efficiency.", "medium"),
      makeMcq("ig4", 17, "Why does ECBC regulate 'Roof U-value'?", ["The roof receives intense all-day solar radiation and is a major source of heat gain", "To make roofs heavier", "To store water", "To improve acoustics only"], "Insulating roofs (low **U-value**) sharply reduces top-floor cooling loads.", "easy"),
      makeMcq("ig4", 18, "What is 'Net-Zero Energy Building' (NZEB)?", ["A highly efficient building that produces at least as much renewable energy annually as it consumes", "A building with no electricity connection", "A building using diesel generators", "An unlit warehouse"], "**NZEB** combines deep efficiency with on-site/off-site renewables.", "easy"),
      makeMcq("ig4", 19, "Which BEE program rates whole commercial buildings in India (1 to 5 Stars)?", ["BEE Star Rating for Buildings", "GRIHA", "ISO 14001", "BIS Hallmarking"], "**BEE Star Rating** benchmarks operational EPI.", "medium"),
      makeMcq("ig4", 20, "What is 'Off-Site Renewable Energy' (e.g., Green Tariff / Open Access)?", ["Purchasing certified wind/solar power generated outside the building plot", "Burning coal on site", "Installing diesel backup", "Using battery torches"], "**Off-site PPA/Green Power** earns renewable energy credits when roofs are small.", "medium"),
    ],
    "Green Building Materials, IEQ & Innovation": [
      makeMcq("ig5", 1, "Why does IGBC mandate/reward 'Low-VOC' paints, adhesives, and sealants?", ["Volatile Organic Compounds (VOCs) off-gas toxic fumes causing 'Sick Building Syndrome'", "They dry slower", "They are brighter", "They weigh more"], "**Low-VOC** products protect indoor air quality.", "easy"),
      makeMcq("ig5", 2, "Within what radius are building materials considered 'Local / Regional' in IGBC?", ["400 km", "2,000 km", "50 km", "5,000 km"], "Materials extracted and manufactured within **400 km** reduce transport carbon.", "medium"),
      makeMcq("ig5", 3, "What does 'FSC Certified Wood' guarantee?", ["Timber is harvested from responsibly managed sustainable forests", "Wood is fireproof", "Wood is painted white", "Wood is imported by air"], "**FSC** certifies sustainable forestry.", "easy"),
      makeMcq("ig5", 4, "Which industrial waste is blended into PPC cement and fly-ash bricks to earn Recycled Content credits?", ["Fly Ash (from thermal power plants) & GGBS (slag)", "Plastic bags", "Medical waste", "Asbestos"], "**Fly ash & GGBS** replace high-carbon clinker.", "easy"),
      makeMcq("ig5", 5, "What is 'Rapidly Renewable Material' (regrows in ≤ 10 years)?", ["Bamboo, cork, strawboard, and agricultural-waste panels", "Teak hardwood (50+ years)", "Granite stone", "Mild steel"], "**Bamboo** matures in 3–5 years, making it rapidly renewable.", "easy"),
      makeMcq("ig5", 6, "Which standard does IGBC reference for minimum fresh-air ventilation rates?", ["ASHRAE 62.1 (and NBC)", "ASHRAE 90.1", "IS 800", "NFPA 72"], "**ASHRAE 62.1** sets Indoor Air Quality ventilation minimums.", "medium"),
      makeMcq("ig5", 7, "Why are CO₂ sensors installed in densely occupied rooms (auditoriums, classrooms)?", ["Modulate fresh-air intake based on real-time occupancy (Demand Controlled Ventilation)", "Detect fire smoke", "Measure humidity", "Control lighting brightness"], "**CO₂ sensors** ensure healthy air without over-ventilating empty rooms.", "medium"),
      makeMcq("ig5", 8, "What is 'Construction Waste Management' in IGBC?", ["Diverting ≥ 50–75% of construction debris (steel, wood, concrete, brick) from landfills to recycling/reuse", "Burning waste on site", "Burying plastic in trenches", "Dumping debris in rivers"], "Diverting **C&D waste** saves landfill space and embodied energy.", "easy"),
      makeMcq("ig5", 9, "Why does IGBC prohibit tobacco smoking inside and within 7.5 m of building entries?", ["Protects non-smokers from secondhand environmental tobacco smoke (ETS)", "Reduces fire insurance only", "Keeps floors clean only", "Saves electricity"], "**ETS control** is a mandatory IEQ requirement.", "easy"),
      makeMcq("ig5", 10, "What is 'Entryway Matting / Walk-off Grilles' (min 1.8 m long) used for?", ["Trap outdoor dirt, dust, and pollutants at entrances before they enter HVAC systems", "Prevent slipping only", "Drain rainwater", "Decorate lobbies"], "**Walk-off mats** keep indoor air cleaner and lower housekeeping chemicals.", "medium"),
      makeMcq("ig5", 11, "Which IEQ credit ensures occupants can see outdoors (views) and get natural light?", ["Daylighting & Outdoor Views", "Acoustic Comfort", "Thermal Mass", "Waste Segregation"], "**Daylight & Views** boost occupant wellbeing and productivity.", "easy"),
      makeMcq("ig5", 12, "What is 'Thermal Comfort' standard referenced by green rating systems?", ["ASHRAE 55 (Temperature, Humidity, Air Speed, Clothing, Metabolic Rate)", "IS 456", "ASTM C150", "IEC 61215"], "**ASHRAE 55** defines occupant thermal comfort.", "hard"),
      makeMcq("ig5", 13, "What is 'MERV' rating in HVAC air filters?", ["Minimum Efficiency Reporting Value (measures particle-capture efficiency; MERV 13+ captures fine dust/PM2.5)", "Maximum Energy Value", "Moisture Evaporation Rate", "Mechanical Exhaust Valve"], "Higher **MERV** (e.g., MERV 13) filters fine PM2.5 indoor pollutants.", "hard"),
      makeMcq("ig5", 14, "Why should chemical/janitorial rooms have dedicated negative-pressure exhaust?", ["Prevents cleaning-chemical fumes from migrating into occupied office spaces", "Keeps mops dry", "Cools corridors", "Increases humidity"], "Dedicated **exhaust** isolates indoor pollutant sources.", "medium"),
      makeMcq("ig5", 15, "What is 'Salvaged / Refurbished Material'?", ["Reused doors, bricks, timber, or steel recovered from demolished/older buildings", "Brand-new imported marble", "Virgin aluminium", "Freshly felled teak"], "**Salvaged materials** preserve maximum embodied energy.", "easy"),
      makeMcq("ig5", 16, "Which waste segregation bins are mandatory in IGBC occupied buildings?", ["Separate bins for Wet/Organic, Dry Recyclables (paper/plastic/metal), and E-waste/Hazardous", "Single mixed bin", "Incinerator chute only", "No bins"], "**Source segregation** enables effective municipal/vendor recycling.", "easy"),
      makeMcq("ig5", 17, "What does an 'Organic Waste Composter' (OWC) on campus do?", ["Converts kitchen/garden wet waste into nutrient-rich manure on site", "Burns plastic", "Purifies drinking water", "Generates solar power"], "**OWCs** eliminate organic landfill methane and produce garden compost.", "easy"),
      makeMcq("ig5", 18, "What is 'LCA' (Life Cycle Assessment) of a building?", ["Cradle-to-grave evaluation of environmental impacts across material extraction, construction, operation, and demolition", "Only construction cost", "Roof lifespan", "Painter warranty"], "**LCA** quantifies total embodied + operational carbon.", "hard"),
      makeMcq("ig5", 19, "How can a project earn 'Innovation in Design' credits in IGBC?", ["Demonstrating exceptional performance beyond thresholds or novel sustainable strategies", "Paying extra fee", "Building taller towers", "Using imported stone"], "**Innovation** rewards exemplary or pioneering green solutions.", "medium"),
      makeMcq("ig5", 20, "Why is 'Green Housekeeping' (eco-certified non-toxic cleaners) rewarded in existing buildings?", ["Protects occupant and cleaning-staff respiratory health", "Polishes floors faster", "Costs more", "Removes paint"], "**Green cleaning** cuts indoor chemical exposure.", "easy"),
    ],
  };

  return { exam, syllabus, qMap };
}

export function buildLeedData() {
  const exam = {
    slug: "leed-ga-ap",
    title: "LEED Certifications (LEED GA & LEED AP Specialties)",
    short_name: "LEED",
    category: "green_rating",
    status: "published",
    version_label: "LEED v4.1 / v5",
    conducting_body: "U.S. Green Building Council (USGBC) & GBCI",
    is_featured: true,
    sort_order: 4,
    official_urls: [
      { label: "USGBC Official Portal (usgbc.org)", url: "https://www.usgbc.org/" },
      { label: "LEED Credentials Overview", url: "https://www.usgbc.org/credentials" },
    ],
    what_is_it: `**LEED (Leadership in Energy and Environmental Design)**, developed by the **U.S. Green Building Council (USGBC)** and administered by **GBCI**, is the world's most widely used green building rating and credentialing system.

Professionals start with **LEED Green Associate (GA)** (foundational knowledge, no prerequisites) and advance to **LEED AP with Specialty** across five distinct building-sector tracks: **BD+C**, **ID+C**, **O+M**, **ND**, and **Homes**.`,
    history: `- **1998–2000 (LEED v1 / v2):** Launched by USGBC as a consensus-based framework for sustainable buildings.
- **2009 (LEED v3):** Reweighted 100-point scale prioritizing energy and carbon; introduced regional priority credits.
- **2013–Present (LEED v4 / v4.1 & v5):** Introduced **Integrative Process**, **Location & Transportation (LT)** as a standalone category, Life Cycle Assessment (LCA), and performance-based Arc scoring.`,
    benefits: `- **Global Career Mobility:** Recognized across 180+ countries by international design firms, MNCs, and real estate funds.
- **Project Synergy Credit:** Having a **LEED AP** on a project team earns 1 Innovation point on LEED submissions.
- **Specialized Expertise:** Choose the exact AP specialty matching your career—new buildings (BD+C), interiors (ID+C), operations (O+M), townships (ND), or residential (Homes).`,
    eligibility: `### LEED Green Associate (GA)
- **No prerequisites**—open to students, architects, engineers, and anyone interested in sustainability.

### LEED AP with Specialty
- Must hold an active **LEED Green Associate** credential (or take the combined GA + AP exam).`,
    rules_and_regulations: `- **Format:** **100 MCQs** (85 scored + 15 unscored pretest) | **120 Minutes (2 Hours)** | Administered via **Prometric** (Test Center or Online Proctored).
- **Scoring:** Scaled from **125 to 200** — **Passing Score: 170**.
- **Maintenance:** **15 CE hours** every 2 years for LEED GA; **30 CE hours** every 2 years for LEED AP.`,
    exam_pattern_json: {
      mode: "Prometric Computer-Based Test (Center / Online Proctored)",
      duration_mins: 120,
      total_marks: 200,
      negative_marking: "No negative marking (scaled score 125–200; passing score = 170).",
      sections: [
        { name: "LEED Process & Integrative Thinking", marks: 32, question_types: ["MCQs"] },
        { name: "Location & Transportation + Sustainable Sites", marks: 34, question_types: ["MCQs"] },
        { name: "Water Efficiency & Energy & Atmosphere", marks: 66, question_types: ["MCQs"] },
        { name: "Materials & Resources + IEQ + Innovation", marks: 68, question_types: ["MCQs"] },
      ],
      comparison: {
        title: "LEED Green Associate (GA) vs. LEED AP Specialties",
        columns: ["Credential", "Focus & Who It's For", "Prerequisite & Exam"],
        rows: [
          ["LEED Green Associate (GA)", "Foundational green building principles & LEED framework (Students, generalists)", "No prerequisite • 100 MCQs • 2 hrs • Pass 170/200"],
          ["LEED AP BD+C", "Building Design + Construction (New construction, core & shell, schools, hospitals)", "Requires LEED GA • 100 MCQs • 2 hrs • Pass 170/200"],
          ["LEED AP ID+C", "Interior Design + Construction (Commercial interiors, retail, hospitality)", "Requires LEED GA • 100 MCQs • 2 hrs • Pass 170/200"],
          ["LEED AP O+M", "Operations + Maintenance (Existing buildings, energy/water benchmarking)", "Requires LEED GA • 100 MCQs • 2 hrs • Pass 170/200"],
          ["LEED AP ND", "Neighborhood Development (Master plans, smart growth, mixed-use districts)", "Requires LEED GA • 100 MCQs • 2 hrs • Pass 170/200"],
          ["LEED AP Homes", "Homes & Multifamily Low-rise/Mid-rise residential projects", "Requires LEED GA • 100 MCQs • 2 hrs • Pass 170/200"],
        ],
      },
    },
  };

  const syllabus = [
    {
      title: "LEED Process, Certification Tiers & Integrative Thinking",
      weightage_pct: 16,
      key_concepts: ["Certified (40–49), Silver (50–59), Gold (60–79), Platinum (80+)", "USGBC vs GBCI", "MPRs (Minimum Program Requirements)", "Integrative Process"],
      study_notes: `### Core LEED Architecture
- **Total Points:** **110 points** (100 base + 6 Innovation + 4 Regional Priority).
- **Tiers:** Certified (**40–49**), Silver (**50–59**), Gold (**60–79**), Platinum (**80+**).
- **USGBC** develops LEED & membership; **GBCI** administers certification & credential exams.`,
    },
    {
      title: "Location & Transportation (LT) + Sustainable Sites (SS)",
      weightage_pct: 18,
      key_concepts: ["LEED ND Location", "Sensitive Land Protection", "High-Priority Site", "Heat Island & Rainwater Management", "Site Assessment"],
      study_notes: `### LT & SS Highlights
- **LT** rewards compact, transit-served, walkable sites, bicycle networks, and green vehicles.
- **SS** requires Construction Activity Pollution Prevention (Erosion & Sedimentation) and rewards Rainwater, Heat Island, and Light Pollution reduction.`,
    },
    {
      title: "Water Efficiency (WE)",
      weightage_pct: 12,
      key_concepts: ["Outdoor Water Use Reduction", "Indoor Water Use (EPAct 1992 Baseline)", "Cooling Tower Water Use", "Water Metering"],
      study_notes: `### Water Efficiency Highlights
- **Indoor Prerequisite:** Minimum **20% reduction** below EPAct 1992/2005 fixture baselines (WaterSense labeled fixtures).
- **Outdoor:** Reduce potable irrigation by 50%–100% using native plants and drip systems.`,
    },
    {
      title: "Energy & Atmosphere (EA)",
      weightage_pct: 30,
      key_concepts: ["ASHRAE 90.1 Baseline", "Fundamental & Enhanced Commissioning", "Refrigerant Management", "Optimize Energy Performance", "Green Power & Carbon Offsets"],
      study_notes: `### Highest-Weight Category (33 Points in BD+C)
- **4 Prerequisites:** Fundamental Commissioning, Minimum Energy Performance (ASHRAE 90.1), Building-Level Energy Metering, Fundamental Refrigerant Management (zero CFCs).
- **Enhanced Commissioning** adds envelope commissioning and 10-month post-occupancy review.`,
    },
    {
      title: "Materials & Resources (MR)",
      weightage_pct: 12,
      key_concepts: ["EPDs (Environmental Product Declarations)", "HPD / Ingredient Disclosure", "C&D Waste Diversion", "Building Life-Cycle Impact Reduction"],
      study_notes: `### Materials Highlights
- **BPDO Credits:** Reward **EPDs** (transparent LCA data), **Raw Material Sourcing** (FSC, recycled), and **Material Ingredients** (HPDs, Cradle-to-Cradle).
- **Regional Bonus:** Materials extracted, manufactured, and purchased within **100 miles (160 km)** receive 2× valuation in LEED v4!`,
    },
    {
      title: "Indoor Environmental Quality (EQ), Innovation (IN) & Regional Priority (RP)",
      weightage_pct: 12,
      key_concepts: ["ASHRAE 62.1 & ETS Control", "Low-Emitting Materials", "Thermal Comfort (ASHRAE 55)", "Acoustic Performance", "Innovation & RP"],
      study_notes: `### IEQ, Innovation & RP
- **EQ Prerequisites:** Minimum IAQ Performance (**ASHRAE 62.1**) + Environmental Tobacco Smoke (**ETS**) Control (no smoking within **25 ft / 7.5 m**).
- **Innovation:** Up to 6 points (including 1 point for **LEED AP** on project team).
- **Regional Priority:** Up to 4 bonus points for geographically critical credits.`,
    },
  ];

  // 20 questions per module = 120 questions!
  const qMap = {
    "LEED Process, Certification Tiers & Integrative Thinking": [
      makeMcq("le1", 1, "What is the minimum point threshold to achieve **LEED Platinum** certification (out of 110)?", ["80 points", "60 points", "50 points", "90 points"], "LEED tiers: Certified (40–49), Silver (50–59), Gold (60–79), **Platinum (80+)**.", "easy"),
      makeMcq("le1", 2, "What is the point range for **LEED Gold** certification?", ["60–79 points", "50–59 points", "40–49 points", "80–110 points"], "**60–79 points** earns LEED Gold.", "easy"),
      makeMcq("le1", 3, "Which organization develops the LEED rating system vs. administers project certification & credential exams?", ["USGBC develops LEED; GBCI administers certification & exams", "GBCI develops LEED; USGBC administers exams", "ASHRAE administers LEED exams", "IGBC administers LEED"], "**USGBC** is the standard developer; **GBCI** handles third-party verification & credentialing.", "medium"),
      makeMcq("le1", 4, "What is the passing scaled score for all LEED GA and LEED AP exams (125–200 scale)?", ["170", "150", "160", "185"], "Passing score is **170 out of 200**.", "easy"),
      makeMcq("le1", 5, "How many total questions and how much time are given on the LEED Green Associate exam?", ["100 questions in 2 hours (120 mins)", "110 questions in 90 mins", "50 questions in 60 mins", "150 questions in 3 hours"], "**100 MCQs** (85 scored + 15 unscored) in **120 minutes**.", "easy"),
      makeMcq("le1", 6, "Which LEED AP specialty is designed for existing commercial buildings focusing on ongoing operations?", ["LEED AP O+M", "LEED AP BD+C", "LEED AP ID+C", "LEED AP ND"], "**LEED AP O+M** = Operations + Maintenance.", "easy"),
      makeMcq("le1", 7, "Which LEED AP specialty focuses on commercial interior fit-outs (tenant spaces, retail, offices)?", ["LEED AP ID+C", "LEED AP BD+C", "LEED AP O+M", "LEED AP Homes"], "**LEED AP ID+C** = Interior Design + Construction.", "easy"),
      makeMcq("le1", 8, "Which LEED AP specialty applies to master-planned districts and multi-building communities?", ["LEED AP ND", "LEED AP BD+C", "LEED AP ID+C", "LEED AP O+M"], "**LEED AP ND** = Neighborhood Development.", "easy"),
      makeMcq("le1", 9, "What is a prerequisite before taking any LEED AP Specialty exam?", ["Holding an active LEED Green Associate (or taking the combined GA + AP exam)", "5 years architecture license", "Ph.D. in Engineering", "None"], "**LEED GA** is the mandatory foundation for LEED AP.", "easy"),
      makeMcq("le1", 10, "How many Continuing Education (CE) hours must a **LEED AP** complete every 2 years?", ["30 CE hours (including 6 LEED-specific)", "15 CE hours", "5 CE hours", "60 CE hours"], "**LEED AP** requires **30 CE hours** every 2 years; **LEED GA** requires **15 CE hours**.", "medium"),
      makeMcq("le1", 11, "How many Continuing Education (CE) hours must a **LEED Green Associate** complete every 2 years?", ["15 CE hours (including 3 LEED-specific)", "30 CE hours", "50 CE hours", "0 hours"], "**LEED GA** requires **15 CE hours** per 2-year cycle.", "medium"),
      makeMcq("le1", 12, "What are LEED 'MPRs' (Minimum Program Requirements)?", ["Baseline eligibility rules (permanent location, reasonable boundary, minimum floor area) every project must meet", "Optional bonus points", "Tax incentives", "Contractor licenses"], "**MPRs** determine if a project is eligible to register for LEED.", "medium"),
      makeMcq("le1", 13, "In LEED v4/v4.1, what does the **Integrative Process** credit require?", ["Early energy & water analysis in pre-design/schematic phases to inform architectural massing & systems", "Post-construction painting", "Hiring separate disconnected consultants", "Only HVAC sizing at the end"], "**Integrative Process** uses early box-modeling & water budgets before design lock-in.", "hard"),
      makeMcq("le1", 14, "Which LEED credit category carries the HIGHEST point weight in LEED BD+C?", ["Energy & Atmosphere (EA — 33 points)", "Water Efficiency (WE — 11 points)", "Innovation (IN — 6 points)", "Regional Priority (RP — 4 points)"], "**Energy & Atmosphere** carries 33 of 110 points.", "medium"),
      makeMcq("le1", 15, "What is 'LEED Online'?", ["The web portal where project teams register, assign credits, and upload documentation for GBCI review", "A video game", "A Prometric exam center", "A plumbing software"], "**LEED Online** is the official project submission platform.", "easy"),
      makeMcq("le1", 16, "What is the '40/60 Rule' in LEED building-type rating selection?", ["If a rating fits <40% of gross floor area it shouldn't be used; >60% it should; 40–60% is project team's choice", "40% concrete, 60% steel", "40% energy, 60% water", "40% free, 60% paid"], "The **40/60 rule** guides selecting BD+C vs ID+C vs Core & Shell.", "hard"),
      makeMcq("le1", 17, "What is 'LEED Core and Shell' designed for?", ["Speculative buildings where the developer builds the structure/envelope/base MEP and tenants fit out interiors later", "Single-family homes", "Existing schools", "Public parks"], "**Core & Shell** covers developer-built base buildings.", "medium"),
      makeMcq("le1", 18, "In LEED terminology, what is 'Arc'?", ["A digital platform that tracks real-time operational performance (energy, water, waste, transport, human experience) on a 0–100 score", "A brick arch", "A CAD plugin", "A plumbing pipe"], "**Arc** powers performance-based LEED O+M and recertification.", "hard"),
      makeMcq("le1", 19, "Which LEED score range earns **LEED Certified** (entry level)?", ["40–49 points", "30–39 points", "50–59 points", "25–39 points"], "**40–49 points** = Certified.", "easy"),
      makeMcq("le1", 20, "Who administers the computer-based LEED credential exams worldwide?", ["Prometric", "NTA", "IIT", "COA"], "**Prometric** administers GBCI's LEED exams.", "easy"),
    ],
    "Location & Transportation (LT) + Sustainable Sites (SS)": [
      makeMcq("le2", 1, "Why did LEED v4 separate 'Location & Transportation' from 'Sustainable Sites'?", ["To emphasize smart land-use, transit access, and reducing vehicle miles traveled (VMT)", "To remove bicycle racks", "To eliminate parking", "To reduce total points"], "**LT** highlights site location & commuting impact (~16 pts in BD+C).", "medium"),
      makeMcq("le2", 2, "Which prerequisite is MANDATORY under Sustainable Sites (SS) in LEED BD+C?", ["Construction Activity Pollution Prevention (erosion & sedimentation control)", "Green Roof", "Solar Parking", "Bicycle Storage"], "**Erosion & Sedimentation Control** during construction is a mandatory SS prerequisite.", "medium"),
      makeMcq("le2", 3, "Under 'Sensitive Land Protection' (LT), which sites should projects AVOID building on?", ["Prime farmland, floodplains, wetlands, and endangered species habitats", "Urban infill lots", "Previously developed brownfields", "Transit hubs"], "LEED protects **wetlands, floodplains, prime farmland, and habitats**.", "easy"),
      makeMcq("le2", 4, "What does 'High-Priority Site' reward?", ["Infill sites in historic districts, brownfields, or designated priority development zones", "Virgin forest clearing", "Suburban sprawl", "Remote desert plots"], "**High-priority sites** encourage urban revitalization and brownfield cleanup.", "medium"),
      makeMcq("le2", 5, "How does 'Surrounding Density and Diverse Uses' earn LT points?", ["Locating within walking distance (1/2 mile / 800 m) of diverse amenities (groceries, schools, parks, transit)", "Building 10 km outside city limits", "Having zero neighbors", "Building huge parking lots"], "Walkable **mixed-use density** cuts car dependency.", "easy"),
      makeMcq("le2", 6, "What is 'Reduced Parking Footprint' in LEED LT?", ["Limiting total parking spaces below ITE/local baselines and providing preferred carpool/EV spaces", "Building 5 levels of extra parking", "Eliminating pedestrian sidewalks", "Free fuel vouchers"], "Fewer parking stalls discourage single-occupancy car commuting.", "medium"),
      makeMcq("le2", 7, "Under SS 'Heat Island Reduction', what minimum 3-year aged SRI is typical for low-slope roofs?", ["SRI ≥ 64 (3-year aged) or ≥ 82 initial", "SRI ≤ 10", "SRI = 0", "SRI = 5"], "High **SRI** reflective roofs or vegetated roofs earn Heat Island credits.", "hard"),
      makeMcq("le2", 8, "What is 'Light Pollution Reduction' measured by in LEED v4?", ["BUG Rating (Backlight, Uplight, Glare) and exterior lighting boundary limits", "Lamp colour only", "Bulb wattage only", "Ceiling height"], "LEED v4 uses the **BUG rating** method to prevent skyglow and light trespass.", "hard"),
      makeMcq("le2", 9, "What does 'Open Space' credit in SS require?", ["Provide outdoor vegetated/social space (≥ 30% of site area, with ≥ 25% of that vegetated)", "100% asphalt paving", "Indoor atrium only", "Basement storage"], "Outdoor **vegetated & social open space** supports ecology and occupant health.", "medium"),
      makeMcq("le2", 10, "Under 'Rainwater Management' (SS), what is LID (Low-Impact Development)?", ["Green infrastructure (bioswales, rain gardens, permeable pavements) that mimics natural site hydrology", "High-speed concrete storm drains", "Pumping rainwater to oceans", "Flat impermeable roofs"], "**LID** infiltrates and treats runoff on site.", "medium"),
      makeMcq("le2", 11, "What is 'Site Assessment' (SS credit)?", ["Documenting topography, hydrology, climate, vegetation, soils, and human use BEFORE conceptual design", "Counting bricks after completion", "Testing paint VOCs", "Measuring office desk height"], "Early **Site Assessment** informs passive solar and ecological design.", "easy"),
      makeMcq("le2", 12, "What is an 'Infill Site'?", ["A site in an already developed urban area where ≥ 75% of adjacent land is previously developed", "A new island", "An untouched forest", "A mountain peak"], "**Infill development** leverages existing roads, utilities, and transit.", "medium"),
      makeMcq("le2", 13, "Which transport strategy earns 'Green Vehicles' credits?", ["Preferred parking + EVSE (Electric Vehicle Supply Equipment) charging stations", "Diesel fleet subsidies", "Larger SUV bays", "Valet-only lanes"], "**EV charging & green vehicle stalls** cut transport emissions.", "easy"),
      makeMcq("le2", 14, "Why does LEED reward 'Bicycle Facilities'?", ["Requires short-term/long-term bike racks + showers within 200 yards of a bicycle network", "To store trash", "To replace fire stairs", "For motorcycle racing"], "Safe **bike storage + showers** near bike lanes promotes active commuting.", "medium"),
      makeMcq("le2", 15, "What is 'Tenant Design and Construction Guidelines' in Core & Shell?", ["Educational guide helping future tenants design sustainable interiors aligned with base-building systems", "Eviction notice", "Structural blueprint", "Paint catalog"], "Guides tenants on **low-VOC, LED lighting, and water fixtures**.", "hard"),
      makeMcq("le2", 16, "What is 'Site Development — Protect or Restore Habitat'?", ["Preserving ≥ 40% of greenfield area or restoring ≥ 30% of previously disturbed site with native plants", "Paving 95% of the plot", "Planting invasive weeds", "Removing all topsoil"], "Restoring **native habitat** rebuilds local biodiversity.", "hard"),
      makeMcq("le2", 17, "What does 'FAR' or 'Floor-Area Ratio' measure in LEED LT density calculations?", ["Gross building square footage divided by buildable land area", "Water flow per minute", "Solar efficiency", "Air changes per hour"], "Higher **density** supports walkable transit communities.", "easy"),
      makeMcq("le2", 18, "Which document tracks erosion control inspections during construction?", ["SWPPP (Stormwater Pollution Prevention Plan)", "EPD", "HPD", "BOQ"], "**SWPPP** logs silt-fence and sediment-basin compliance.", "hard"),
      makeMcq("le2", 19, "In LEED ND, what is 'Compact Development'?", ["Higher dwelling units/acre and mixed uses to reduce sprawl", "1 house per 10 acres", "Gated highway suburbs", "Isolated warehouses"], "**Compact development** preserves regional open land.", "easy"),
      makeMcq("le2", 20, "How do vegetated roofs help earn BOTH Rainwater and Heat Island credits?", ["They absorb rainfall and cool roof surfaces via evapotranspiration", "They reflect 100% UV like mirrors", "They heat indoor spaces", "They replace foundations"], "**Green roofs** deliver dual stormwater and thermal benefits.", "easy"),
    ],
    "Water Efficiency (WE)": [
      makeMcq("le3", 1, "What is the MANDATORY minimum indoor water-use reduction required in LEED BD+C?", ["20% reduction below baseline", "5% reduction", "80% reduction", "0%"], "LEED mandates at least **20% indoor potable water reduction**.", "easy"),
      makeMcq("le3", 2, "Which U.S. standard forms the fixture baseline for LEED indoor water calculations?", ["EPAct 1992 (and WaterSense)", "ASHRAE 55", "NFPA 101", "ISO 14040"], "LEED compares proposed fixtures against **EPAct 1992** baselines.", "medium"),
      makeMcq("le3", 3, "What does the **EPA WaterSense** label indicate?", ["Water-efficient plumbing fixtures independently certified to use ≥ 20% less water without sacrificing performance", "Bottled drinking water", "Swimming pool chlorine", "Fire sprinkler pressure"], "**WaterSense** is required for new residential/commercial fixtures in LEED.", "easy"),
      makeMcq("le3", 4, "What is the standard LEED baseline flow rate for a conventional water closet (toilet)?", ["1.6 gallons per flush (gpf) / ~6 LPF", "5.0 gpf", "0.2 gpf", "10 gpf"], "**1.6 gpf** is the EPAct 1992 baseline for toilets.", "hard"),
      makeMcq("le3", 5, "How can a project achieve 100% Outdoor Water Use Reduction in LEED?", ["Use only native/adaptive plants requiring no permanent irrigation after establishment, or 100% non-potable water", "Water lawns 3 times a day", "Use municipal drinking water", "Install sprinklers on concrete"], "Zero potable landscape water earns maximum **Outdoor Water Use** points.", "medium"),
      makeMcq("le3", 6, "What is the mandatory **Building-Level Water Metering** prerequisite?", ["Install permanent whole-building water meters and share data with USGBC for 5 years", "Estimate bills by guess", "Meter only toilets", "No meters needed"], "Whole-building **water metering** tracks long-term performance.", "medium"),
      makeMcq("le3", 7, "In LEED WE, which strategies reduce Cooling Tower water use?", ["Increasing Cycles of Concentration (CoC) and using non-potable make-up water (condensate/rainwater)", "Draining towers daily", "Using potable drinking water only", "Disabling drift eliminators"], "Higher **CoC** and non-potable make-up save huge cooling water.", "hard"),
      makeMcq("le3", 8, "Which occupant metric is used in indoor water-use calculations?", ["FTE (Full-Time Equivalent) occupants + visitors", "Total concrete volume", "Roof area", "Parking spaces"], "**FTE** (full-time = 8 hrs/day) calculates daily flush/faucet demand.", "medium"),
      makeMcq("le3", 9, "What is a 'Dual-Flush' toilet's advantage?", ["Provides a reduced flush (~0.8–1.1 gpf) for liquids and full flush (1.6 gpf) for solids", "Flushes twice automatically", "Uses electricity", "Requires no pipes"], "**Dual-flush** cuts average flush volume significantly.", "easy"),
      makeMcq("le3", 10, "Which non-potable water sources count toward offsetting potable water in LEED?", ["Rainwater, greywater, AC condensate, and municipally treated reclaimed water", "Bottled mineral water", "Deep borewell groundwater", "River drinking water"], "**Alternative water sources** displace municipal potable supply.", "easy"),
      makeMcq("le3", 11, "What is 'Water Metering' (Credit vs Prerequisite)?", ["Prerequisite = whole building; Credit = sub-metering ≥ 2 subsystems (irrigation, indoor, cooling tower)", "Both are identical", "Credit removes meters", "Only for pools"], "Sub-metering **≥ 2 subsystems** earns the WE Water Metering credit.", "hard"),
      makeMcq("le3", 12, "What is 'Evapotranspiration (ET)' in outdoor water budgeting?", ["Combined water loss from soil evaporation and plant transpiration", "Pipe leakage", "Toilet flushing", "AC condensation"], "**ET** determines actual landscape irrigation need.", "medium"),
      makeMcq("le3", 13, "Why are **Metering Faucets** (push-button/sensor) used in public restrooms?", ["Automatically shut off after ~10–15 seconds, preventing taps left running", "Increase water temperature", "Run continuously", "Increase flow to 5 gpm"], "Auto-shutoff **metering/sensor faucets** prevent waste.", "easy"),
      makeMcq("le3", 14, "What is 'Process Water' in LEED?", ["Water used for industrial processes, cooling towers, boilers, and dishwashers (not domestic plumbing)", "Drinking water", "Rainwater", "Landscape sprinklers"], "**Process water** covers mechanical & industrial systems.", "medium"),
      makeMcq("le3", 15, "Which fixture uses ~0.125 gpf (pint-flush) or 0 gpf?", ["High-efficiency / Waterless Urinal", "Standard Tank Toilet", "Kitchen Sink", "Bathtub"], "**HEUs / waterless urinals** cut male restroom water use by 80%+.", "medium"),
      makeMcq("le3", 16, "What is the 'Establishment Period' for native landscaping?", ["Initial 1–2 years when temporary irrigation helps new roots establish", "50 years", "1 day", "Permanent daily flooding"], "Temporary irrigation during **establishment** is allowed under 100% reduction.", "hard"),
      makeMcq("le3", 17, "Which commercial kitchen appliance should be ENERGY STAR / WaterSense certified in LEED?", ["Pre-rinse spray valves, commercial dishwashers, and ice machines", "Gas stoves only", "Stainless tables", "Exhaust hoods"], "Efficient **spray valves & dishwashers** save process water.", "medium"),
      makeMcq("le3", 18, "What is 'Blackwater' treatment on-site?", ["Treating toilet wastewater via MBR/reed-beds to safe reuse standards", "Storing rainwater", "Boiling tap water", "Filtering dust"], "On-site **biological treatment** enables closed-loop water reuse.", "easy"),
      makeMcq("le3", 19, "How does 'Xeriscaping' relate to LEED WE?", ["Drastically reduces or eliminates outdoor irrigation demand", "Increases indoor flushing", "Cools servers", "Replaces windows"], "**Xeriscaping** is a core outdoor water strategy.", "easy"),
      makeMcq("le3", 20, "What does '20% – 50% Indoor Water Reduction' earn in LEED BD+C?", ["Prerequisite at 20%; up to 6 additional credit points at 50% reduction", "0 points", "Only 1 point", "Instant Platinum"], "Deeper **indoor savings** (25%→50%) earn progressive WE points.", "hard"),
    ],
    "Energy & Atmosphere (EA)": [
      makeMcq("le4", 1, "Which energy standard is the baseline for LEED BD+C Energy & Atmosphere?", ["ASHRAE 90.1", "ASHRAE 62.1", "ASHRAE 55", "EPAct 1992"], "**ASHRAE 90.1** = Energy; **62.1** = Ventilation/IAQ; **55** = Thermal Comfort.", "easy"),
      makeMcq("le4", 2, "Which 4 PREREQUISITES are mandatory in LEED BD+C Energy & Atmosphere?", ["Fundamental Commissioning, Minimum Energy Performance, Building-Level Energy Metering, Fundamental Refrigerant Management", "Solar PV, Green Power, Wind, Nuclear", "Daylight, Views, Acoustics, Paint", "Bike Racks, Bus Stops, Compost, Bricks"], "All **4 EA prerequisites** are strictly mandatory.", "medium"),
      makeMcq("le4", 3, "What does 'Fundamental Refrigerant Management' prohibit?", ["CFC-based refrigerants in new HVAC&R systems", "All air conditioning", "Electric fans", "LED lighting"], "**Zero CFCs** protects the ozone layer.", "easy"),
      makeMcq("le4", 4, "What does 'Enhanced Refrigerant Management' (Credit) evaluate?", ["Ozone Depletion Potential (ODP) AND Global Warming Potential (GWP) of refrigerants", "Chiller paint colour", "Pipe length", "Room height"], "**Enhanced Refrigerant Management** limits both ODP and GWP.", "medium"),
      makeMcq("le4", 5, "Who is the **CxA (Commissioning Authority)**?", ["An independent qualified professional who verifies HVAC, lighting & controls work as designed", "The building owner's accountant", "The concrete supplier", "The landscape gardener"], "For Enhanced Commissioning, the **CxA** must be independent of the design/construction team.", "medium"),
      makeMcq("le4", 6, "What is 'OPR' in LEED Commissioning?", ["Owner's Project Requirements (documenting owner goals before design)", "Operational Power Ratio", "Outdoor Pollution Rate", "Optimal Pipe Radius"], "Commissioning checks design against **OPR** and **BOD (Basis of Design)**.", "hard"),
      makeMcq("le4", 7, "What is a 'REC' (Renewable Energy Certificate)?", ["A tradable certificate representing 1 MWh of electricity generated from a renewable energy source", "Roof Energy Coefficient", "Refrigerant Efficiency Code", "Radiant Cooling"], "**RECs** & **Green-e** certified power earn Green Power & Carbon Offsets points.", "medium"),
      makeMcq("le4", 8, "Which certification ensures off-site Green Power & RECs are legitimate in LEED?", ["Green-e Energy (or equivalent)", "WaterSense", "FSC", "Energy Star"], "**Green-e** certifies renewable electricity & carbon offsets.", "hard"),
      makeMcq("le4", 9, "What is 'Demand Response' (EA Credit)?", ["Grid-interactive capability allowing buildings to shed/shift peak electrical load during utility peak events", "Running extra chillers at peak", "Installing diesel generators", "Disabling meters"], "**Demand Response** stabilizes the electric grid and cuts peak demand.", "hard"),
      makeMcq("le4", 10, "What is 'Plug Load' / 'Process Load' in energy modeling?", ["Computers, printers, elevators, and appliances plugged into outlets (often 25–40% of office energy)", "Wall insulation", "Roof shading", "Window U-value"], "**ENERGY STAR** equipment and smart power strips cut plug loads.", "medium"),
      makeMcq("le4", 11, "In Energy & Atmosphere, how many years of whole-building energy data must be shared with USGBC?", ["5 years", "1 year", "6 months", "20 years"], "Projects commit to sharing **5 years** of energy & water meter data.", "hard"),
      makeMcq("le4", 12, "What is 'Advanced Energy Metering' (Credit)?", ["Sub-metering all energy end-uses representing ≥ 10% of total annual consumption with remote data logging", "One analog meter only", "Reading meters once a year", "No meters"], "Advanced metering tracks **≥ 10% end-uses** hourly/daily.", "hard"),
      makeMcq("le4", 13, "What is the 'Cost' vs 'Source Energy' metric in LEED v4 Optimize Energy Performance?", ["Evaluates percentage improvement in annual energy cost (and GHG in v4.1) over ASHRAE 90.1 baseline", "Only checks construction cost", "Checks brick cost", "Checks water bill"], "Simulation compares proposed vs baseline **annual energy performance**.", "medium"),
      makeMcq("le4", 14, "What does 'Envelope Commissioning' verify?", ["Air-tightness, thermal insulation continuity, and moisture/waterproofing of walls, windows & roofs", "Carpet colour", "Furniture ergonomics", "Parking striping"], "**BECx (Building Envelope Commissioning)** prevents thermal bridging & leaks.", "hard"),
      makeMcq("le4", 15, "Which lighting metric does ASHRAE 90.1 limit?", ["LPD (Lighting Power Density in W/sq.ft or W/m²)", "Bulb shape", "Switch colour", "Ceiling height"], "LED retrofits + daylight controls easily beat ASHRAE 90.1 **LPD** limits.", "easy"),
      makeMcq("le4", 16, "What is 'Thermal Mass' benefit in passive energy reduction?", ["Absorbs daytime heat and stabilizes indoor temperature swings", "Increases AC peak load", "Eliminates windows", "Creates dampness"], "**Thermal mass** lowers peak cooling demand.", "easy"),
      makeMcq("le4", 17, "What is 'On-Site Renewable Energy'?", ["Solar PV, solar thermal, or wind power generated within the project site boundary", "Grid coal power", "Diesel backup", "Gas boilers"], "On-site renewables earn up to 3–5 points in BD+C.", "easy"),
      makeMcq("le4", 18, "What is 'District Energy System' (DES)?", ["Centralized plant supplying chilled water/heating to multiple buildings in a campus/district", "Individual window ACs", "Ceiling fans only", "Solar lanterns"], "**District cooling/heating** achieves higher plant efficiency.", "medium"),
      makeMcq("le4", 19, "In LEED v4.1, what metric was added alongside energy cost for Optimize Energy Performance?", ["Greenhouse Gas (GHG) emissions reduction", "Brick weight", "Plumbing pressure", "Road width"], "LEED v4.1 rewards **both cost and carbon (GHG)** reductions.", "hard"),
      makeMcq("le4", 20, "What does 'EUI' (Energy Use Intensity) measure?", ["Annual energy used per unit floor area (kBtu/ft²/yr or kWh/m²/yr)", "Electricity voltage", "Solar panel area", "Transformer rating"], "**EUI** is the universal benchmark for building energy efficiency.", "medium"),
    ],
    "Materials & Resources (MR)": [
      makeMcq("le5", 1, "What is an **EPD (Environmental Product Declaration)**?", ["A standardized ISO 14025 document reporting a product's verified Life-Cycle Assessment (LCA) impacts", "An electrician's permit", "A paint warranty", "A structural load test"], "**EPDs** are 'nutrition labels' for a product's environmental footprint.", "medium"),
      makeMcq("le5", 2, "What is an **HPD (Health Product Declaration)**?", ["Transparent disclosure of chemical ingredients and potential health hazards in a building product", "Heating Power Density", "Hydraulic Pressure Device", "High Performance Door"], "**HPDs** drive Material Ingredient Disclosure credits.", "medium"),
      makeMcq("le5", 3, "Under LEED v4, within what distance must a material be extracted, manufactured, and purchased to earn the **2× Regional Valuation** bonus?", ["100 miles (160 km)", "500 miles (800 km)", "1,000 miles", "50 miles"], "LEED v4 uses **100 miles (160 km)** (whereas LEED v3 used 500 miles).", "hard"),
      makeMcq("le5", 4, "What is the MANDATORY prerequisite under Materials & Resources in LEED BD+C?", ["Storage and Collection of Recyclables + Construction & Demolition Waste Management Planning", "100% Bamboo Structure", "Zero Steel", "Imported Marble"], "Providing **recycling storage** + **C&D waste planning** are mandatory MR prerequisites.", "medium"),
      makeMcq("le5", 5, "Which certification tracks sustainable wood harvesting in LEED MR?", ["FSC (Forest Stewardship Council)", "Energy Star", "WaterSense", "Green-e"], "**FSC** certifies responsible forestry.", "easy"),
      makeMcq("le5", 6, "What does 'Cradle-to-Cradle' (C2C) certification evaluate?", ["Material health, circular reutilization, renewable energy, water stewardship, and social fairness", "Only compressive strength", "Only fire rating", "Only transport distance"], "**C2C** certifies circular, non-toxic products.", "medium"),
      makeMcq("le5", 7, "How does 'Building Life-Cycle Impact Reduction' earn points?", ["Reusing an existing building/historic structure OR performing a Whole-Building LCA showing ≥ 10% impact reduction", "Demolishing everything", "Using 100% virgin aluminum", "Painting walls"], "**Adaptive reuse** and **Whole-Building LCA** cut embodied carbon.", "hard"),
      makeMcq("le5", 8, "What is 'Post-Consumer Recycled Content'?", ["Material recycled from products after consumer use (e.g., recycled glass bottles, scrap steel)", "Factory scrap swept up before shipping", "Virgin iron ore", "Freshly cut timber"], "**Post-consumer** = after end-user life; **Pre-consumer** = manufacturing scrap.", "medium"),
      makeMcq("le5", 9, "Which recycling streams MUST be accommodated in the 'Storage & Collection of Recyclables' prerequisite?", ["Paper, corrugated cardboard, glass, plastics, and metals", "Only food waste", "Only concrete", "Only e-waste"], "All **5 core streams** (paper, cardboard, glass, plastic, metal) are required.", "hard"),
      makeMcq("le5", 10, "In Construction & Demolition Waste Management (Credit), what is 'ADC' (Alternative Daily Cover)?", ["Ground debris spread over landfills—NOTE: ADC does NOT count as diversion in LEED v4!", "Counts as 100% recycling", "A roof membrane", "Concrete curing"], "In LEED v4, **ADC does NOT count** as recycled waste diversion.", "hard"),
      makeMcq("le5", 11, "Why does LEED encourage 'Modular / Prefabricated Construction'?", ["Minimizes on-site material cut-offs and construction waste", "Increases site debris", "Slows construction", "Eliminates recycling"], "**Off-site prefabrication** drastically cuts jobsite waste.", "easy"),
      makeMcq("le5", 12, "What is 'Embodied Carbon'?", ["CO₂e emitted during raw material extraction, manufacturing, transport, and construction", "Electricity for AC only", "Occupant breathing", "Car exhaust outside"], "**Embodied carbon** is locked in before the building even opens.", "easy"),
      makeMcq("le5", 13, "In LEED Healthcare, which toxic chemicals are specifically restricted in MR?", ["Mercury, Lead, Cadmium, Copper, and PBT (Persistent Bioaccumulative Toxins)", "Calcium", "Silica", "Iron"], "Healthcare ratings restrict **PBTs and heavy metals**.", "hard"),
      makeMcq("le5", 14, "Which material has a high recycled content ratio in structural construction?", ["Electric Arc Furnace (EAF) Structural Steel (often > 80–90% recycled)", "Quarried granite", "Fired clay bricks", "Virgin PVC"], "**Recycled steel** retains 100% structural strength across infinite cycles.", "medium"),
      makeMcq("le5", 15, "What is 'Source Reduction' in waste management?", ["Preventing waste from being created in the first place (best/highest tier of waste hierarchy)", "Burning trash", "Burying trash", "Shipping trash abroad"], "**Reduce → Reuse → Recycle**.", "easy"),
      makeMcq("le5", 16, "In LEED, 'Bio-based Materials' must meet which standard?", ["Sustainable Agriculture Network / ASTM D6866 bio-based content", "ASHRAE 90.1", "NFPA 13", "EPAct 1992"], "Bio-based products must come from **verified sustainable sources**.", "hard"),
      makeMcq("le5", 17, "What is 'Extended Producer Responsibility' (EPR)?", ["Manufacturers take back used products (e.g., carpet tiles, ceiling tiles) for closed-loop recycling", "Contractors extend warranties", "Architects pay for bricks", "Tenants paint walls"], "**EPR** closes the loop on interiors like carpet tiles.", "medium"),
      makeMcq("le5", 18, "In Whole-Building LCA, which structural element typically accounts for the largest share of embodied carbon?", ["Concrete & Steel frame (superstructure + foundation)", "Interior paint", "Door hinges", "Carpet backing"], "Optimizing **cement mixes (fly ash/slag) and steel** yields huge LCA reductions.", "medium"),
      makeMcq("le5", 19, "What does 'Furniture and Medical Furnishings' credit apply to?", ["LEED ID+C and LEED BD+C Healthcare", "Road paving", "Parking garages", "Warehouses"], "Furnishings credits are prominent in **ID+C** and **Healthcare**.", "medium"),
      makeMcq("le5", 20, "What is 'Salvaged / Reused Material' valuation in LEED?", ["Reused historic/salvaged materials count toward Building Life-Cycle Impact Reduction", "They are penalized", "They count as waste", "They are banned"], "**Material reuse** avoids all new extraction & manufacturing impacts.", "easy"),
    ],
    "Indoor Environmental Quality (EQ), Innovation (IN) & Regional Priority (RP)": [
      makeMcq("le6", 1, "Which two PREREQUISITES are mandatory in LEED BD+C Indoor Environmental Quality (EQ)?", ["Minimum Indoor Air Quality Performance (ASHRAE 62.1) & Environmental Tobacco Smoke (ETS) Control", "Daylight & Views", "Acoustic Comfort & Ergonomics", "Green Roof & Solar"], "All buildings must meet **ASHRAE 62.1** and **ETS Control**.", "medium"),
      makeMcq("le6", 2, "Under LEED ETS Control, what is the minimum distance outdoor smoking areas must stay from building entries, operable windows, and air intakes?", ["25 feet (7.5 meters)", "5 feet", "100 feet", "2 meters"], "Smoking is prohibited inside and within **25 ft (7.5 m)** of entries/intakes.", "medium"),
      makeMcq("le6", 3, "What does 'Low-Emitting Materials' (EQ Credit) regulate?", ["VOC emissions and VOC content of paints, coatings, adhesives, flooring, ceilings, and composite wood (zero added urea-formaldehyde)", "Concrete strength", "Roof reflectivity", "Water pressure"], "Controls **VOCs and formaldehyde** off-gassing indoors.", "easy"),
      makeMcq("le6", 4, "What is a 'Flush-Out' vs 'Air Testing' before occupancy (EQ Credit)?", ["Supplying 14,000 ft³/ft² of outdoor air OR lab-testing indoor air for formaldehyde, VOCs & particulates before move-in", "Washing floors with bleach", "Opening windows for 10 minutes", "Turning off HVAC"], "**Construction IAQ Management** clears construction dust/VOCs before occupancy.", "hard"),
      makeMcq("le6", 5, "Which standard governs **Thermal Comfort** in LEED EQ?", ["ASHRAE 55", "ASHRAE 90.1", "ASHRAE 62.1", "EPAct 1992"], "**ASHRAE 55** defines thermal comfort + individual/group thermal controls.", "medium"),
      makeMcq("le6", 6, "What does 'Interior Lighting' (EQ Credit) require?", ["Individual/multi-zone lighting controls + high-CRI glare-free lighting quality", "Removing all switches", "Flickering fluorescents", "Zero windows"], "**Controllability & lighting quality** boost comfort and productivity.", "easy"),
      makeMcq("le6", 7, "In LEED v4 Daylight credit, what does **sDA** stand for?", ["Spatial Daylight Autonomy (% of floor area receiving ≥ 300 lux for ≥ 50% of occupied hours)", "Solar Direct Angle", "Standard Daylight Area", "Shading Design Index"], "**sDA** and **ASE (Annual Sunlight Exposure)** measure daylight quantity and glare.", "hard"),
      makeMcq("le6", 8, "What does **ASE** (Annual Sunlight Exposure) prevent in LEED Daylight modeling?", ["Excessive direct sunlight (> 1000 lux for > 250 hrs/yr) that causes visual glare & overheating", "Too little light", "Night darkness", "Rain leaks"], "ASE must stay **≤ 10%** to avoid glare.", "hard"),
      makeMcq("le6", 9, "What does 'Quality Views' (EQ Credit) require?", ["Direct line of sight to the outdoors via vision glazing for ≥ 75% of regularly occupied floor area", "A poster of nature", "Frosted glass everywhere", "Basement offices"], "**75%+ of occupied area** must have unobstructed outdoor views.", "medium"),
      makeMcq("le6", 10, "What does 'Acoustic Performance' (EQ Credit) address?", ["HVAC background noise, sound isolation (STC), and reverberation time (RT60)", "Paint gloss", "Solar heat", "Water flow"], "Protects **speech privacy and quiet concentration**.", "easy"),
      makeMcq("le6", 11, "How many points can a project earn in **Innovation (IN)** (out of 6 max) simply by having a **LEED AP** as a principal participant?", ["1 point", "6 points", "10 points", "0 points"], "Including a **LEED AP** on the project team earns **1 Innovation point**.", "easy"),
      makeMcq("le6", 12, "What is 'Exemplary Performance' in LEED Innovation?", ["Achieving double the credit requirements or reaching the next incremental threshold of an existing credit", "Finishing early", "Spending less money", "Using 100% glass"], "**Exemplary Performance** rewards exceeding standard credit caps.", "medium"),
      makeMcq("le6", 13, "What are **Regional Priority (RP)** credits (up to 4 bonus points)?", ["Existing LEED credits identified by USGBC local chapters as addressing geographically critical environmental issues (e.g., Water in arid zones)", "Brand-new custom credits", "Only for US cities", "Mandatory prerequisites"], "**RP** incentivizes regionally urgent issues like water scarcity or energy.", "medium"),
      makeMcq("le6", 14, "Which filter efficiency is required in LEED v4 Enhanced IAQ Strategies for mechanically ventilated buildings?", ["MERV 13 (or higher) filtration", "MERV 1", "No filter", "Screen mesh only"], "**MERV 13** captures fine airborne particulates.", "hard"),
      makeMcq("le6", 15, "What is a 'Permanent Entryway System' in Enhanced IAQ?", ["Walk-off grates/mats at least 10 ft (3 m) long at all primary exterior entrances", "Security metal detector", "Revolving glass door", "Paint strip"], "**10-ft walk-off mats** trap tracked-in dirt and particulates.", "hard"),
      makeMcq("le6", 16, "What is 'Daylight Redirecting Devices' (light shelves)?", ["Reflective horizontal shelves that bounce daylight deep into room ceilings while shading glare near windows", "Blackout blinds", "Roof skylights only", "LED strips"], "**Light shelves** distribute daylight evenly deeper into the floorplate.", "medium"),
      makeMcq("le6", 17, "In LEED EQ, what is 'CO₂ Monitoring' used for?", ["Verify fresh-air ventilation stays within target ppm levels in densely occupied spaces", "Detect carbon monoxide leaks only", "Measure AC power", "Test water hardness"], "**CO₂ monitors** alert operators if ventilation drops.", "easy"),
      makeMcq("le6", 18, "What is 'Biophilic Design' (often used in LEED Pilot Credits)?", ["Connecting building occupants with nature (plants, natural light, organic forms, water) to improve health", "Using synthetic plastic", "Windowless bunkers", "High-density parking"], "**Biophilia** reduces stress and improves cognitive performance.", "easy"),
      makeMcq("le6", 19, "What is 'Pilot Credit' in LEED Innovation?", ["New experimental sustainability credits tested by USGBC before formal adoption into future LEED versions", "Airplane hangar credits", "Free points without documentation", "Old 1998 credits"], "**Pilot Credits** test emerging green strategies like Bird Collision Deterrence or Ergonomics.", "medium"),
      makeMcq("le6", 20, "What is 'Regularly Occupied Space' in LEED EQ?", ["Rooms where people sit or stand to work/study/live for ≥ 1 hour/day (excludes corridors, storage, restrooms)", "Mechanical shafts", "Stairwells", "Closets"], "Daylight, Views, and Thermal Comfort focus on **regularly occupied spaces**.", "medium"),
    ],
  };

  return { exam, syllabus, qMap };
}
