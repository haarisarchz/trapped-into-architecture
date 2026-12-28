"use client";

import { useEffect } from "react";
import { trackEntityView } from "@/components/ViewCountBadge";

export default function EntityViewTracker({
  type,
  target,
}: {
  type: "job" | "company";
  target: string | null | undefined;
}) {
  useEffect(() => {
    trackEntityView(type, target);
  }, [type, target]);

  return null;
}
