import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(req: Request) {
  try {
    const { userId, payload } = await req.json();

    if (!userId || !payload || typeof payload !== "object") {
      return NextResponse.json(
        { error: "userId and payload are required" },
        { status: 400 }
      );
    }

    const dbPayload = { ...payload };
    let { data, error } = await supabaseAdmin
      .from("profiles")
      .update(dbPayload)
      .eq("id", userId)
      .select("id");

    // Strip any missing optional column and retry if schema lags behind
    for (let attempt = 0; attempt < 3 && error; attempt++) {
      const match = error.message?.match(/Could not find the '([^']+)' column/i);
      const missingCol = match?.[1];
      if (missingCol && missingCol in dbPayload) {
        delete dbPayload[missingCol];
        const retry = await supabaseAdmin
          .from("profiles")
          .update(dbPayload)
          .eq("id", userId)
          .select("id");
        data = retry.data;
        error = retry.error;
      } else {
        break;
      }
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (!data || data.length === 0) {
      return NextResponse.json(
        { error: "Profile not found for this user." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, id: data[0].id });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to update profile" },
      { status: 500 }
    );
  }
}
