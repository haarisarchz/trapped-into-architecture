import type { Metadata } from "next";
import ExamDetailWorkspace from "@/components/exams/ExamDetailWorkspace";
import { buildExamPageMetadata } from "@/lib/examMetadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return buildExamPageMetadata(
    slug,
    "Sample Papers & Solved Examples",
    "Official past paper structure, solved question formats, and step-by-step explanations."
  );
}

export default function ExamSamplesPage() {
  return <ExamDetailWorkspace activeSection="samples" />;
}
