"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AdminContentStudioRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/admin/growth?tab=content");
  }, [router]);

  return (
    <div className="min-h-[50vh] flex items-center justify-center text-sm font-semibold text-slate-500">
      Opening Growth, Content &amp; SEO Hub...
    </div>
  );
}
