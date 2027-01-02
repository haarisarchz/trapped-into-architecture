"use client";
import React, { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import QuizEditor from "@/components/admin/QuizEditor";
import { verifyClientAdminSession } from "@/components/admin/AdminRouteGuard";
import { CEO_ONLY_ROLES } from "@/lib/adminRoles";
import { Loader2 } from "lucide-react";

export default function AdminEditQuizPage() {
  const router = useRouter();
  const params = useParams();
  const quizId = params?.id as string;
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
      <div className="flex flex-col items-center justify-center gap-2">
        <Loader2 className="animate-spin text-black" size={28} />
        <span className="text-xs font-bold text-gray-500">Loading Quiz Editor...</span>
      </div>
    );
  }

  return (
    <>
      <div className="pt-[80px] pb-16">
        <QuizEditor
          quizId={quizId}
          onBack={() => router.push("/admin/quizzes")}
        />
      </div>
    </>
  );
}
