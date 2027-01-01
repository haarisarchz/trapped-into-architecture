export interface SoftwareItem {
  name: string;
  short: string;
  iconSlug?: string;
  color: string;
}

export interface SoftwareCategory {
  title: string;
  items: SoftwareItem[];
}

export const SOFTWARE_CATEGORIES: SoftwareCategory[] = [
  {
    title: "2D Drafting & CAD",
    items: [
      { name: "AutoCAD 2D", short: "AC", iconSlug: "autocad", color: "#E51050" },
      { name: "AutoCAD 3D", short: "3D", iconSlug: "autodesk", color: "#0696D7" },
    ],
  },
  {
    title: "BIM & Documentation",
    items: [
      { name: "Autodesk Revit", short: "Rv", iconSlug: "autodeskrevit", color: "#1976D2" },
      { name: "ArchiCAD", short: "Ac", color: "#005CA9" },
      { name: "Navisworks", short: "Nw", iconSlug: "autodesk", color: "#00897B" },
    ],
  },
  {
    title: "3D Modeling & Parametric Design",
    items: [
      { name: "SketchUp", short: "Su", iconSlug: "sketchup", color: "#005F9E" },
      { name: "Rhino 3D", short: "Rh", iconSlug: "rhinoceros", color: "#111827" },
      { name: "Grasshopper", short: "Gh", color: "#3F6212" },
      { name: "3ds Max", short: "3M", iconSlug: "3dsmax", color: "#00897B" },
      { name: "Blender", short: "Bl", iconSlug: "blender", color: "#EA7600" },
    ],
  },
  {
    title: "Rendering & Visualization",
    items: [
      { name: "V-Ray", short: "Vr", color: "#0F172A" },
      { name: "Enscape", short: "En", color: "#EA580C" },
      { name: "Lumion", short: "Lu", color: "#0284C7" },
      { name: "Twinmotion", short: "Tm", iconSlug: "unrealengine", color: "#1E293B" },
      { name: "D5 Render", short: "D5", color: "#334155" },
    ],
  },
  {
    title: "Presentation, Graphics & Office",
    items: [
      { name: "Adobe Photoshop", short: "Ps", iconSlug: "adobephotoshop", color: "#31A8FF" },
      { name: "Adobe InDesign", short: "Id", iconSlug: "adobeindesign", color: "#FF3366" },
      { name: "Adobe Illustrator", short: "Ai", iconSlug: "adobeillustrator", color: "#FF9A00" },
      { name: "Canva", short: "Cv", iconSlug: "canva", color: "#00C4CC" },
      { name: "MS Word", short: "W", iconSlug: "microsoftword", color: "#2B579A" },
      { name: "MS Excel", short: "X", iconSlug: "microsoftexcel", color: "#217346" },
      { name: "PowerPoint", short: "P", iconSlug: "microsoftpowerpoint", color: "#D24726" },
    ],
  },
];
