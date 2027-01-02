import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAdminRequest } from "@/lib/adminAuth";

const CONFIG_ROW_ID = "social_automation_config";

export interface SocialAutomationSwitches {
  instagram_story: boolean;
  instagram: boolean;
  carousel_autopilot: boolean;
  facebook: boolean;
  telegram: boolean;
  x: boolean;
  linkedin: boolean;
}

export const DEFAULT_SWITCHES: SocialAutomationSwitches = {
  instagram_story: true,
  instagram: false,
  carousel_autopilot: false,
  facebook: true,
  telegram: true,
  x: true,
  linkedin: true,
};

export async function loadSocialSwitches(): Promise<SocialAutomationSwitches> {
  try {
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("about_us")
      .eq("id", CONFIG_ROW_ID)
      .maybeSingle();

    if (data?.about_us) {
      const parsed = JSON.parse(data.about_us);
      return {
        ...DEFAULT_SWITCHES,
        ...parsed,
      };
    }
  } catch {}
  return { ...DEFAULT_SWITCHES };
}

export async function GET(req: Request) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const switches = await loadSocialSwitches();

  const connections = [
    {
      id: "facebook",
      name: "Facebook Page",
      configured: Boolean(process.env.FACEBOOK_PAGE_ID && process.env.FACEBOOK_ACCESS_TOKEN),
      detail: process.env.FACEBOOK_PAGE_ID && process.env.FACEBOOK_ACCESS_TOKEN ? "Configured" : "Missing Credentials",
    },
    {
      id: "instagram",
      name: "Instagram Professional",
      configured: Boolean(process.env.INSTAGRAM_ACCOUNT_ID && process.env.FACEBOOK_ACCESS_TOKEN),
      detail: process.env.INSTAGRAM_ACCOUNT_ID && process.env.FACEBOOK_ACCESS_TOKEN ? "Configured" : "Missing Credentials",
    },
    {
      id: "telegram",
      name: "Telegram Channels (Main + 4 States)",
      configured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
      detail: process.env.TELEGRAM_BOT_TOKEN ? "Configured" : "Missing TELEGRAM_BOT_TOKEN",
    },
    {
      id: "x",
      name: "X / Twitter",
      configured: Boolean(process.env.TWITTER_API_KEY && process.env.TWITTER_ACCESS_TOKEN),
      detail: process.env.TWITTER_API_KEY && process.env.TWITTER_ACCESS_TOKEN ? "Configured" : "Missing Credentials",
    },
    {
      id: "linkedin",
      name: "LinkedIn Page",
      configured: Boolean(
        process.env.LINKEDIN_WEBHOOK_URL ||
          ((process.env.LINKEDIN_ORGANIZATION_URN || process.env.LINKEDIN_PERSON_URN) && process.env.LINKEDIN_ACCESS_TOKEN)
      ),
      detail: process.env.LINKEDIN_WEBHOOK_URL
        ? "Configured via Webhook"
        : (process.env.LINKEDIN_ORGANIZATION_URN || process.env.LINKEDIN_PERSON_URN) && process.env.LINKEDIN_ACCESS_TOKEN
          ? "Configured via API"
          : "Missing Credentials / LINKEDIN_WEBHOOK_URL",
    },
  ];

  return NextResponse.json({ success: true, switches, connections });
}

export async function POST(req: Request) {
  try {
    const auth = await verifyAdminRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const body = await req.json();
    const current = await loadSocialSwitches();

    const updated: SocialAutomationSwitches = {
      ...current,
      ...(typeof body.instagram_story === "boolean" ? { instagram_story: body.instagram_story } : {}),
      ...(typeof body.instagram === "boolean" ? { instagram: body.instagram } : {}),
      ...(typeof body.carousel_autopilot === "boolean" ? { carousel_autopilot: body.carousel_autopilot } : {}),
      ...(typeof body.facebook === "boolean" ? { facebook: body.facebook } : {}),
      ...(typeof body.telegram === "boolean" ? { telegram: body.telegram } : {}),
      ...(typeof body.x === "boolean" ? { x: body.x } : {}),
      ...(typeof body.linkedin === "boolean" ? { linkedin: body.linkedin } : {}),
    };

    const { error } = await supabaseAdmin.from("site_settings").upsert(
      {
        id: CONFIG_ROW_ID,
        about_us: JSON.stringify(updated),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    // Keep instagram_carousel_state.single_feed_enabled in sync if instagram switch changed
    if (typeof body.instagram === "boolean") {
      try {
        const { data: carRow } = await supabaseAdmin
          .from("site_settings")
          .select("about_us")
          .eq("id", "instagram_carousel_state")
          .maybeSingle();
        const carState = carRow?.about_us ? JSON.parse(carRow.about_us) : {};
        carState.single_feed_enabled = body.instagram;
        await supabaseAdmin.from("site_settings").upsert(
          {
            id: "instagram_carousel_state",
            about_us: JSON.stringify(carState),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );
      } catch {}
    }

    return NextResponse.json({ success: true, switches: updated });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || "Failed to save" }, { status: 500 });
  }
}
