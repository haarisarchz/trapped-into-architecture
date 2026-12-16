"use client";

import React, { useState } from "react";
import { Lock, Unlock } from "lucide-react";
import { supabase } from "@/lib/supabase";

interface InlinePrivacyToggleProps {
  userId: string;
  field:
    | "hide_phone"
    | "hide_whatsapp"
    | "hide_email"
    | "hide_dob"
    | "hide_coa"
    | "hide_experience"
    | "hide_education";
  isHidden: boolean;
  onToggle: (field: string, newValue: boolean) => void;
}

export default function InlinePrivacyToggle({
  userId,
  field,
  isHidden,
  onToggle,
}: InlinePrivacyToggleProps) {
  const [saving, setSaving] = useState(false);

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (saving) return;

    const newVal = !isHidden;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ [field]: newVal })
        .eq("id", userId);

      if (error) throw error;

      // Sync localStorage if present
      try {
        const stored = localStorage.getItem("currentUser");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.id === userId) {
            localStorage.setItem(
              "currentUser",
              JSON.stringify({ ...parsed, [field]: newVal })
            );
          }
        }
      } catch {}

      onToggle(field, newVal);
    } catch (err: any) {
      console.error("Privacy toggle error:", err);
      alert(err.message || "Failed to update privacy setting");
    } finally {
      setSaving(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={saving}
      title={
        isHidden
          ? "Currently Private (Hidden from visitors). Click to make Public."
          : "Currently Public (Visible to visitors). Click to make Private."
      }
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
        isHidden
          ? "bg-black text-white border-black hover:bg-gray-800"
          : "bg-white text-black border-gray-300 hover:bg-gray-100"
      } ${saving ? "opacity-50" : ""}`}
    >
      {isHidden ? <Lock size={11} /> : <Unlock size={11} />}
      <span>{isHidden ? "Private" : "Public"}</span>
    </button>
  );
}
