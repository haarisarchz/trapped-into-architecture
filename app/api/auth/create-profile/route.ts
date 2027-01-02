import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      userId,
      email,
      username,
      fullName,
      displayName,
      phone,
      profession,
      role,
      avatarUrl,
      isEmailVerified,
    } = body;

    if (!userId || !email) {
      return NextResponse.json(
        { error: "User ID and email are required." },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username ? username.trim().toLowerCase() : cleanEmail.split("@")[0];
    const cleanPhone = phone ? String(phone).trim() : null;

    // Duplicate prevention: ensure email, username, and phone do not belong to another account
    const { data: existingEmail } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .ilike("email", cleanEmail)
      .neq("id", userId)
      .limit(1)
      .maybeSingle();

    if (existingEmail) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please log in instead." },
        { status: 409 }
      );
    }

    const { data: existingUsername } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .ilike("username", cleanUsername)
      .neq("id", userId)
      .limit(1)
      .maybeSingle();

    if (existingUsername) {
      return NextResponse.json(
        { error: "This username is already taken. Please choose another." },
        { status: 409 }
      );
    }

    if (cleanPhone) {
      const { data: existingPhone } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("phone", cleanPhone)
        .neq("id", userId)
        .limit(1)
        .maybeSingle();

      if (existingPhone) {
        return NextResponse.json(
          { error: "An account with this phone number already exists. Please log in instead." },
          { status: 409 }
        );
      }
    }

    const profilePayload: Record<string, any> = {
      id: userId,
      email: cleanEmail,
      username: cleanUsername,
      full_name: fullName || displayName || cleanEmail.split("@")[0],
      display_name: displayName || fullName || cleanEmail.split("@")[0],
      phone: cleanPhone,
      profession: profession || "Architecture Student",
      role: role || "user",
    };

    if (avatarUrl) {
      profilePayload.avatar_url = avatarUrl;
    }
    if (typeof isEmailVerified === "boolean") {
      profilePayload.is_email_verified = isEmailVerified;
    }

    const { data: profile, error } = await supabaseAdmin
      .from("profiles")
      .upsert(profilePayload, { onConflict: "id" })
      .select()
      .single();

    if (error) {
      console.error("Backend create-profile error:", error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, profile });
  } catch (err: any) {
    console.error("Route error in create-profile:", err);
    return NextResponse.json(
      { error: err.message || "Failed to create profile." },
      { status: 500 }
    );
  }
}
