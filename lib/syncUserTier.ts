import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { notifyCeo } from "@/lib/notifyCeo";
import { calculateProfileCompletion, getTierRank } from "@/utils/profileCompletion";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://bcifyymjfktabtsmocnc.supabase.co";
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y";

export async function syncUserTier(userId: string, accessToken?: string | null) {
  if (!userId) return null;

  const dbClient =
    !process.env.SUPABASE_SERVICE_ROLE_KEY && accessToken
      ? createClient(supabaseUrl, anonKey, {
          global: { headers: { Authorization: `Bearer ${accessToken}` } },
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : supabaseAdmin;

  const [profRes, eduRes, expRes] = await Promise.all([
    dbClient.from("profiles").select("*").eq("id", userId).maybeSingle(),
    dbClient.from("profile_educations").select("*").eq("user_id", userId),
    dbClient.from("profile_experiences").select("*").eq("user_id", userId),
  ]);

  const profile = profRes.data;
  if (!profile) return null;

  const educations = eduRes.data || [];
  const experiences = expRes.data || [];

  const comp = calculateProfileCompletion(profile, educations, experiences);
  const oldTier = (profile.badge_tier || "bronze").toLowerCase();
  const newTier = comp.badgeTier;

  if (oldTier !== newTier) {
    const { data: updatedProf } = await dbClient
      .from("profiles")
      .update({ badge_tier: newTier })
      .eq("id", userId)
      .select("id, badge_tier")
      .maybeSingle();

    if (getTierRank(newTier) > getTierRank(oldTier)) {
      const handleToken = profile.username ? `@${profile.username}` : (profile.full_name || "");
      const displayName = profile.full_name || profile.display_name || profile.username;

      // Same-day IST window (12:00 AM IST -> now)
      const now = new Date();
      const istOffset = 5.5 * 60 * 60 * 1000;
      const istMidnight = new Date(now.getTime() + istOffset);
      istMidnight.setUTCHours(0, 0, 0, 0);
      const todayStartUtc = new Date(istMidnight.getTime() - istOffset).toISOString();

      const { data: todayNotifs } = await supabaseAdmin
        .from("contact_inquiries")
        .select("id, message")
        .eq("subject", "USER_TIER_UPGRADED")
        .ilike("message", `%${handleToken}%`)
        .gte("created_at", todayStartUtc)
        .order("created_at", { ascending: false })
        .limit(1);

      if (todayNotifs && todayNotifs.length > 0) {
        // Update today's existing notification instead of creating a duplicate
        const existingRow = todayNotifs[0];
        const origFromMatch = (existingRow.message || "").match(/moved from ([A-Z]+) to /i);
        const origFromTier = origFromMatch ? origFromMatch[1].toUpperCase() : oldTier.toUpperCase();
        const updatedMsg = `Member tier upgraded: ${displayName} ${profile.username ? `@${profile.username}` : ""} moved from ${origFromTier} to ${newTier.toUpperCase()} (${comp.percentage}%)!`.replace(/\s+/g, " ");
        await supabaseAdmin
          .from("contact_inquiries")
          .update({ message: updatedMsg, is_read: false })
          .eq("id", existingRow.id);
      } else if (updatedProf?.badge_tier === newTier || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
        try {
          await notifyCeo({
            type: "USER_TIER_UPGRADED",
            data: {
              userId,
              fullName: displayName,
              username: profile.username,
              oldTier,
              newTier,
              percentage: comp.percentage,
            },
          });
        } catch (e) {
          console.warn("Tier upgrade notification error (non-fatal):", e);
        }
      }
    }
  }

  return { oldTier, newTier, percentage: comp.percentage };
}
