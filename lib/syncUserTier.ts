import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { notifyCeo } from "@/lib/notifyCeo";
import { calculateProfileCompletion, getTierRank } from "@/utils/profileCompletion";

export async function syncUserTier(userId: string) {
  if (!userId) return null;

  const [profRes, eduRes, expRes] = await Promise.all([
    supabaseAdmin.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabaseAdmin.from("candidate_education").select("*").eq("user_id", userId),
    supabaseAdmin.from("candidate_experience").select("*").eq("user_id", userId),
  ]);

  const profile = profRes.data;
  if (!profile) return null;

  const educations = eduRes.data || [];
  const experiences = expRes.data || [];

  const comp = calculateProfileCompletion(profile, educations, experiences);
  const oldTier = (profile.badge_tier || "bronze").toLowerCase();
  const newTier = comp.badgeTier;

  if (oldTier !== newTier) {
    await supabaseAdmin
      .from("profiles")
      .update({ badge_tier: newTier })
      .eq("id", userId);

    if (getTierRank(newTier) > getTierRank(oldTier)) {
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

  return { oldTier, newTier, percentage: comp.percentage };
}
