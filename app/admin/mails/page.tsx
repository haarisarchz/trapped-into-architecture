"use client";

export const dynamic = "force-dynamic";

import { useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import OutreachCenter from "@/components/admin/OutreachCenter";

function DispatchedMailsInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const channel = searchParams.get("channel");

  useEffect(() => {
    if (channel === "whatsapp") {
      router.replace("/admin/whatsapp");
    }
  }, [channel, router]);

  return <OutreachCenter forcedChannel="email" />;
}

export default function DispatchedMailsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center text-xs text-slate-500">
          Loading Dispatched Mails...
        </div>
      }
    >
      <DispatchedMailsInner />
    </Suspense>
  );
}
