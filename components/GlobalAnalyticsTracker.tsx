"use client";

import { useEffect, Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { trackPageVisit } from "@/utils/analytics";

function PageTrackerInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!pathname) return;
    const qs = searchParams ? searchParams.toString() : "";
    trackPageVisit(pathname, qs);
  }, [pathname, searchParams]);

  return null;
}

export default function GlobalAnalyticsTracker() {
  return (
    <Suspense fallback={null}>
      <PageTrackerInner />
    </Suspense>
  );
}
