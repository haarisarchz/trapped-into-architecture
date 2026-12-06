import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { decodeShortUuidPrefix, encodeUuid } from "@/utils/jobUrl";

/**
 * Short URL redirect for WhatsApp & social sharing:
 * /j/<7-char-code | 22-char-id | uuid> -> /jobs/<id>?utm_source=whatsapp&utm_medium=social
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const incomingUrl = new URL(req.url);

  let resolvedJobId = id;

  // Resolve 7-character short code to the full job UUID/encoded ID
  if (id.length === 7 && !id.includes("-")) {
    const prefixRange = decodeShortUuidPrefix(id);
    if (prefixRange) {
      const { data: job } = await supabase
        .from("jobs")
        .select("id")
        .gte("id", prefixRange.minUuid)
        .lte("id", prefixRange.maxUuid)
        .limit(1)
        .maybeSingle();

      if (job?.id) {
        resolvedJobId = encodeUuid(job.id);
      }
    }
  }

  const targetUrl = new URL(`/jobs/${resolvedJobId}`, incomingUrl.origin);

  // Preserve any existing query parameters and ensure WhatsApp UTM tracking
  incomingUrl.searchParams.forEach((value, key) => {
    targetUrl.searchParams.set(key, value);
  });

  if (!targetUrl.searchParams.has("utm_source")) {
    targetUrl.searchParams.set("utm_source", "whatsapp");
  }
  if (!targetUrl.searchParams.has("utm_medium")) {
    targetUrl.searchParams.set("utm_medium", "social");
  }

  return NextResponse.redirect(targetUrl, 307);
}
