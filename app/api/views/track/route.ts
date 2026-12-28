import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const type = body?.type;
    const target = typeof body?.target === "string" ? body.target.trim() : "";

    if (!target || (type !== "job" && type !== "company")) {
      return NextResponse.json({ error: "Invalid view tracking payload" }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

    if (!supabaseUrl || (!serviceKey && !anonKey)) {
      return NextResponse.json({ ok: false }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, serviceKey || anonKey);

    if (type === "job") {
      const { error } = await supabase.rpc("increment_job_view", { p_job_id: target });
      if (error) {
        console.warn("[views/track] increment_job_view error:", error.message);
        return NextResponse.json({ ok: false }, { status: 200 });
      }
    } else if (type === "company") {
      const { error } = await supabase.rpc("increment_company_view", { p_slug: target });
      if (error) {
        console.warn("[views/track] increment_company_view error:", error.message);
        return NextResponse.json({ ok: false }, { status: 200 });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("[views/track] unexpected error:", err?.message);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
