"use client";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

/**
 * Shared admin wrapper that preserves the main website Navbar & Footer without
 * adding a permanent admin sidebar or second top navigation bar.
 * Individual admin pages render <AdminQuickMenu /> beside their page heading.
 */
export default function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#eef2f6] text-slate-900">
      <Navbar />
      <main className="flex-1 min-w-0">{children}</main>
      <Footer />
    </div>
  );
}
