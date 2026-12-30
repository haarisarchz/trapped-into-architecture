import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

async function handleUpdate(req: NextRequest) {
  try {
    const body = await req.json();
    const { endpoint, userId, preferences } = body || {};

    if (!endpoint) {
      return NextResponse.json(
        { error: "Device push endpoint is required" },
        { status: 400 }
      );
    }

    const updateData: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (typeof preferences?.allow_quizzes === "boolean") {
      updateData.allow_quizzes = preferences.allow_quizzes;
    }
    if (preferences?.quiz_rate) {
      updateData.quiz_rate = preferences.quiz_rate;
    }
    if (typeof preferences?.allow_jobs === "boolean") {
      updateData.allow_jobs = preferences.allow_jobs;
    }
    if (preferences?.job_rate) {
      updateData.job_rate = preferences.job_rate;
    }
    if (typeof preferences?.preferred_quiz_hour_ist === "number") {
      updateData.preferred_quiz_hour_ist = preferences.preferred_quiz_hour_ist;
    }
    if (typeof preferences?.preferred_job_hour_ist === "number") {
      updateData.preferred_job_hour_ist = preferences.preferred_job_hour_ist;
    }
    if (userId) {
      updateData.user_id = userId;
    }

    const query = supabaseAdmin
      .from("push_subscriptions")
      .update(updateData)
      .eq("endpoint", endpoint);

    const { error } = await query;
    if (error) {
      const msg = error.message || "";
      if (error.code === "42P01" || msg.includes("push_subscriptions")) {
        return NextResponse.json({ ok: true, localFallback: true });
      }
      return NextResponse.json({ error: msg }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to update push preferences" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return handleUpdate(req);
}

export async function PATCH(req: NextRequest) {
  return handleUpdate(req);
}

export async function DELETE(req: NextRequest) {
  try {
    let endpoint = req.nextUrl.searchParams.get("endpoint");
    let userId = req.nextUrl.searchParams.get("userId");

    if (!endpoint && !userId) {
      try {
        const body = await req.json();
        endpoint = body?.endpoint || null;
        userId = body?.userId || null;
      } catch {
        // Ignore empty body
      }
    }

    if (!endpoint) {
      return NextResponse.json(
        { error: "Device push endpoint is required" },
        { status: 400 }
      );
    }

    const query = supabaseAdmin
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", endpoint);

    const { error } = await query;
    if (error) {
      const msg = error.message || "";
      if (error.code === "42P01" || msg.includes("push_subscriptions")) {
        return NextResponse.json({ ok: true, localFallback: true });
      }
      return NextResponse.json({ error: msg }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to unsubscribe" },
      { status: 500 }
    );
  }
}
