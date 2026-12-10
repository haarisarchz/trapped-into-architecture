/**
 * Deterministic SVG Spatial & Geometry Question Generator (100% mathematically verified).
 * Used for NATA & GATE AR visual/spatial reasoning without LLM spatial hallucination.
 */
import { sha256 } from "./config.mjs";

export function generatePolygonSymmetryQuestions() {
  const shapes = [
    { name: "Equilateral Triangle", sides: 3, linesOfSymmetry: 3, orderRotational: 3 },
    { name: "Square", sides: 4, linesOfSymmetry: 4, orderRotational: 4 },
    { name: "Regular Pentagon", sides: 5, linesOfSymmetry: 5, orderRotational: 5 },
    { name: "Regular Hexagon", sides: 6, linesOfSymmetry: 6, orderRotational: 6 },
    { name: "Regular Octagon", sides: 8, linesOfSymmetry: 8, orderRotational: 8 },
  ];

  return shapes.map((shape) => {
    const cx = 100;
    const cy = 100;
    const r = 65;
    const points = Array.from({ length: shape.sides }, (_, i) => {
      const angle = (2 * Math.PI * i) / shape.sides - Math.PI / 2;
      return `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`;
    }).join(" ");

    const svg = `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" width="200" height="200">
  <rect width="200" height="200" fill="#fafafa" rx="12"/>
  <polygon points="${points}" fill="#e0f2fe" stroke="#0369a1" stroke-width="3"/>
  <circle cx="100" cy="100" r="3" fill="#0369a1"/>
</svg>`;

    const stem = `How many lines of reflection symmetry does the regular ${shape.sides}-sided polygon (${shape.name}) shown above possess?`;
    const distractors = [shape.sides - 1, shape.sides + 2, shape.sides * 2].map(String);
    const options = [
      { id: "A", text: String(shape.linesOfSymmetry) },
      { id: "B", text: distractors[0] },
      { id: "C", text: distractors[1] },
      { id: "D", text: distractors[2] },
    ];

    return {
      source_type: "spatial_svg",
      question_type: "spatial_svg",
      stem,
      svg_spec: svg,
      options_json: options,
      answer_json: { correct: "A" },
      explanation_md: `A regular ${shape.sides}-sided polygon (${shape.name}) has **${shape.linesOfSymmetry} lines of reflection symmetry** and rotational symmetry of order ${shape.orderRotational}.`,
      marks: 1,
      negative_marks: 0,
      difficulty: "easy",
      access_tier: "free",
      verification_status: "verified",
      verification_notes: "Deterministic geometry computation",
      content_hash: sha256(`spatial-symmetry-${shape.sides}`),
    };
  });
}

export function generateGridAreaRatioQuestions() {
  const cases = [
    { cols: 6, rows: 4, shadedCols: 3, shadedRows: 2, difficulty: "easy" },
    { cols: 8, rows: 5, shadedCols: 4, shadedRows: 3, difficulty: "medium" },
    { cols: 10, rows: 6, shadedCols: 3, shadedRows: 4, difficulty: "medium" },
  ];

  return cases.map((c) => {
    const cell = 20;
    const pad = 20;
    const w = c.cols * cell + pad * 2;
    const h = c.rows * cell + pad * 2;
    const total = c.cols * c.rows;
    const shaded = c.shadedCols * c.shadedRows;
    const pct = Number(((shaded / total) * 100).toFixed(2));

    let rects = "";
    for (let r = 0; r < c.rows; r++) {
      for (let col = 0; col < c.cols; col++) {
        const isShaded = col < c.shadedCols && r < c.shadedRows;
        rects += `<rect x="${pad + col * cell}" y="${pad + r * cell}" width="${cell}" height="${cell}" fill="${
          isShaded ? "#0f172a" : "#ffffff"
        }" stroke="#94a3b8" stroke-width="1"/>`;
      }
    }

    const svg = `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <rect width="${w}" height="${h}" fill="#f8fafc" rx="10"/>
  ${rects}
</svg>`;

    const stem = `In the ${c.cols} × ${c.rows} modular architectural floor grid shown above, what percentage of the total grid area is shaded? (Numerical Answer)`;
    return {
      source_type: "spatial_svg",
      question_type: "nat",
      stem,
      svg_spec: svg,
      options_json: [],
      answer_json: { exact: pct, min: Number((pct - 0.5).toFixed(2)), max: Number((pct + 0.5).toFixed(2)), unit: "%" },
      explanation_md: `Total cells = ${c.cols} × ${c.rows} = ${total}. Shaded cells = ${c.shadedCols} × ${c.shadedRows} = ${shaded}. Percentage = (${shaded} / ${total}) × 100 = **${pct}%**.`,
      marks: 2,
      negative_marks: 0,
      difficulty: c.difficulty,
      access_tier: "free",
      verification_status: "verified",
      verification_notes: "Deterministic grid area computation",
      content_hash: sha256(`spatial-grid-${c.cols}x${c.rows}-${c.shadedCols}x${c.shadedRows}`),
    };
  });
}
