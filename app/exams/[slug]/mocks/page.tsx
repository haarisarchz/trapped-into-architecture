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
    "Timed Mock Tests & Section Papers",
    "Full-length timed mock tests and section-wise practice papers with instant scorecards."
  );
}

export default function ExamMocksPage() {
  return <ExamDetailWorkspace activeSection="mocks" />;
}
