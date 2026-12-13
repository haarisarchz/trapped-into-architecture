"use client";

export const dynamic = "force-dynamic";

import OutreachCenter from "@/components/admin/OutreachCenter";

export default function DispatchedWhatsappPage() {
  return <OutreachCenter forcedChannel="whatsapp" />;
}
