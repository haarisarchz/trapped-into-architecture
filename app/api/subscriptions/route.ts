import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { DEFAULT_SUBSCRIPTION_PLANS } from "@/lib/subscriptions";
import { sendPushToCeo } from "@/lib/pushCeo";

const isMissingTableError = (err: any) =>
  Boolean(err?.message && /relation .* does not exist|Could not find the table/i.test(err.message));

export async function GET(req: NextRequest) {
  try {
    const userId = req.nextUrl.searchParams.get("userId");

    const { data: planRows, error: planErr } = await supabaseAdmin
      .from("subscription_plans")
      .select("*")
      .order("sort_order", { ascending: true });

    const needsMigration = isMissingTableError(planErr);
    const plans = !planErr && planRows && planRows.length > 0 ? planRows : DEFAULT_SUBSCRIPTION_PLANS;

    let mySubscriptions: any[] = [];
    if (userId && !needsMigration) {
      const { data: subRows, error: subErr } = await supabaseAdmin
        .from("user_subscriptions")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (!subErr && subRows) {
        mySubscriptions = subRows;
      }
    }

    return NextResponse.json({
      success: true,
      needsMigration,
      plans,
      mySubscriptions,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load subscriptions" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      user_id,
      user_name,
      user_email,
      user_phone,
      plan_key,
      category,
      plan_title,
      duration_days = 30,
      target_job_id,
      target_company_id,
      metadata = {},
    } = body || {};

    if (!plan_key || !category || !plan_title) {
      return NextResponse.json(
        { success: false, error: "Missing required plan details." },
        { status: 400 }
      );
    }

    let savedRecord: any = null;
    let usedFallback = false;

    const { data: inserted, error: insertErr } = await supabaseAdmin
      .from("user_subscriptions")
      .insert([
        {
          user_id: user_id || null,
          user_name: user_name || "Subscriber",
          user_email: user_email || null,
          user_phone: user_phone || null,
          plan_key,
          category,
          plan_title,
          duration_days: Number(duration_days) || 30,
          status: "pending",
          target_job_id: target_job_id || null,
          target_company_id: target_company_id || null,
          metadata,
        },
      ])
      .select()
      .single();

    if (insertErr && isMissingTableError(insertErr)) {
      usedFallback = true;
      await supabaseAdmin.from("contact_inquiries").insert([
        {
          name: user_name || "Subscriber",
          email: user_email || "subscriber@example.com",
          phone: user_phone || null,
          subject: "SUBSCRIBE_JOB_ALERTS",
          message: JSON.stringify({
            plan_key,
            plan: plan_title,
            category,
            duration_days,
            target_job_id: target_job_id || null,
            target_company_id: target_company_id || null,
            ...metadata,
          }),
          is_read: false,
        },
      ]);
    } else if (insertErr) {
      return NextResponse.json(
        { success: false, error: insertErr.message },
        { status: 500 }
      );
    } else {
      savedRecord = inserted;
    }

    await sendPushToCeo({
      title: `New Subscription Request: ${plan_title}`,
      body: `${user_name || user_email || "User"} requested ${plan_title} (${duration_days} days).`,
      url: "/admin/subscriptions",
      tag: `sub-req-${plan_key}`,
      category: "other",
    });

    return NextResponse.json({
      success: true,
      usedFallback,
      subscription: savedRecord,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Subscription request failed" },
      { status: 500 }
    );
  }
}
