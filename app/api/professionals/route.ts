import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getTierRank } from "@/utils/profileCompletion";
import { normalizeCityName, normalizeProfessions } from "@/utils/locationNormalize";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const viewerId = searchParams.get("viewerId") || "";
    const qParam = (searchParams.get("q") || searchParams.get("search") || "").trim().toLowerCase();

    // Determine viewer's tier rank on the server (0 = guest, 1 = bronze, 2 = silver, 3 = gold, 4 = platinum, 5 = diamond)
    let viewerRank = 0;
    let viewerTier = "guest";
    if (viewerId) {
      const { data: viewer } = await supabaseAdmin
        .from("profiles")
        .select("badge_tier, role")
        .eq("id", viewerId)
        .maybeSingle();

      if (viewer) {
        const role = String(viewer.role || "").toLowerCase();
        if (role === "ceo" || role === "superadmin" || role === "admin") {
          viewerRank = 5;
          viewerTier = "diamond";
        } else {
          viewerTier = (viewer.badge_tier || "bronze").toLowerCase();
          viewerRank = getTierRank(viewerTier);
        }
      }
    }

    let { data: profiles, error } = await supabaseAdmin
      .from("profiles")
      .select(
        "id, username, salutation, full_name, display_name, avatar_url, profession, user_track, highest_qualification, badge_tier, completion_percentage, coa_number, coa_is_active, software_skills, display_profile_publicly, hide_phone, hide_whatsapp, hide_email, hide_coa, phone, whatsapp_number, email, linkedin_url, portfolio_url, instagram_url, facebook_url, twitter_url, created_at"
      )
      .order("created_at", { ascending: false });

    if (error && error.message?.toLowerCase().includes("salutation")) {
      const retry = await supabaseAdmin
        .from("profiles")
        .select(
          "id, username, full_name, display_name, avatar_url, profession, user_track, highest_qualification, badge_tier, completion_percentage, coa_number, coa_is_active, software_skills, display_profile_publicly, hide_phone, hide_whatsapp, hide_email, hide_coa, phone, whatsapp_number, email, linkedin_url, portfolio_url, instagram_url, facebook_url, twitter_url, created_at"
        )
        .order("created_at", { ascending: false });
      profiles = retry.data as any;
      error = retry.error;
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const publicProfiles = (profiles || []).filter(
      (p: any) => p.display_profile_publicly !== false
    );

    // Fetch educations & experiences to derive State, City, and Specialization
    const [{ data: educations }, { data: experiences }] = await Promise.all([
      supabaseAdmin
        .from("profile_educations")
        .select("user_id, city, country, specialization, level"),
      supabaseAdmin
        .from("profile_experiences")
        .select("user_id, city, country"),
    ]);

    const eduByUser: Record<string, any[]> = {};
    (educations || []).forEach((e: any) => {
      if (!eduByUser[e.user_id]) eduByUser[e.user_id] = [];
      eduByUser[e.user_id].push(e);
    });

    const expByUser: Record<string, any[]> = {};
    (experiences || []).forEach((e: any) => {
      if (!expByUser[e.user_id]) expByUser[e.user_id] = [];
      expByUser[e.user_id].push(e);
    });

    const sanitized = publicProfiles.map((p: any) => {
      const userExps = expByUser[p.id] || [];
      const userEdus = eduByUser[p.id] || [];
      const cities = Array.from(
        new Set(
          [...userExps, ...userEdus]
            .map((x) => normalizeCityName(x.city))
            .filter(Boolean)
        )
      );
      const states = Array.from(
        new Set(
          [...userExps, ...userEdus]
            .map((x) => (x.country || "").trim())
            .filter(Boolean)
        )
      );
      const specializations = Array.from(
        new Set(
          userEdus.map((e) => (e.specialization || "").trim()).filter(Boolean)
        )
      );

      // Base card info — Professionals directory prioritizes Full Name (+ Salutation, default Ar.)
      const rawFullName = (p.full_name || p.display_name || p.username || "")
        .trim()
        .replace(/^(ar|dr|prof|er|mr|ms|mrs)\.(?=\S)/i, "$1. ");
      const salutation = (p.salutation || "Ar.").trim();
      const hasSalutationPrefix = /^(?:(?:ar|dr|prof|er|mr|ms|mrs)\.\s*|(?:ar|dr|prof|er|mr|ms|mrs)\s+)/i.test(rawFullName);
      const directoryName =
        salutation && !hasSalutationPrefix ? `${salutation} ${rawFullName}` : rawFullName;

      const base: any = {
        id: p.id,
        username: p.username,
        salutation: salutation || null,
        display_name: directoryName,
        full_name: directoryName,
        badge_tier: (p.badge_tier || "bronze").toLowerCase(),
        completion_percentage: p.completion_percentage || 0,
        coa_registered: Boolean(p.coa_number),
        created_at: p.created_at || null,
      };

      // Guest (rank 0): names + blurred DP
      if (viewerRank === 0) {
        base.avatar_url = p.avatar_url || null;
        return base;
      }

      // Bronze+ (rank >= 1): DP + basic card details
      base.avatar_url = p.avatar_url || null;
      const normProfs = normalizeProfessions(p.profession);
      base.profession = normProfs.length > 0 ? normProfs.join(", ") : p.profession || null;
      base.highest_qualification = p.highest_qualification || null;
      base.software_skills = Array.isArray(p.software_skills) ? p.software_skills : [];
      base.cities = cities;
      base.states = states;
      base.specializations = specializations;

      // Gold+ (rank >= 3): Email & Social/Portfolio links
      if (viewerRank >= 3) {
        base.email = p.hide_email ? null : p.email || null;
        base.linkedin_url = p.linkedin_url || null;
        base.portfolio_url = p.portfolio_url || null;
        base.instagram_url = p.instagram_url || null;
        base.facebook_url = p.facebook_url || null;
        base.twitter_url = p.twitter_url || null;
      }

      // Platinum+ (rank >= 4): COA Number
      if (viewerRank >= 4) {
        base.coa_number = p.hide_coa ? null : p.coa_number || null;
      }

      // Diamond (rank >= 5): Phone & WhatsApp
      if (viewerRank >= 5) {
        base.phone = p.hide_phone ? null : p.phone || null;
        base.whatsapp_number = p.hide_whatsapp ? null : p.whatsapp_number || null;
      }

      return base;
    });

    const filteredProfessionals = qParam
      ? sanitized.filter((p: any) => {
          const tokens = qParam.split(/\s+/).filter(Boolean);
          const hay = [
            p.display_name,
            p.full_name,
            p.username,
            p.profession,
            ...(p.cities || []),
            ...(p.states || []),
            ...(p.software_skills || []),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          return tokens.every((tok) => hay.includes(tok));
        })
      : sanitized;

    return NextResponse.json({
      success: true,
      viewerTier,
      viewerRank,
      professionals: filteredProfessionals,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to load professionals" },
      { status: 500 }
    );
  }
}
