"use client";

import React, { useState } from "react";
import { SOFTWARE_CATEGORIES, SoftwareItem } from "@/lib/softwareCatalog";

function SoftwareBadge({ item }: { item: SoftwareItem }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="flex items-center gap-2.5 bg-white border border-slate-300 rounded-xl px-3 py-2.5">
      {item.iconSlug && !imgFailed ? (
        <img
          src={`https://cdn.simpleicons.org/${item.iconSlug}`}
          alt={`${item.name} logo`}
          width={20}
          height={20}
          onError={() => setImgFailed(true)}
          className="w-5 h-5 object-contain shrink-0"
        />
      ) : (
        <span
          style={{ backgroundColor: item.color }}
          className="w-5 h-5 rounded-md text-white text-[9px] font-black flex items-center justify-center shrink-0"
        >
          {item.short}
        </span>
      )}
      <span className="text-xs font-bold text-slate-900 truncate">{item.name}</span>
    </div>
  );
}

export default function SoftwareCatalogGrid() {
  return (
    <div className="space-y-4">
      {SOFTWARE_CATEGORIES.map((cat) => (
        <div
          key={cat.title}
          className="p-4 rounded-2xl bg-slate-50 border border-slate-200"
        >
          <p className="text-[11px] font-black uppercase tracking-wider text-slate-600 mb-2.5">
            {cat.title}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {cat.items.map((item) => (
              <SoftwareBadge key={item.name} item={item} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
