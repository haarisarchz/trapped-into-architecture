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
    "Overview, Exam Pattern & Scope",
    "Complete overview, exam pattern at a glance, benefits, evolution, and preparation roadmap."
  );
}

export default function ExamOverviewPage() {
  return <ExamDetailWorkspace activeSection="overview" />;
}
