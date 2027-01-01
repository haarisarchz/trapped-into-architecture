import * as webpush from "web-push";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getTodayIstDateStr } from "@/lib/dailyQuiz";

export type CeoPushCategory = "reg" | "verify" | "job" | "claim" | "other";

function getIstMidnightUtcIso(): string {
  const istDateStr = getTodayIstDateStr(); // YYYY-MM-DD in IST
  return new Date(`${istDateStr}T00:00:00+05:30`).toISOString();
}

export async function sendPushToCeo({
  title,
  body,
  url = "/admin",
  tag = "ti2a-ceo-alert",
  ceoEmail,
  category,
}: {
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
  ceoEmail?: string;
  category?: CeoPushCategory;
}): Promise<{ sent: number; failed: number }> {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    return { sent: 0, failed: 0 };
  }

  try {
    webpush.setVapidDetails(
      "mailto:notifications@trappedintoarchitecture.com",
      publicKey,
      privateKey
    );

    const todayIst = getTodayIstDateStr();
    const istMidnightIso = getIstMidnightUtcIso();

    let finalTitle = title || "TI2A CEO Alert";
    let finalBody = body || "Tap to open Admin Dashboard";
    let finalTag = tag;

    // Daily-grouped clear-cut messages (resets every new IST day)
    if (category && category !== "other") {
      let todayCount = 1;
      const formatNamesList = (rows: any[] | null | undefined, total: number): string => {
        const names = (rows || [])
          .map((r: any) => String(r?.name || "").trim())
          .filter(Boolean);
        const uniqueNames = Array.from(new Set(names));
        if (uniqueNames.length === 0) return "";
        const shown = uniqueNames.slice(0, 5).join(", ");
        const extra = total > 5 ? ` +${total - 5} more` : "";
        return `${shown}${extra}`.slice(0, 120);
      };

      try {
        if (category === "reg") {
          const { data: rows, count } = await supabaseAdmin
            .from("contact_inquiries")
            .select("name", { count: "exact" })
            .eq("subject", "NEW_USER_REGISTERED")
            .gte("created_at", istMidnightIso)
            .order("created_at", { ascending: false })
            .limit(5);
          if (typeof count === "number" && count > 0) todayCount = count;
          finalTitle = `👤 ${todayCount} new ${todayCount === 1 ? "user" : "users"} registered`;
          finalBody = formatNamesList(rows, todayCount);
          finalTag = `ti2a-ceo-reg-${todayIst}`;
        } else if (category === "verify") {
          const { data: rows, count } = await supabaseAdmin
            .from("contact_inquiries")
            .select("name", { count: "exact" })
            .in("subject", ["USER_VERIFIED", "USER_PHONE_VERIFIED"])
            .gte("created_at", istMidnightIso)
            .order("created_at", { ascending: false })
            .limit(5);
          if (typeof count === "number" && count > 0) todayCount = count;
          finalTitle = `✅ ${todayCount} ${todayCount === 1 ? "user" : "users"} verified`;
          finalBody = formatNamesList(rows, todayCount);
          finalTag = `ti2a-ceo-verify-${todayIst}`;
        } else if (category === "job") {
          const { data: rows, count } = await supabaseAdmin
            .from("jobs")
            .select("position, firm_name", { count: "exact" })
            .gte("created_at", istMidnightIso)
            .order("created_at", { ascending: false })
            .limit(5);
          if (typeof count === "number" && count > 0) todayCount = count;
          finalTitle = `💼 ${todayCount} new ${todayCount === 1 ? "job" : "jobs"} posted`;
          const jobLabels = (rows || [])
            .map((j: any) => (j?.firm_name ? `${j.position} (${j.firm_name})` : j?.position))
            .filter(Boolean);
          finalBody = jobLabels.slice(0, 4).join(", ").slice(0, 120);
          finalTag = `ti2a-ceo-job-${todayIst}`;
        } else if (category === "claim") {
          const { data: rows, count } = await supabaseAdmin
            .from("contact_inquiries")
            .select("name", { count: "exact" })
            .in("subject", ["STUDIO_CLAIM_REQUEST", "NEW_STUDIO_REGISTERED"])
            .gte("created_at", istMidnightIso)
            .order("created_at", { ascending: false })
            .limit(5);
          if (typeof count === "number" && count > 0) todayCount = count;
          finalTitle = `🏢 ${todayCount} studio ${todayCount === 1 ? "update" : "updates"}`;
          finalBody = formatNamesList(rows, todayCount);
          finalTag = `ti2a-ceo-claim-${todayIst}`;
        }
      } catch {
        // Fallback to passed title/body
      }
    }

    // Resolve CEO email if not passed
    let resolvedCeoEmail = (ceoEmail || "").trim();
    if (!resolvedCeoEmail) {
      try {
        const { data: settings } = await supabaseAdmin
          .from("site_settings")
          .select("email")
          .eq("id", "global")
          .maybeSingle();
        resolvedCeoEmail = (
          settings?.email ||
          process.env.ADMIN_NOTIFICATION_EMAIL ||
          "admin.ti2a@gmail.com"
        ).trim();
      } catch {
        resolvedCeoEmail = (
          process.env.ADMIN_NOTIFICATION_EMAIL || "admin.ti2a@gmail.com"
        ).trim();
      }
    }

    // Find ONLY CEO profile IDs (never general admin staff)
    const targetIds = new Set<string>();

    const { data: ceoRoleProfiles } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .ilike("role", "%ceo%");
    for (const p of ceoRoleProfiles || []) {
      if (p?.id) targetIds.add(p.id);
    }

    if (resolvedCeoEmail) {
      const { data: emailProfiles } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .ilike("email", resolvedCeoEmail);
      for (const p of emailProfiles || []) {
        if (p?.id) targetIds.add(p.id);
      }
    }

    if (targetIds.size === 0) {
      return { sent: 0, failed: 0 };
    }

    const { data: subs, error } = await supabaseAdmin
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth")
      .in("user_id", Array.from(targetIds));

    if (error || !subs || subs.length === 0) {
      return { sent: 0, failed: 0 };
    }

    const payload = JSON.stringify({
      title: finalTitle,
      body: finalBody || "New activity recorded on TI2A.",
      url,
      tag: finalTag,
      renotify: false,
      silent: false,
      requireInteraction: false,
    });

    let sent = 0;
    let failed = 0;
    const expired: string[] = [];

    await Promise.all(
      subs.map(async (s: any) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: s.endpoint,
              keys: { p256dh: s.p256dh, auth: s.auth },
            },
            payload
          );
          sent += 1;
        } catch (err: any) {
          failed += 1;
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            expired.push(s.endpoint);
          }
        }
      })
    );

    if (expired.length > 0) {
      await supabaseAdmin
        .from("push_subscriptions")
        .delete()
        .in("endpoint", expired);
    }

    return { sent, failed };
  } catch (err) {
    console.warn("sendPushToCeo error:", err);
    return { sent: 0, failed: 0 };
  }
}
