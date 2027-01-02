import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { mergeBadgesConfig } from "@/lib/badgesAndPerksConfig";

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", "badges_and_perks")
      .maybeSingle();

    const needsMigration = Boolean(
      error?.message && /relation .* does not exist|Could not find the table/i.test(error.message)
    );

    return NextResponse.json({
      success: true,
      needsMigration,
      config: mergeBadgesConfig(!error ? (data?.value as any) : null),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load badges config" },
      { status: 500 }
    );
  }
}
