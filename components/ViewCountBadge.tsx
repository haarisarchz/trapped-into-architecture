"use client";

import { useEffect, useState } from "react";
import { Eye } from "lucide-react";
import { supabase } from "@/lib/supabase";

const VIEW_ADMIN_ROLES = new Set(["ceo", "superadmin", "jobadmin", "admin"]);

function normalizeRole(role: any): string {
  return String(role || "").toLowerCase().replace(/[\s_]+/g, "");
}

export function useCanSeeViewCounts(): boolean {
  const [canSee, setCanSee] = useState(false);

  useEffect(() => {
    let active = true;

    const checkRole = async () => {
      try {
        const stored = JSON.parse(localStorage.getItem("currentUser") || "null");
        if (stored?.role && VIEW_ADMIN_ROLES.has(normalizeRole(stored.role))) {
          if (active) setCanSee(true);
          return;
        }
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.user?.id) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", session.user.id)
            .maybeSingle();
          if (active && profile?.role && VIEW_ADMIN_ROLES.has(normalizeRole(profile.role))) {
            setCanSee(true);
          }
        }
      } catch {
        // Ignore auth read errors for public visitors
      }
    };

    checkRole();
    return () => {
      active = false;
    };
  }, []);

  return canSee;
}

export function trackEntityView(type: "job" | "company", target: string | null | undefined) {
  if (typeof window === "undefined" || !target) return;
  const cleanTarget = String(target).trim();
  if (!cleanTarget) return;

  const storageKey = `ti2a_viewed_${type}_${cleanTarget}`;
  try {
    if (sessionStorage.getItem(storageKey)) return;
    sessionStorage.setItem(storageKey, "1");
  } catch {
    // Proceed even if sessionStorage is restricted
  }

  fetch("/api/views/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, target: cleanTarget }),
    keepalive: true,
  }).catch(() => {});
}

export function ViewCountBadge({
  count = 0,
  variant = "compact",
  forceShow = false,
  className = "",
}: {
  count?: number;
  variant?: "compact" | "pill";
  forceShow?: boolean;
  className?: string;
}) {
  const canSee = useCanSeeViewCounts();
  if (!forceShow && !canSee) return null;

  const safeCount = Number.isFinite(Number(count)) ? Number(count) : 0;

  if (variant === "pill") {
    return (
      <span
        onClick={(e) => e.stopPropagation()}
        title="Total views (Visible to Admins only)"
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200 ${className}`}
      >
        <Eye size={14} className="text-slate-600" />
        <span className="tabular-nums">{safeCount.toLocaleString()}</span>
      </span>
    );
  }

  return (
    <span
      onClick={(e) => e.stopPropagation()}
      title="Total views (Visible to Admins only)"
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200 ${className}`}
    >
      <Eye size={12} className="text-slate-500" />
      <span className="tabular-nums">{safeCount.toLocaleString()}</span>
    </span>
  );
}
