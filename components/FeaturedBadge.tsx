import React from "react";
import { Star } from "lucide-react";

interface FeaturedBadgeProps {
  compact?: boolean;
  className?: string;
}

export default function FeaturedBadge({ compact = false, className = "" }: FeaturedBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-extrabold uppercase tracking-wider shadow-2xs ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
      } ${className}`}
    >
      <Star size={compact ? 10 : 12} className="fill-amber-500 text-amber-600 shrink-0" />
      <span>Featured</span>
    </span>
  );
}
