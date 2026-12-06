import { NextResponse } from "next/server";

/**
 * Short URL redirect for WhatsApp & social sharing:
 * /j/<id> -> /jobs/<id>?utm_source=whatsapp&utm_medium=social
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const incomingUrl = new URL(req.url);
  const targetUrl = new URL(`/jobs/${id}`, incomingUrl.origin);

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
