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
      // Prevent duplicate USER_TIER_UPGRADED notifications for the same user & tier
      const handleToken = profile.username ? `@${profile.username}` : (profile.full_name || "");
      const { data: existingNotifs } = await supabaseAdmin
        .from("contact_inquiries")
        .select("id, message")
        .eq("subject", "USER_TIER_UPGRADED")
        .ilike("message", `%${handleToken}%to ${newTier.toUpperCase()}%`)
        .limit(1);

      const alreadyNotified = Boolean(existingNotifs && existingNotifs.length > 0);

      if (!alreadyNotified && (updatedProf?.badge_tier === newTier || !process.env.SUPABASE_SERVICE_ROLE_KEY)) {
        try {
          await notifyCeo({
            type: "USER_TIER_UPGRADED",
            data: {
              userId,
              fullName: profile.full_name || profile.display_name || profile.username,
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
