import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { DEFAULT_SUBSCRIPTION_PLANS, computeExpiryIso, formatPlanPrice } from "@/lib/subscriptions";

const isMissingTableError = (err: any) =>
  Boolean(err?.message && /relation .* does not exist|Could not find the table/i.test(err.message));

async function verifyAdminCaller(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    return { ok: false as const, status: 401, error: "Authentication required." };
  }

  const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
  if (authErr || !authData?.user) {
    return { ok: false as const, status: 401, error: "Invalid or expired session." };
  }

  const { data: prof } = await supabaseAdmin
    .from("profiles")
    .select("role, full_name, username")
    .eq("id", authData.user.id)
    .maybeSingle();

  const normalizedRole = (prof?.role || "").toLowerCase().replace(/[\s_]+/g, "");
  if (!["ceo", "superadmin"].includes(normalizedRole)) {
    return { ok: false as const, status: 403, error: "CEO or Super Admin access required." };
  }

  return {
    ok: true as const,
    adminName: prof?.full_name || prof?.username || authData.user.email || "Admin",
  };
}

export async function GET(req: NextRequest) {
  try {
    const auth = await verifyAdminCaller(req);
    if (!auth.ok) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const [plansRes, subsRes, jobsRes, companiesRes] = await Promise.all([
      supabaseAdmin.from("subscription_plans").select("*").order("sort_order", { ascending: true }),
      supabaseAdmin.from("user_subscriptions").select("*").order("created_at", { ascending: false }),
      supabaseAdmin
        .from("jobs")
        .select("id, position, firm_name, city, status, is_featured, featured_until")
        .order("created_at", { ascending: false })
        .limit(100),
      supabaseAdmin
        .from("companies")
        .select("id, name, city, state, is_featured, featured_until")
        .order("name", { ascending: true })
        .limit(200),
    ]);

    const needsMigration = isMissingTableError(plansRes.error) || isMissingTableError(subsRes.error);
    const dbByKey = new Map((plansRes.data || []).map((p: any) => [p.key, p]));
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

    return NextResponse.json({
      success: true,
      needsMigration,
      plans,
      subscriptions: !subsRes.error && subsRes.data ? subsRes.data : [],
      jobs: jobsRes.data || [],
      companies: companiesRes.data || [],
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load admin subscriptions" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await verifyAdminCaller(req);
    if (!auth.ok) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const body = await req.json();
    const { action } = body || {};

    if (action === "update_plan") {
      const { key, price_label, is_active, requirement_label, duration_options } = body;
      if (!key) {
        return NextResponse.json({ success: false, error: "Plan key is required." }, { status: 400 });
      }
      const updates: Record<string, any> = { updated_at: new Date().toISOString() };
      if (price_label !== undefined) updates.price_label = String(price_label);
      if (is_active !== undefined) updates.is_active = Boolean(is_active);
      if (requirement_label !== undefined) updates.requirement_label = String(requirement_label);
      if (Array.isArray(duration_options)) updates.duration_options = duration_options;

      const { error } = await supabaseAdmin
        .from("subscription_plans")
        .update(updates)
        .eq("key", key);

      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
      return NextResponse.json({ success: true });
    }

    if (action === "activate") {
      const { id, duration_days, target_job_id, target_company_id } = body;
      if (!id) {
        return NextResponse.json({ success: false, error: "Subscription id is required." }, { status: 400 });
      }

      const { data: sub, error: fetchErr } = await supabaseAdmin
        .from("user_subscriptions")
        .select("*")
        .eq("id", id)
        .single();

      if (fetchErr || !sub) {
        return NextResponse.json({ success: false, error: "Subscription not found." }, { status: 404 });
      }

      const now = new Date();
      const days = Number(duration_days || sub.duration_days || 30);
      const expiresAt = computeExpiryIso(days, now);
      const finalJobId = target_job_id !== undefined ? target_job_id || null : sub.target_job_id;
      const finalCompanyId =
        target_company_id !== undefined ? target_company_id || null : sub.target_company_id;

      const { error: updErr } = await supabaseAdmin
        .from("user_subscriptions")
        .update({
          status: "active",
          duration_days: days,
          starts_at: now.toISOString(),
          expires_at: expiresAt,
          target_job_id: finalJobId,
          target_company_id: finalCompanyId,
          activated_by: auth.adminName,
          updated_at: now.toISOString(),
        })
        .eq("id", id);

      if (updErr) {
        return NextResponse.json({ success: false, error: updErr.message }, { status: 500 });
      }

      if (finalJobId && (sub.plan_key === "employer_featured_job" || sub.plan_key === "employer_quick_hire")) {
        await supabaseAdmin
          .from("jobs")
          .update({
            is_featured: true,
            featured_until: expiresAt,
            featured_home_locked: sub.plan_key === "employer_quick_hire",
          })
          .eq("id", finalJobId);
      }

      if (finalCompanyId && sub.plan_key === "employer_featured_company") {
        await supabaseAdmin
          .from("companies")
          .update({
            is_featured: true,
            featured_until: expiresAt,
            featured_home_locked: true,
          })
          .eq("id", finalCompanyId);
      }

      if (sub.category === "career" && sub.user_id) {
        await supabaseAdmin
          .from("profiles")
          .update({ is_vip: true })
          .eq("id", sub.user_id);
      }

      return NextResponse.json({ success: true, expires_at: expiresAt });
    }

    if (action === "extend") {
      const { id, extra_days = 15 } = body;
      const { data: sub } = await supabaseAdmin
        .from("user_subscriptions")
        .select("*")
        .eq("id", id)
        .single();

      if (!sub) {
        return NextResponse.json({ success: false, error: "Subscription not found." }, { status: 404 });
      }

      const baseDate =
        sub.expires_at && new Date(sub.expires_at).getTime() > Date.now()
          ? new Date(sub.expires_at)
          : new Date();
      const newExpiry = computeExpiryIso(Number(extra_days) || 15, baseDate);

      await supabaseAdmin
        .from("user_subscriptions")
        .update({
          status: "active",
          expires_at: newExpiry,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);

      if (sub.target_job_id) {
        await supabaseAdmin
          .from("jobs")
          .update({ is_featured: true, featured_until: newExpiry })
          .eq("id", sub.target_job_id);
      }
      if (sub.target_company_id) {
        await supabaseAdmin
          .from("companies")
          .update({ is_featured: true, featured_until: newExpiry })
          .eq("id", sub.target_company_id);
      }

      return NextResponse.json({ success: true, expires_at: newExpiry });
    }

    if (action === "cancel" || action === "expire") {
      const { id } = body;
      const nextStatus = action === "cancel" ? "cancelled" : "expired";
      const { data: sub } = await supabaseAdmin
        .from("user_subscriptions")
        .select("*")
        .eq("id", id)
        .single();

      await supabaseAdmin
        .from("user_subscriptions")
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", id);

      if (sub?.target_job_id) {
        await supabaseAdmin
          .from("jobs")
          .update({ is_featured: false, featured_home_locked: false })
          .eq("id", sub.target_job_id);
      }
      if (sub?.target_company_id) {
        await supabaseAdmin
          .from("companies")
          .update({ is_featured: false, featured_home_locked: false })
          .eq("id", sub.target_company_id);
      }
      if (sub?.category === "career" && sub?.user_id) {
        await supabaseAdmin
          .from("profiles")
          .update({ is_vip: false })
          .eq("id", sub.user_id);
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: "Unknown action." }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Admin subscription action failed" },
      { status: 500 }
    );
  }
}
