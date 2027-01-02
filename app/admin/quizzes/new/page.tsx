"use client";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import QuizEditor from "@/components/admin/QuizEditor";
import { verifyClientAdminSession } from "@/components/admin/AdminRouteGuard";
import { CEO_ONLY_ROLES } from "@/lib/adminRoles";
import { Loader2 } from "lucide-react";

export default function AdminNewQuizPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAccess = async () => {
      const auth = await verifyClientAdminSession(CEO_ONLY_ROLES);
      if (!auth.ok) {
        router.push(auth.reason === "insufficient_role" ? "/admin" : "/");
        return;
      }
      setLoading(false);
    };

    checkAccess();
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-2">
        <Loader2 className="animate-spin text-black" size={28} />
        <span className="text-xs font-bold text-gray-500">Opening Quiz Builder...</span>
      </div>
    );
  }

  return (
    <>
      <div className="min-h-screen bg-gray-50 pt-[80px] pb-16">
        <QuizEditor
          onBack={() => router.push("/admin/quizzes")}
        />
      </div>
    </>
  );
}
