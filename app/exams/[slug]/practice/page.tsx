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
    "Practice & Timed Mock Tests",
    "10-question section drills, section-wise practice papers, and full-length timed mock tests."
  );
}

export default function ExamPracticePage() {
  return <ExamDetailWorkspace activeSection="practice" />;
}
