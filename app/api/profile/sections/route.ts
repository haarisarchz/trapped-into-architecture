import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const ALLOWED_TABLES = new Set([
  "profile_educations",
  "profile_experiences",
  "profile_projects",
]);

export async function POST(req: Request) {
  try {
    const { table, action, userId, id, payload } = await req.json();

    if (!table || !ALLOWED_TABLES.has(table)) {
      return NextResponse.json({ error: "Invalid table" }, { status: 400 });
    }
    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    if (action === "insert") {
      const { data, error } = await supabaseAdmin
        .from(table)
        .insert({ ...payload, user_id: userId })
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ success: true, data });
    }

    if (action === "update") {
      if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
      const { data, error } = await supabaseAdmin
        .from(table)
        .update(payload)
        .eq("id", id)
        .eq("user_id", userId)
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ success: true, data });
    }

    if (action === "delete") {
      if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
      const { error } = await supabaseAdmin
        .from(table)
        .delete()
        .eq("id", id)
        .eq("user_id", userId);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to update section" },
      { status: 500 }
    );
  }
}
