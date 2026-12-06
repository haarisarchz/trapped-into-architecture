/**
 * Adds:
 *  1. 12 Part A Drawing & 3D Practice Prompts (with SVG composition guides + rubrics)
 *  2. 20 Visual Photo-Identification Questions in Part B Topic 3 (using verified /quizzes/*.jpg)
 *  3. 8 Visual Diagram SVG Questions in Part B Topics 4 & 5
 *  4. Publishes NATA (`status = 'published'`) so /resources/nata is accessible online
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getClients, sha256 } from "./config.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");

function rotatedMcq(key, idx, stem, options, explanation, extra = {}) {
  const letters = ["A", "B", "C", "D"];
  const shift = (idx * 3 + key.charCodeAt(0)) % 4;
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
    marks: 2,
    negative_marks: 0,
    difficulty: extra.difficulty || "medium",
    access_tier: "free",
    verification_status: "verified",
    verification_notes: "Verified visual NATA question",
    content_hash: sha256(`nata-vis-${key}-${idx}-${stem}`),
  };
}

const PART_A_PROMPTS = [
  // A1: Composition & Colour
  {
    node: "Part A1: Composition & Colour (25 Marks)",
    stem: "A1 Prompt 1 — 'Rhythm of a Monsoon Market': Create a 2D composition using triangles, circles, and wavy lines to express movement and festive rain. Use a Complementary + Cool colour scheme.",
    svg_spec: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" width="260" height="150"><rect width="260" height="150" fill="#eff6ff" rx="8"/><circle cx="75" cy="55" r="28" fill="#0284c7" opacity="0.8"/><polygon points="120,130 165,30 210,130" fill="#ea580c" opacity="0.8"/><path d="M20 120 Q80 90 140 120 T240 115" fill="none" stroke="#1d4ed8" stroke-width="4"/></svg>`,
    rubric: `### Self-Check Rubric (25 Marks)
- **Theme Clarity (6m):** Does the geometry clearly evoke rain/movement without literal cartooning?
- **Colour Harmony (7m):** Cool blues/teals balanced with a focused warm orange accent?
- **Balance & Focal Point (7m):** Clear primary focal zone + intentional negative space?
- **Neatness & Edge Control (5m):** Clean colour fills, tonal gradation, zero muddy overlaps.`,
  },
  {
    node: "Part A1: Composition & Colour (25 Marks)",
    stem: "A1 Prompt 2 — 'Urban Sunrise': Design a dynamic geometric composition using 5 overlapping squares and 3 circles representing morning light breaking between city towers. Use a Warm Analogous palette.",
    svg_spec: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" width="260" height="150"><rect width="260" height="150" fill="#fffbeb" rx="8"/><circle cx="185" cy="45" r="26" fill="#f59e0b"/><rect x="40" y="50" width="45" height="85" fill="#b45309" opacity="0.85"/><rect x="95" y="35" width="40" height="100" fill="#d97706" opacity="0.8"/><rect x="145" y="65" width="55" height="70" fill="#78350f" opacity="0.75"/></svg>`,
    rubric: `### Self-Check Rubric (25 Marks)
- **Shape Count & Overlap (6m):** Used 5 squares + 3 circles with purposeful transparency/layering?
- **Warm Analogous Palette (7m):** Smooth transition across Yellow → Amber → Orange → Burnt Sienna?
- **Depth & Hierarchy (7m):** Foreground/midground/background established via scale & value?
- **Rendering Finish (5m):** Crisp boundaries and controlled pencil/colour strokes.`,
  },
  {
    node: "Part A1: Composition & Colour (25 Marks)",
    stem: "A1 Prompt 3 — 'Silence & Echo': Compose an abstract 2D artwork using concentric arcs and vertical bars to show sound fading into stillness. Use a Monochromatic Blue-Grey palette.",
    svg_spec: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" width="260" height="150"><rect width="260" height="150" fill="#f8fafc" rx="8"/><circle cx="80" cy="75" r="55" fill="none" stroke="#94a3b8" stroke-width="2"/><circle cx="80" cy="75" r="35" fill="none" stroke="#475569" stroke-width="3"/><circle cx="80" cy="75" r="16" fill="#0f172a"/><rect x="170" y="30" width="12" height="90" fill="#334155"/><rect x="195" y="45" width="10" height="60" fill="#64748b"/><rect x="218" y="60" width="8" height="30" fill="#cbd5e1"/></svg>`,
    rubric: `### Self-Check Rubric (25 Marks)
- **Visual Rhythm (8m):** Gradual decay in line weight, size, or spacing?
- **Monochromatic Control (7m):** Effective use of tints, tones, and shades of one hue?
- **Asymmetrical Balance (5m):** Strong focal origin balanced by quiet negative space?
- **Precision (5m):** Smooth arcs and clean tonal transitions.`,
  },
  {
    node: "Part A1: Composition & Colour (25 Marks)",
    stem: "A1 Prompt 4 — 'Energy of a Metro Station': Arrange diagonal polygons and bold directional arrows in a Triadic colour scheme (Red–Yellow–Blue) to express rush-hour motion.",
    svg_spec: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" width="260" height="150"><rect width="260" height="150" fill="#f1f5f9" rx="8"/><polygon points="20,130 110,20 140,40 50,130" fill="#dc2626" opacity="0.85"/><polygon points="90,130 180,25 220,25 130,130" fill="#2563eb" opacity="0.8"/><polygon points="155,115 240,55 240,115" fill="#eab308" opacity="0.9"/></svg>`,
    rubric: `### Self-Check Rubric (25 Marks)
- **Dynamic Diagonals (8m):** Strong directional thrust instead of static horizontal/vertical layout?
- **Triadic Balance (7m):** One dominant colour (60%), one secondary (30%), one accent (10%)?
- **Visual Flow (5m):** Eye moves smoothly across the frame?
- **Clean Execution (5m):** Sharp polygon edges and even shading.`,
  },

  // A2: Sketching & Composition B&W
  {
    node: "Part A2: Sketching & Composition B&W (25 Marks)",
    stem: "A2 Prompt 1 — 'A Street-Corner Tea Stall': Sketch a lively Indian street-corner tea stall in 2-point perspective with at least 3 human figures, a bicycle/scooter, and signage. Show morning sunlight & cast shadows.",
    svg_spec: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" width="260" height="150"><rect width="260" height="150" fill="#f8fafc" rx="8"/><line x1="10" y1="70" x2="250" y2="70" stroke="#94a3b8" stroke-dasharray="4 3"/><polygon points="80,45 140,30 140,115 80,100" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.5"/><polygon points="140,30 200,50 200,98 140,115" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.5"/><circle cx="55" cy="78" r="5" fill="#0f172a"/><line x1="55" y1="83" x2="55" y2="112" stroke="#0f172a" stroke-width="2"/></svg>`,
    rubric: `### Self-Check Rubric (25 Marks)
- **Perspective Accuracy (7m):** All receding roof/counter lines converge to VP1 & VP2 on the eye-level line?
- **Human Scale & Proportion (7m):** People's heads align near the Horizon Line (standing eye level)?
- **Light, Shade & Texture (6m):** Consistent shadow direction + distinct textures (wood, brick, metal)?
- **Storytelling Detail (5m):** Foreground/midground/background depth with realistic props.`,
  },
  {
    node: "Part A2: Sketching & Composition B&W (25 Marks)",
    stem: "A2 Prompt 2 — 'View from an Architect's Desk': Draw a close-up 1-point/2-point still life of a drafting board, scale ruler, coffee mug, lamp, and rolled drawings lit by a desk lamp.",
    svg_spec: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" width="260" height="150"><rect width="260" height="150" fill="#f8fafc" rx="8"/><polygon points="30,120 75,55 215,55 235,120" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.5"/><rect x="165" y="70" width="24" height="32" rx="4" fill="#94a3b8" stroke="#0f172a"/><circle cx="75" cy="40" r="10" fill="#fef08a" stroke="#0f172a"/></svg>`,
    rubric: `### Self-Check Rubric (25 Marks)
- **Object Proportions (7m):** Realistic relative sizes (mug vs ruler vs A2 sheet)?
- **Ellipses & Cylinders (6m):** Mug rim/base and rolled tubes drawn as smooth ellipses?
- **Dramatic Lamp Lighting (7m):** Strong highlight near lamp + soft graduating cast shadows?
- **Line Weight Hierarchy (5m):** Bold foreground outlines, lighter background/construction lines.`,
  },
  {
    node: "Part A2: Sketching & Composition B&W (25 Marks)",
    stem: "A2 Prompt 3 — 'Courtyard of a Heritage Haveli': Sketch an interior courtyard looking up toward carved balconies (jharokhas), arches, and a central tulsi/water feature.",
    svg_spec: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" width="260" height="150"><rect width="260" height="150" fill="#f8fafc" rx="8"/><rect x="40" y="25" width="180" height="105" fill="none" stroke="#0f172a" stroke-width="1.5"/><path d="M95 130 L95 75 Q130 45 165 75 L165 130" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.5"/></svg>`,
    rubric: `### Self-Check Rubric (25 Marks)
- **3-Point / Worm's-Eye Perspective (7m):** Verticals subtly converge or frame the sky opening cleanly?
- **Architectural Detail (7m):** Arches, brackets, and jaali textures rendered cleanly?
- **Tonal Contrast (6m):** Deep shaded colonnades contrasting with sunlit courtyard floor?
- **Composition Framing (5m):** Balanced foreground arch/pillar framing the view.`,
  },
  {
    node: "Part A2: Sketching & Composition B&W (25 Marks)",
    stem: "A2 Prompt 4 — 'A Public Library Reading Hall': Sketch an interior 1-point perspective of a double-height library with bookshelves, mezzanine railings, skylights, and seated readers.",
    svg_spec: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" width="260" height="150"><rect width="260" height="150" fill="#f8fafc" rx="8"/><rect x="85" y="45" width="90" height="60" fill="#e2e8f0" stroke="#0f172a"/><line x1="20" y1="20" x2="85" y2="45" stroke="#0f172a"/><line x1="240" y1="20" x2="175" y2="45" stroke="#0f172a"/><line x1="20" y1="135" x2="85" y2="105" stroke="#0f172a"/><line x1="240" y1="135" x2="175" y2="105" stroke="#0f172a"/></svg>`,
    rubric: `### Self-Check Rubric (25 Marks)
- **1-Point Convergence (7m):** All bookshelves, tables, and ceiling beams converge to 1 central VP?
- **Seated Human Scale (7m):** Seated readers' eye level sits lower (~1.1 m) than standing figures?
- **Daylight Beams (6m):** Soft tonal shafts from overhead skylights?
- **Clean Detailing (5m):** Books, chairs, and mezzanine railings drawn in rhythmic perspective.`,
  },

  // A3: 3D Composition
  {
    node: "Part A3: 3D Composition (30 Marks)",
    stem: "A3 Prompt 1 — 'Monumental Entrance Gateway': Using 6 cuboids, 2 cylinders, and 1 triangular prism, build a balanced 3D gateway with a cantilevered canopy and clear pedestrian threshold.",
    svg_spec: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" width="260" height="150"><rect width="260" height="150" fill="#f8fafc" rx="8"/><rect x="55" y="55" width="25" height="75" fill="#94a3b8" stroke="#0f172a"/><rect x="170" y="55" width="25" height="75" fill="#94a3b8" stroke="#0f172a"/><rect x="35" y="35" width="180" height="22" fill="#0284c7" opacity="0.85" stroke="#0f172a"/></svg>`,
    rubric: `### Self-Check Rubric (30 Marks)
- **Threshold & Portal (8m):** Clear framed entry space rather than a solid wall?
- **Cantilever & Hierarchy (8m):** Bold projecting canopy supported cleanly without tipping?
- **360° Appeal (7m):** Interesting from front, side, and top views?
- **Joinery & Neatness (7m):** Clean cuts/folds and firm glue/slot joints.`,
  },
  {
    node: "Part A3: 3D Composition (30 Marks)",
    stem: "A3 Prompt 2 — 'Stepped Open-Air Amphitheatre Pavilion': Arrange interlocking planes and stepped blocks to form a terraced gathering space with a shaded focal stage.",
    svg_spec: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" width="260" height="150"><rect width="260" height="150" fill="#f8fafc" rx="8"/><rect x="30" y="105" width="200" height="18" fill="#cbd5e1" stroke="#0f172a"/><rect x="50" y="85" width="160" height="20" fill="#94a3b8" stroke="#0f172a"/><rect x="75" y="65" width="110" height="20" fill="#64748b" stroke="#0f172a"/><polygon points="95,35 165,35 150,65 110,65" fill="#f59e0b" opacity="0.85" stroke="#0f172a"/></svg>`,
    rubric: `### Self-Check Rubric (30 Marks)
- **Terraced Progression (8m):** Clear stepped hierarchy leading toward the stage?
- **Shade & Void (8m):** Overhead baffle/canopy creates real cast shadow on the stage?
- **Structural Stability (7m):** Base supports upper tiers cleanly?
- **Craftsmanship (7m):** Crisp edges and aligned geometry.`,
  },
  {
    node: "Part A3: 3D Composition (30 Marks)",
    stem: "A3 Prompt 3 — 'Watchtower / Observation Deck': Compose a vertical 3D tower using interlocking vertical fins and 2 cantilevered viewing platforms at different heights.",
    svg_spec: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" width="260" height="150"><rect width="260" height="150" fill="#f8fafc" rx="8"/><rect x="115" y="20" width="30" height="115" fill="#475569" stroke="#0f172a"/><rect x="70" y="45" width="75" height="14" fill="#38bdf8" stroke="#0f172a"/><rect x="115" y="80" width="75" height="14" fill="#0284c7" stroke="#0f172a"/></svg>`,
    rubric: `### Self-Check Rubric (30 Marks)
- **Verticality & Counterbalance (9m):** Platforms project in opposing directions for visual & physical balance?
- **Interlocking Joints (7m):** Clean slot/interlock connections?
- **Proportion (7m):** Slim vertical core vs horizontal decks?
- **Finish (7m):** Stable standing base without leaning.`,
  },
  {
    node: "Part A3: 3D Composition (30 Marks)",
    stem: "A3 Prompt 4 — 'Sculptural Light Court': Build a 3D composition of 4 folded/angled planes enclosing a central courtyard designed to filter light from above.",
    svg_spec: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" width="260" height="150"><rect width="260" height="150" fill="#f8fafc" rx="8"/><polygon points="45,125 85,35 125,45 95,125" fill="#cbd5e1" stroke="#0f172a"/><polygon points="135,45 175,35 215,125 165,125" fill="#94a3b8" stroke="#0f172a"/></svg>`,
    rubric: `### Self-Check Rubric (30 Marks)
- **Enclosure vs Openness (8m):** Central court feels defined yet invites light and movement?
- **Dynamic Angles (8m):** Folded planes create varied shadow pockets?
- **360° Composition (7m):** Cohesive silhouette from every angle?
- **Neatness (7m):** Crisp scoring/folding without crushed corners.`,
  },
];

const PHOTO_QUESTIONS = [
  ["Identify the famous residence shown in the image, designed by Frank Lloyd Wright over a waterfall:", "/quizzes/fallingwater-kaufmann-residence.jpg", ["Fallingwater (Kaufmann Residence)", "Robie House", "Farnsworth House", "Villa Savoye"], "**Fallingwater** (1935) in Mill Run, Pennsylvania was designed by Frank Lloyd Wright."],
  ["Identify the modernist villa shown above, which demonstrates Le Corbusier's Five Points of Architecture:", "/quizzes/villa-savoye.jpg", ["Villa Savoye, Poissy", "Barcelona Pavilion", "Farnsworth House", "Glass House"], "**Villa Savoye** (1929) by Le Corbusier showcases pilotis, flat roof garden, free plan, ribbon windows, and free facade."],
  ["Identify this underground ferro-cement art gallery in Ahmedabad designed by B.V. Doshi & M.F. Husain:", "/quizzes/amdavad-ni-gufa.jpg", ["Amdavad ni Gufa", "Bharat Bhavan", "Jawahar Kala Kendra", "Gandhi Smarak Sangrahalaya"], "**Amdavad ni Gufa** is a subterranean ferro-cement gallery in Ahmedabad by B.V. Doshi."],
  ["Identify the iconic 1929 German Pavilion shown in the photograph, designed by Mies van der Rohe:", "/quizzes/barcelona-pavilion.jpg", ["Barcelona Pavilion", "Farnsworth House", "Villa Tugendhat", "Crown Hall"], "The **Barcelona Pavilion** (1929) by Ludwig Mies van der Rohe is famous for travertine, onyx, and steel columns."],
  ["Identify this cultural complex in Bhopal designed by Charles Correa:", "/quizzes/bharat-bhavan-correa.jpg", ["Bharat Bhavan, Bhopal", "Jawahar Kala Kendra", "IIM Bangalore", "India Habitat Centre"], "**Bharat Bhavan** in Bhopal was designed by Charles Correa as a terraced multi-arts complex."],
  ["Identify this undulating stone facade building in Barcelona designed by Antoni Gaudí:", "/quizzes/casa-mila-la-pedrera.jpg", ["Casa Milà (La Pedrera)", "Casa Batlló", "Park Güell", "Sagrada Família"], "**Casa Milà (La Pedrera)** in Barcelona was designed by Antoni Gaudí (1906–1912)."],
  ["Identify this colourful Barcelona building by Antoni Gaudí with bone-like balconies and dragon-scale roof:", "/quizzes/casa-batllo.jpg", ["Casa Batlló", "Casa Milà", "Palau Güell", "Casa Vicens"], "**Casa Batlló** (1904) is one of Antoni Gaudí's signature Catalan Modernisme works."],
  ["Identify this hyperbolic concrete cathedral designed by Oscar Niemeyer:", "/quizzes/cathedral-of-brasilia.jpg", ["Cathedral of Brasília", "Chapel of Ronchamp", "Lotus Temple", "Church of the Light"], "**Cathedral of Brasília** (1970) by Oscar Niemeyer uses 16 curved concrete columns."],
  ["Identify this cantilevered loop skyscraper in Beijing designed by OMA (Rem Koolhaas):", "/quizzes/cctv-headquarters.jpg", ["CCTV Headquarters, Beijing", "The Shard, London", "Hearst Tower, NYC", "30 St Mary Axe"], "**CCTV Headquarters** in Beijing was designed by Rem Koolhaas / OMA."],
  ["Identify this inside-out high-tech cultural center in Paris by Renzo Piano and Richard Rogers:", "/quizzes/centre-pompidou.jpg", ["Centre Pompidou, Paris", "Louvre Pyramid", "Lloyd's Building, London", "Guggenheim Bilbao"], "**Centre Pompidou** (1977) exposes colour-coded structural and mechanical systems on the exterior."],
  ["Identify this sculptural modernist chapel in France designed by Le Corbusier:", "/quizzes/chapelle-notre-dame-du-haut-ronchamp.jpg", ["Chapelle Notre-Dame-du-Haut (Ronchamp)", "Church of the Light", "La Tourette", "Cathedral of Brasília"], "**Ronchamp Chapel** (1955) by Le Corbusier is famed for its thick curved walls and deep light-filled apertures."],
  ["Identify this minimalist concrete church in Japan where daylight forms a cross on the altar wall:", "/quizzes/church-of-the-light.jpg", ["Church of the Light (Tadao Ando)", "Water Temple", "Ronchamp Chapel", "Jubilee Church"], "**Church of the Light** in Ibaraki, Japan was designed by Tadao Ando."],
  ["Identify the futuristic cultural complex in Valencia, Spain designed by Santiago Calatrava:", "/quizzes/city-of-arts-and-sciences.jpg", ["City of Arts and Sciences, Valencia", "Heydar Aliyev Center", "Oculus NYC", "Turning Torso"], "**City of Arts and Sciences** in Valencia was designed by Santiago Calatrava."],
  ["Identify this deconstructivist building in Prague designed by Vlado Milunić and Frank Gehry:", "/quizzes/dancing-house-prague.jpg", ["Dancing House, Prague", "Guggenheim Bilbao", "Walt Disney Concert Hall", "Vitra Design Museum"], "**Dancing House** (Fred and Ginger) in Prague was co-designed by Frank Gehry."],
  ["Identify this minimalist steel-and-glass house raised on stilts in Illinois by Mies van der Rohe:", "/quizzes/farnsworth-house.jpg", ["Farnsworth House", "Glass House", "Barcelona Pavilion", "Villa Savoye"], "**Farnsworth House** (1951) in Plano, Illinois is a masterpiece of Miesian minimalism."],
  ["Identify this Sabarmati Ashram museum in Ahmedabad designed by Charles Correa:", "/quizzes/gandhi-smarak-sangrahalaya.jpg", ["Gandhi Smarak Sangrahalaya", "IIM Ahmedabad", "Amdavad ni Gufa", "CEPT University"], "**Gandhi Smarak Sangrahalaya** (1963) by Charles Correa uses modular 6m × 6m brick-and-wood pavilions."],
  ["Identify this 192-meter stainless steel catenary arch in St. Louis designed by Eero Saarinen:", "/quizzes/gateway-arch.jpg", ["Gateway Arch, St. Louis", "TWA Flight Center", "Sydney Opera House", "Millennium Dome"], "**Gateway Arch** (1965) in St. Louis was designed by Eero Saarinen."],
  ["Identify this glass-and-steel pyramid in Paris designed by I.M. Pei:", "/quizzes/grand-louvre-pyramid.jpg", ["Grand Louvre Pyramid", "Centre Pompidou", "Apple Fifth Avenue", "Eden Project"], "**Grand Louvre Pyramid** (1989) was designed by I.M. Pei."],
  ["Identify this titanium-clad museum in Spain designed by Frank Gehry:", "/quizzes/guggenheim-museum-bilbao.jpg", ["Guggenheim Museum, Bilbao", "Heydar Aliyev Center", "Elbphilharmonie Hamburg", "Disney Concert Hall"], "**Guggenheim Museum Bilbao** (1997) by Frank Gehry sparked the 'Bilbao Effect'."],
  ["Identify this flowing white-clad cultural center in Baku, Azerbaijan designed by Zaha Hadid:", "/quizzes/heydar-aliyev-center.jpg", ["Heydar Aliyev Center, Baku", "City of Arts and Sciences", "Sydney Opera House", "Guangzhou Opera House"], "**Heydar Aliyev Center** (2012) in Baku was designed by Zaha Hadid Architects."],
];

const VISUAL_SVG_QUESTIONS = [
  // Topic 4: Materials & Construction SVGs
  {
    node: "Building Materials, Construction & Climatology",
    stem: "Identify the brick masonry bond shown in the elevation diagram above (alternating courses of headers and stretchers):",
    svg_spec: `<svg viewBox="0 0 240 120" xmlns="http://www.w3.org/2000/svg" width="240" height="120"><rect width="240" height="120" fill="#fff7ed" rx="8"/><g stroke="#7c2d12" stroke-width="1.5" fill="#c2410c"><rect x="20" y="20" width="50" height="22"/><rect x="70" y="20" width="50" height="22"/><rect x="120" y="20" width="50" height="22"/><rect x="170" y="20" width="50" height="22"/><rect x="20" y="42" width="25" height="22"/><rect x="45" y="42" width="25" height="22"/><rect x="70" y="42" width="25" height="22"/><rect x="95" y="42" width="25" height="22"/><rect x="120" y="42" width="25" height="22"/><rect x="145" y="42" width="25" height="22"/><rect x="170" y="42" width="25" height="22"/><rect x="195" y="42" width="25" height="22"/><rect x="20" y="64" width="50" height="22"/><rect x="70" y="64" width="50" height="22"/><rect x="120" y="64" width="50" height="22"/><rect x="170" y="64" width="50" height="22"/></g></svg>`,
    options: ["English Bond", "Flemish Bond", "Stretcher Bond", "Rat-Trap Bond"],
    explanation: "**English Bond** alternates full courses of stretchers and headers.",
  },
  {
    node: "Building Materials, Construction & Climatology",
    stem: "Identify the brick masonry bond shown above where headers and stretchers alternate within EVERY course:",
    svg_spec: `<svg viewBox="0 0 240 120" xmlns="http://www.w3.org/2000/svg" width="240" height="120"><rect width="240" height="120" fill="#fff7ed" rx="8"/><g stroke="#7c2d12" stroke-width="1.5" fill="#ea580c"><rect x="20" y="25" width="50" height="22"/><rect x="70" y="25" width="25" height="22"/><rect x="95" y="25" width="50" height="22"/><rect x="145" y="25" width="25" height="22"/><rect x="170" y="25" width="50" height="22"/><rect x="20" y="47" width="25" height="22"/><rect x="45" y="47" width="50" height="22"/><rect x="95" y="47" width="25" height="22"/><rect x="120" y="47" width="50" height="22"/><rect x="170" y="47" width="25" height="22"/><rect x="195" y="47" width="25" height="22"/></g></svg>`,
    options: ["Flemish Bond", "English Bond", "Header Bond", "Stack Bond"],
    explanation: "**Flemish Bond** alternates a stretcher and a header in every horizontal course.",
  },
  {
    node: "Building Materials, Construction & Climatology",
    stem: "In the structural arch diagram above, what is the highlighted top-center wedge stone (in orange) called?",
    svg_spec: `<svg viewBox="0 0 220 130" xmlns="http://www.w3.org/2000/svg" width="220" height="130"><rect width="220" height="130" fill="#f8fafc" rx="8"/><path d="M40 110 A70 70 0 0 1 180 110" fill="none" stroke="#64748b" stroke-width="22"/><polygon points="98,25 122,25 117,52 103,52" fill="#f97316" stroke="#7c2d12" stroke-width="2"/></svg>`,
    options: ["Keystone", "Impost", "Springing Stone", "Lintel"],
    explanation: "The central wedge at the crown of an arch is the **Keystone**.",
  },
  {
    node: "Building Materials, Construction & Climatology",
    stem: "Which type of structural beam support condition is illustrated in the diagram above?",
    svg_spec: `<svg viewBox="0 0 240 110" xmlns="http://www.w3.org/2000/svg" width="240" height="110"><rect width="240" height="110" fill="#f8fafc" rx="8"/><rect x="30" y="20" width="20" height="70" fill="#334155"/><rect x="50" y="42" width="150" height="14" fill="#0284c7"/><line x1="185" y1="22" x2="185" y2="40" stroke="#dc2626" stroke-width="3"/><polygon points="180,36 190,36 185,42" fill="#dc2626"/></svg>`,
    options: ["Cantilever Beam", "Simply Supported Beam", "Continuous Beam", "Fixed-Fixed Beam"],
    explanation: "Fixed at one end and free at the other end is a **Cantilever Beam**.",
  },
  // Topic 5: Design Sensitivity & Colour SVGs
  {
    node: "Design Sensitivity & Colour Theory",
    stem: "In the colour wheel diagram above, the two highlighted hues sit directly opposite each other (180° apart). What colour harmony is this?",
    svg_spec: `<svg viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg" width="200" height="160"><rect width="200" height="160" fill="#f8fafc" rx="8"/><circle cx="100" cy="80" r="52" fill="none" stroke="#cbd5e1" stroke-width="14"/><circle cx="100" cy="28" r="10" fill="#2563eb"/><circle cx="100" cy="132" r="10" fill="#ea580c"/><line x1="100" y1="38" x2="100" y2="122" stroke="#0f172a" stroke-dasharray="3 3"/></svg>`,
    options: ["Complementary", "Analogous", "Monochromatic", "Triadic"],
    explanation: "Hues directly opposite (180° apart, e.g., Blue & Orange) form a **Complementary** scheme.",
  },
  {
    node: "Design Sensitivity & Colour Theory",
    stem: "The diagram above highlights three hues spaced evenly at 120° around the colour wheel. What scheme is this?",
    svg_spec: `<svg viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg" width="200" height="160"><rect width="200" height="160" fill="#f8fafc" rx="8"/><circle cx="100" cy="80" r="52" fill="none" stroke="#cbd5e1" stroke-width="14"/><polygon points="100,28 145,106 55,106" fill="none" stroke="#0f172a" stroke-dasharray="3 3"/><circle cx="100" cy="28" r="9" fill="#dc2626"/><circle cx="145" cy="106" r="9" fill="#eab308"/><circle cx="55" cy="106" r="9" fill="#2563eb"/></svg>`,
    options: ["Triadic", "Analogous", "Split-Complementary", "Achromatic"],
    explanation: "Three hues 120° apart forming an equilateral triangle is a **Triadic** colour scheme.",
  },
  {
    node: "Design Sensitivity & Colour Theory",
    stem: "The 3×3 grid overlay shown above places the focal circle on an intersection point. Which compositional rule is illustrated?",
    svg_spec: `<svg viewBox="0 0 220 130" xmlns="http://www.w3.org/2000/svg" width="220" height="130"><rect width="220" height="130" fill="#f8fafc" stroke="#94a3b8" rx="8"/><line x1="73" y1="0" x2="73" y2="130" stroke="#94a3b8" stroke-dasharray="4 3"/><line x1="146" y1="0" x2="146" y2="130" stroke="#94a3b8" stroke-dasharray="4 3"/><line x1="0" y1="43" x2="220" y2="43" stroke="#94a3b8" stroke-dasharray="4 3"/><line x1="0" y1="86" x2="220" y2="86" stroke="#94a3b8" stroke-dasharray="4 3"/><circle cx="73" cy="43" r="14" fill="#ea580c"/></svg>`,
    options: ["Rule of Thirds", "Radial Symmetry", "Bilateral Symmetry", "Isometric Projection"],
    explanation: "Dividing the frame into thirds and placing focal elements on intersections is the **Rule of Thirds**.",
  },
  {
    node: "Design Sensitivity & Colour Theory",
    stem: "Which perspective projection system is illustrated in the drawing setup above (2 vanishing points on the Horizon Line)?",
    svg_spec: `<svg viewBox="0 0 240 120" xmlns="http://www.w3.org/2000/svg" width="240" height="120"><rect width="240" height="120" fill="#f8fafc" rx="8"/><line x1="10" y1="55" x2="230" y2="55" stroke="#64748b" stroke-dasharray="4 3"/><circle cx="25" cy="55" r="4" fill="#dc2626"/><circle cx="215" cy="55" r="4" fill="#dc2626"/><line x1="120" y1="25" x2="120" y2="95" stroke="#0f172a" stroke-width="2"/><line x1="120" y1="25" x2="25" y2="55" stroke="#94a3b8"/><line x1="120" y1="95" x2="25" y2="55" stroke="#94a3b8"/><line x1="120" y1="25" x2="215" y2="55" stroke="#94a3b8"/><line x1="120" y1="95" x2="215" y2="55" stroke="#94a3b8"/></svg>`,
    options: ["Two-Point Perspective", "One-Point Perspective", "Isometric View", "Orthographic Elevation"],
    explanation: "Two vanishing points on the Horizon Line with vertical edges remaining vertical is **Two-Point Perspective**.",
  },
];

async function main() {
  const { supabase } = getClients(PROJECT_ROOT, { requireGemini: false });

  const { data: examRow, error: examErr } = await supabase
    .from("exam_resources")
    .update({ status: "published", updated_at: new Date().toISOString() })
    .eq("slug", "nata")
    .select("id")
    .single();
  if (examErr || !examRow) throw new Error("NATA exam row not found");
  const examId = examRow.id;
  console.log("Published NATA (status = 'published').");

  const { data: nodes } = await supabase
    .from("exam_syllabus_nodes")
    .select("id, title")
    .eq("exam_id", examId);
  const nodeByTitle = Object.fromEntries((nodes || []).map((n) => [n.title, n.id]));

  // 1. Insert 12 Part A Drawing Prompts
  const partARows = PART_A_PROMPTS.map((p, i) => ({
    exam_id: examId,
    syllabus_node_id: nodeByTitle[p.node] || null,
    source_type: "manual",
    question_type: "drawing_prompt",
    stem: p.stem,
    svg_spec: p.svg_spec,
    options_json: [],
    answer_json: { type: "self_rubric" },
    explanation_md: p.rubric,
    marks: p.node.includes("30 Marks") ? 30 : 25,
    negative_marks: 0,
    difficulty: "medium",
    access_tier: "free",
    verification_status: "verified",
    verification_notes: "Part A official-style drawing prompt & rubric",
    content_hash: sha256(`nata-part-a-prompt-${i}-${p.stem}`),
  }));

  const { error: partAErr } = await supabase
    .from("exam_questions")
    .upsert(partARows, { onConflict: "exam_id,content_hash" });
  if (partAErr) throw partAErr;
  console.log(`Loaded ${partARows.length} Part A Drawing & 3D Prompts.`);

  // 2. Insert 20 Visual Photo-ID Questions into Topic 3
  const t3NodeId = nodeByTitle["Architectural Awareness & History"];
  const photoRows = PHOTO_QUESTIONS.map((pq, i) => ({
    exam_id: examId,
    syllabus_node_id: t3NodeId,
    source_type: "ai_grounded",
    ...rotatedMcq("photo", i + 1, pq[0], pq[2], pq[3], { media_url: pq[1], difficulty: "easy" }),
  }));

  const { error: photoErr } = await supabase
    .from("exam_questions")
    .upsert(photoRows, { onConflict: "exam_id,content_hash" });
  if (photoErr) throw photoErr;
  console.log(`Loaded ${photoRows.length} Visual Photo-ID Questions into Topic 3.`);

  // 3. Insert 8 Visual SVG Diagram Questions into Topics 4 & 5
  const svgRows = VISUAL_SVG_QUESTIONS.map((vq, i) => ({
    exam_id: examId,
    syllabus_node_id: nodeByTitle[vq.node],
    source_type: "spatial_svg",
    ...rotatedMcq("vsvg", i + 1, vq.stem, vq.options, vq.explanation, { svg_spec: vq.svg_spec }),
  }));

  const { error: svgErr } = await supabase
    .from("exam_questions")
    .upsert(svgRows, { onConflict: "exam_id,content_hash" });
  if (svgErr) throw svgErr;
  console.log(`Loaded ${svgRows.length} Visual SVG Questions into Topics 4 & 5.`);
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
