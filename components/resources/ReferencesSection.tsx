import { ExternalLink, ShieldCheck } from "lucide-react";
import type { ArchitectReference } from "@/lib/architectBioData";

export default function ReferencesSection({
  references,
  note = "Compiled and cross-checked against trusted public architectural archives and encyclopedias.",
}: {
  references: ArchitectReference[];
  note?: string;
}) {
  if (!references || references.length === 0) return null;

  return (
    <section className="pt-4 border-t border-slate-200">
      <h2 className="text-sm sm:text-base font-black text-slate-950 mb-2 flex items-center gap-2">
        <ShieldCheck size={16} className="text-emerald-700 shrink-0" />
        Verified References &amp; Sources
      </h2>
      <p className="text-xs text-slate-600 mb-3">{note}</p>
      <ol className="space-y-1.5 list-decimal pl-5 text-xs text-slate-800">
        {references.map((ref, idx) => (
          <li key={idx}>
            <a
              href={ref.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-900 hover:underline"
            >
              <span>{ref.label}</span>
              <ExternalLink size={11} className="shrink-0" />
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
