import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { DEFAULT_SUBSCRIPTION_PLANS, formatPlanPrice } from "@/lib/subscriptions";
import { sendPushToCeo } from "@/lib/pushCeo";

const isMissingTableError = (err: any) =>
  Boolean(err?.message && /relation .* does not exist|Could not find the table/i.test(err.message));

async function getVerifiedUser(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

export async function GET(req: NextRequest) {
  try {
    const authUser = await getVerifiedUser(req);

    const { data: planRows, error: planErr } = await supabaseAdmin
      .from("subscription_plans")
      .select("*")
      .order("sort_order", { ascending: true });

    const needsMigration = isMissingTableError(planErr);
    const dbByKey = new Map((planRows || []).map((p: any) => [p.key, p]));
    const plans = DEFAULT_SUBSCRIPTION_PLANS.map((def) => {
      const db = dbByKey.get(def.key);
      return db
        ? {
            ...def,
            price_label: formatPlanPrice(db.price_label) || def.price_label,
            is_active: db.is_active ?? def.is_active,
            duration_options: db.duration_options ?? def.duration_options,
          }
        : def;
    });

    let mySubscriptions: any[] = [];
    if (authUser?.id && !needsMigration) {
      const { data: subRows, error: subErr } = await supabaseAdmin
        .from("user_subscriptions")
        .select("*")
        .eq("user_id", authUser.id)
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
    const authUser = await getVerifiedUser(req);
    if (!authUser) {
      return NextResponse.json(
        { success: false, error: "Please log in to request a subscription." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      user_name,
      user_email,
      user_phone,
      plan_key,
      duration_days = 30,
      target_job_id,
      target_company_id,
      metadata = {},
    } = body || {};

    if (!plan_key) {
      return NextResponse.json(
        { success: false, error: "Missing required plan details." },
        { status: 400 }
      );
    }

    // Validate plan_key against DB or default catalog so clients cannot spoof plans/categories
    const { data: dbPlan } = await supabaseAdmin
      .from("subscription_plans")
      .select("*")
      .eq("key", plan_key)
      .maybeSingle();

    const matchedPlan = dbPlan || DEFAULT_SUBSCRIPTION_PLANS.find((p) => p.key === plan_key);
    if (!matchedPlan || matchedPlan.is_active === false) {
      return NextResponse.json(
        { success: false, error: "Selected plan is unavailable or invalid." },
        { status: 400 }
      );
    }

    // Verify ownership of target_job_id / target_company_id if provided
    let verifiedJobId: string | null = null;
    if (target_job_id) {
      const { data: jobRow } = await supabaseAdmin
        .from("jobs")
        .select("id, posted_by")
        .eq("id", target_job_id)
        .maybeSingle();
      if (!jobRow || jobRow.posted_by !== authUser.id) {
        return NextResponse.json(
          { success: false, error: "You can only feature jobs posted by your own account." },
          { status: 403 }
        );
      }
      verifiedJobId = jobRow.id;
    }

    let verifiedCompanyId: string | null = null;
    if (target_company_id) {
      const { data: compRow } = await supabaseAdmin
        .from("companies")
        .select("id, claimed_by, created_by")
        .eq("id", target_company_id)
        .maybeSingle();
      if (
        !compRow ||
        (compRow.claimed_by !== authUser.id && compRow.created_by !== authUser.id)
      ) {
        return NextResponse.json(
          { success: false, error: "You can only feature companies claimed or created by your account." },
          { status: 403 }
        );
      }
      verifiedCompanyId = compRow.id;
    }

    // Prevent duplicate pending requests for the same plan by the same user
    const { data: existingPending } = await supabaseAdmin
      .from("user_subscriptions")
      .select("id")
      .eq("user_id", authUser.id)
      .eq("plan_key", matchedPlan.key)
      .eq("status", "pending")
      .maybeSingle();

    if (existingPending) {
      return NextResponse.json(
        {
          success: false,
          error: `You already have a pending request for ${matchedPlan.title}. Our team will review it shortly.`,
        },
        { status: 409 }
      );
    }

    let savedRecord: any = null;
    let usedFallback = false;

    const { data: inserted, error: insertErr } = await supabaseAdmin
      .from("user_subscriptions")
      .insert([
        {
          user_id: authUser.id,
          user_name: user_name || "Subscriber",
          user_email: user_email || authUser.email || null,
          user_phone: user_phone || null,
          plan_key: matchedPlan.key,
          category: matchedPlan.category,
          plan_title: matchedPlan.title,
          duration_days: Number(duration_days) || 30,
          status: "pending",
          target_job_id: verifiedJobId,
          target_company_id: verifiedCompanyId,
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
          email: user_email || authUser.email || "subscriber@example.com",
          phone: user_phone || null,
          subject: "SUBSCRIBE_JOB_ALERTS",
          message: JSON.stringify({
            plan_key: matchedPlan.key,
            plan: matchedPlan.title,
            category: matchedPlan.category,
            duration_days,
            target_job_id: verifiedJobId,
            target_company_id: verifiedCompanyId,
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
      title: `New Subscription Request: ${matchedPlan.title}`,
      body: `${user_name || user_email || authUser.email || "User"} requested ${matchedPlan.title} (${duration_days} days).`,
      url: "/admin/subscriptions",
      tag: `sub-req-${matchedPlan.key}`,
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
