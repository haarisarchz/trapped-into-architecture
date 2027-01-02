"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const ALLOWED_ROLES = new Set(["superadmin", "admin", "ceo", "jobadmin"]);

export async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export default function AdminRouteGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let mounted = true;
    const check = async () => {
      try {
        const stored = localStorage.getItem("currentUser");
        if (!stored) {
          router.replace("/login");
          return;
        }
        const parsed = JSON.parse(stored);
        const { data: prof } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", parsed.id)
          .maybeSingle();

        const roleStr = String(prof?.role || parsed?.role || "")
          .toLowerCase()
          .replace(/[\s_]+/g, "");

        if (!ALLOWED_ROLES.has(roleStr)) {
          router.replace("/");
          return;
        }
        if (mounted) setAllowed(true);
      } catch {
        router.replace("/");
      }
    };
    check();
    return () => {
      mounted = false;
    };
  }, [router]);

  if (!allowed) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-xs font-bold text-slate-600">
        Verifying admin access...
      </div>
    );
  }

  return <>{children}</>;
}
