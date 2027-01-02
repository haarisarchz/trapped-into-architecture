import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdminRequest } from "@/lib/adminAuth";
import { GENERAL_ADMIN_ROLES } from "@/lib/adminRoles";

export async function GET(req: Request) {
  try {
    const auth = await verifyAdminRequest(req, GENERAL_ADMIN_ROLES);
    if (!auth.ok) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { data, error } = await supabaseAdmin
      .from("site_settings")
      .select("*")
      .eq("id", "global")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: data || null });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || "Failed to load settings" }, { status: 500 });
  }
}
