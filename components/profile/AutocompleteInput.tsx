"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

interface AutocompleteInputProps {
  value: string;
  onChange: (val: string) => void;
  suggestions: string[];
  placeholder?: string;
  required?: boolean;
  className?: string;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

export default function AutocompleteInput({
  value,
  onChange,
  suggestions,
  placeholder,
  required,
  className = "w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm bg-white",
}: AutocompleteInputProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const { matches, fuzzyMatch } = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) {
      return { matches: suggestions.slice(0, 8), fuzzyMatch: null as string | null };
    }

    const prefix: string[] = [];
    const contains: string[] = [];
    let exactCI: string | null = null;

    for (const item of suggestions) {
      const low = item.toLowerCase();
      if (low === q) exactCI = item;
      if (low.startsWith(q)) prefix.push(item);
      else if (low.includes(q)) contains.push(item);
    }

    const combined = [...prefix, ...contains].slice(0, 8);

    // If no direct substring match and query >= 4 chars, check for close typo (e.g. "Chennaj" -> "Chennai")
    let fuzzy: string | null = null;
    if (!exactCI && combined.length === 0 && q.length >= 4) {
      let bestDist = 3;
      for (const item of suggestions) {
        const d = levenshtein(q, item.toLowerCase());
        if (d > 0 && d <= 2 && d < bestDist) {
          bestDist = d;
          fuzzy = item;
        }
      }
    }

    return { matches: combined, fuzzyMatch: fuzzy };
  }, [value, suggestions]);

  const handleBlur = () => {
    // Auto-normalize exact case-insensitive match (e.g. "chennai" / "CHENNAI" -> "Chennai")
    const cleaned = value.trim().replace(/\s+/g, " ");
    if (!cleaned) return;
    const match = suggestions.find((s) => s.toLowerCase() === cleaned.toLowerCase());
    if (match && match !== value) {
      onChange(match);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        required={required}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={handleBlur}
        placeholder={placeholder}
        autoComplete="off"
        className={className}
      />

      {open && (matches.length > 0 || fuzzyMatch) && (
        <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-50 max-h-48 overflow-y-auto divide-y divide-gray-100">
          {fuzzyMatch && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(fuzzyMatch);
                setOpen(false);
              }}
              className="w-full text-left px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-xs text-amber-900 font-semibold cursor-pointer flex items-center justify-between"
            >
              <span>Did you mean <strong>{fuzzyMatch}</strong>?</span>
              <span className="text-[10px] uppercase tracking-wide text-amber-700">Use</span>
            </button>
          )}
          {matches.map((item) => (
            <button
              key={item}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(item);
                setOpen(false);
              }}
              className="w-full text-left px-3.5 py-2 hover:bg-gray-50 text-xs font-medium text-gray-800 cursor-pointer transition"
            >
              {item}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
