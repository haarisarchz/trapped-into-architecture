import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");
    const deviceId = searchParams.get("deviceId");

    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from("user_sessions")
      .select("id, user_id, device_id, device_name, browser, os, device_type, is_revoked, last_active_at, created_at")
      .eq("user_id", userId)
      .eq("is_revoked", false)
      .order("last_active_at", { ascending: false });

    if (error) {
      // Gracefully handle table not created yet
      if (error.message?.includes("user_sessions")) {
        return NextResponse.json({ success: true, sessions: [], tableMissing: true });
      }
      throw error;
    }

    let currentRevoked = false;
    if (deviceId) {
      const { data: currRow } = await supabaseAdmin
        .from("user_sessions")
        .select("is_revoked")
        .eq("user_id", userId)
        .eq("device_id", deviceId)
        .maybeSingle();
      if (currRow?.is_revoked) {
        currentRevoked = true;
      }
    }

    return NextResponse.json({
      success: true,
      sessions: data || [],
      currentRevoked,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to load sessions" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, userId, deviceId, deviceName, browser, os, deviceType, currentDeviceId } = body;

    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    // 1. Register on login (forceActivate: clears any prior revocation for this device)
    if (action === "login" || action === "heartbeat") {
      if (!deviceId) {
        return NextResponse.json({ error: "deviceId is required" }, { status: 400 });
      }

      if (action === "heartbeat") {
        // Check if this device was remotely revoked first
        const { data: existing } = await supabaseAdmin
          .from("user_sessions")
          .select("is_revoked")
          .eq("user_id", userId)
          .eq("device_id", deviceId)
          .maybeSingle();

        if (existing?.is_revoked) {
          return NextResponse.json({ success: true, revoked: true });
        }
      }

      const { error } = await supabaseAdmin
        .from("user_sessions")
        .upsert(
          {
            user_id: userId,
            device_id: deviceId,
            device_name: deviceName || "Web Browser",
            browser: browser || null,
            os: os || null,
            device_type: deviceType || "desktop",
            is_revoked: false,
            last_active_at: new Date().toISOString(),
          },
          { onConflict: "user_id,device_id" }
        );

      if (error && !error.message?.includes("user_sessions")) {
        throw error;
      }

      return NextResponse.json({ success: true, revoked: false });
    }

    // 2. Revoke a single device by deviceId
    if (action === "revoke") {
      if (!deviceId) {
        return NextResponse.json({ error: "deviceId is required" }, { status: 400 });
      }

      const { error } = await supabaseAdmin
        .from("user_sessions")
        .update({ is_revoked: true })
        .eq("user_id", userId)
        .eq("device_id", deviceId);

      if (error) throw error;

      return NextResponse.json({ success: true, message: "Device logged out." });
    }

    // 3. Revoke all other devices except currentDeviceId
    if (action === "revoke_others") {
      let query = supabaseAdmin
        .from("user_sessions")
        .update({ is_revoked: true })
        .eq("user_id", userId);

      if (currentDeviceId) {
        query = query.neq("device_id", currentDeviceId);
      }

      const { error } = await query;
      if (error) throw error;

      return NextResponse.json({ success: true, message: "All other devices logged out." });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Session action failed" }, { status: 500 });
  }
}
