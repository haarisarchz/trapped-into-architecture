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
    "Syllabus & Study Guide",
    "Section split-up, weightage, visual reference sketches, and topic-wise study notes."
  );
}

export default function ExamSyllabusPage() {
  return <ExamDetailWorkspace activeSection="syllabus" />;
}
