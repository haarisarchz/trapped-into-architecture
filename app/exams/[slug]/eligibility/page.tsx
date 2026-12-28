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
    "Eligibility & Exam Rules",
    "Detailed eligibility criteria to appear, admission/credential requirements, and official exam guidelines."
  );
}

export default function ExamEligibilityPage() {
  return <ExamDetailWorkspace activeSection="eligibility" />;
}
