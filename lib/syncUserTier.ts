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
    const { data: updatedProf } = await supabaseAdmin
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
