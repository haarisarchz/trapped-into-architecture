import { NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { notifyCeo } from "@/lib/notifyCeo";
import { syncUserTier } from "@/lib/syncUserTier";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.trappedintoarchitecture.com";
const REQ_SUBJECT = "PHONE_VERIFICATION_REQUEST";

function getDbClientForRequest(req: Request) {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return supabaseAdmin;
  }
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://bcifyymjfktabtsmocnc.supabase.co";
    const anonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y";
    return createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return supabaseAdmin;
}

function parseReqPayload(msg?: string | null) {
  if (!msg) return null;
  try {
    return JSON.parse(msg);
  } catch {
    return null;
  }
}

export async function GET() {
  try {
    // 1. Fetch pending PHONE_VERIFICATION_REQUEST logs
    const { data: reqRows } = await supabaseAdmin
      .from("contact_inquiries")
      .select("id, name, email, phone, message, is_read, created_at")
      .eq("subject", REQ_SUBJECT)
      .eq("is_read", false)
      .order("created_at", { ascending: false })
      .limit(100);

    const requestByUserId = new Map<string, any>();
    for (const r of reqRows || []) {
      const parsed = parseReqPayload(r.message);
      if (parsed?.userId && !requestByUserId.has(parsed.userId)) {
        requestByUserId.set(parsed.userId, {
          requestId: r.id,
          token: parsed.token,
          expiresAt: parsed.expiresAt,
          requestedAt: r.created_at,
          phone: parsed.phone || r.phone,
        });
      }
    }

    // 2. Fetch unverified profiles that have a phone number
    const { data: unverifiedProfiles, error: profErr } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name, username, email, phone, whatsapp_number, phone_verified, updated_at, created_at")
      .not("phone", "is", null)
      .neq("phone", "")
      .order("updated_at", { ascending: false })
      .limit(100);

    if (profErr) throw profErr;

    const pending = (unverifiedProfiles || [])
      .filter((p: any) => !p.phone_verified)
      .map((p: any) => {
        const reqInfo = requestByUserId.get(p.id);
        return {
          id: p.id,
          full_name: p.full_name,
          username: p.username,
          email: p.email,
          phone: reqInfo?.phone || p.phone || p.whatsapp_number,
          requestedExplicitly: Boolean(reqInfo),
          requestedAt: reqInfo?.requestedAt || null,
          verifyUrl: reqInfo?.token ? `${SITE_URL}/verify-phone?token=${reqInfo.token}` : null,
          updated_at: p.updated_at || p.created_at,
        };
      })
      // Put explicit requests first
      .sort((a: any, b: any) => {
        if (a.requestedExplicitly !== b.requestedExplicitly) {
          return a.requestedExplicitly ? -1 : 1;
        }
        return new Date(b.requestedAt || b.updated_at).getTime() - new Date(a.requestedAt || a.updated_at).getTime();
      });

    return NextResponse.json({ success: true, pending });
  } catch (err: any) {
    console.error("GET /api/auth/phone-verification error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch pending phone verifications" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = body.action || "request";

    // =========================================================================
    // 1. CREATE / REFRESH VERIFICATION REQUEST (NO TOKEN EXPOSED TO USER)
    // =========================================================================
    if (action === "request") {
      const { userId, phone, field, fullName, username, email, isAdminRequest } = body;
      const cleanPhone = (phone || "").trim();
      const targetField = field === "whatsapp_number" ? "whatsapp_number" : "phone";

      if (!userId || !cleanPhone) {
        return NextResponse.json({ error: "User ID and phone number are required." }, { status: 400 });
      }

      // Check if an active unread request already exists for this user & phone
      const { data: existingRows } = await supabaseAdmin
        .from("contact_inquiries")
        .select("id, phone, message, created_at")
        .eq("subject", REQ_SUBJECT)
        .eq("is_read", false)
        .order("created_at", { ascending: false })
        .limit(50);

      let existingMatch: any = null;
      for (const r of existingRows || []) {
        const parsed = parseReqPayload(r.message);
        if (
          parsed?.userId === userId &&
          parsed?.phone === cleanPhone &&
          parsed?.expiresAt &&
          new Date(parsed.expiresAt).getTime() > Date.now()
        ) {
          existingMatch = { id: r.id, token: parsed.token };
          break;
        }
      }

      let token = existingMatch?.token;
      if (!token) {
        token = crypto.randomBytes(18).toString("hex");
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

        await supabaseAdmin.from("contact_inquiries").insert([
          {
            name: fullName || username || "Architect",
            email: email || "",
            phone: cleanPhone,
            subject: REQ_SUBJECT,
            message: JSON.stringify({
              userId,
              phone: cleanPhone,
              field: targetField,
              username: username || null,
              token,
              expiresAt,
            }),
            is_read: false,
          },
        ]);

        // Notify CEO via email alert when a user initiates verification
        if (!isAdminRequest) {
          try {
            await notifyCeo({
              type: "PHONE_VERIFICATION_REQUEST",
              data: {
                userId,
                fullName: fullName || username || "Architect",
                username,
                email,
                phone: cleanPhone,
              },
            });
          } catch (notifyErr) {
            console.warn("notifyCeo phone verification alert failed:", notifyErr);
          }
        }
      }

      return NextResponse.json({
        success: true,
        message: "Phone verification request registered.",
        // Only return the secret link when explicitly requested from the Admin panel
        verifyUrl: isAdminRequest ? `${SITE_URL}/verify-phone?token=${token}` : undefined,
      });
    }

    // =========================================================================
    // 2A. INSPECT TOKEN (CHECK IF VALID WITHOUT VERIFYING YET)
    // =========================================================================
    if (action === "inspect-token") {
      const token = (body.token || "").trim();
      if (!token) {
        return NextResponse.json({ error: "Verification token is missing." }, { status: 400 });
      }

      const { data: reqRows } = await supabaseAdmin
        .from("contact_inquiries")
        .select("id, name, email, phone, message, is_read")
        .eq("subject", REQ_SUBJECT)
        .order("created_at", { ascending: false })
        .limit(150);

      let matchedPayload: any = null;
      let matchedRow: any = null;

      for (const r of reqRows || []) {
        const parsed = parseReqPayload(r.message);
        if (parsed?.token === token) {
          matchedRow = r;
          matchedPayload = parsed;
          break;
        }
      }

      if (!matchedRow || !matchedPayload?.userId) {
        return NextResponse.json({ error: "Invalid or expired verification link." }, { status: 404 });
      }

      if (matchedPayload.expiresAt && Date.now() > new Date(matchedPayload.expiresAt).getTime()) {
        return NextResponse.json({ error: "This verification link has expired. Please request a new one from your profile." }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        userId: matchedPayload.userId,
        phone: matchedPayload.phone || matchedRow.phone,
        username: matchedPayload.username || matchedRow.name,
        alreadyUsed: Boolean(matchedRow.is_read),
      });
    }

    // =========================================================================
    // 2B. VERIFY VIA SECRET LINK TOKEN (TRUE 1-CLICK WHATSAPP LINK)
    // =========================================================================
    if (action === "verify-token") {
      const token = (body.token || "").trim();
      const loggedInUserId = (body.loggedInUserId || "").trim();
      if (!token) {
        return NextResponse.json({ error: "Verification token is missing." }, { status: 400 });
      }

      const { data: reqRows } = await supabaseAdmin
        .from("contact_inquiries")
        .select("id, name, email, phone, message, is_read")
        .eq("subject", REQ_SUBJECT)
        .order("created_at", { ascending: false })
        .limit(150);

      let matchedRow: any = null;
      let matchedPayload: any = null;

      for (const r of reqRows || []) {
        const parsed = parseReqPayload(r.message);
        if (parsed?.token === token) {
          matchedRow = r;
          matchedPayload = parsed;
          break;
        }
      }

      if (!matchedRow || !matchedPayload?.userId) {
        return NextResponse.json({ error: "Invalid or expired verification link." }, { status: 404 });
      }

      if (loggedInUserId && matchedPayload.userId !== loggedInUserId) {
        return NextResponse.json(
          { error: "This verification link belongs to a different account. Please log in to the account that requested verification." },
          { status: 403 }
        );
      }

      if (matchedPayload.expiresAt && Date.now() > new Date(matchedPayload.expiresAt).getTime()) {
        return NextResponse.json({ error: "This verification link has expired. Please request a new one from your profile." }, { status: 400 });
      }

      const dbClient = getDbClientForRequest(req);
      const targetPhone = matchedPayload.phone || matchedRow.phone;
      const targetField = matchedPayload.field === "whatsapp_number" ? "whatsapp_number" : "phone";

      const { data: existingProf } = await dbClient
        .from("profiles")
        .select("phone, whatsapp_number, whatsapp_same_as_phone")
        .eq("id", matchedPayload.userId)
        .maybeSingle();

      const sameNumber =
        existingProf?.whatsapp_same_as_phone !== false ||
        !existingProf?.whatsapp_number ||
        String(existingProf?.phone || "").trim() === String(existingProf?.whatsapp_number || "").trim() ||
        String(targetPhone || "").trim() === String(existingProf?.phone || "").trim() &&
        String(targetPhone || "").trim() === String(existingProf?.whatsapp_number || "").trim();

      const updateFields: Record<string, any> = {};
      if (targetField === "whatsapp_number") {
        updateFields.whatsapp_number = targetPhone;
        updateFields.whatsapp_verified = true;
        if (sameNumber) updateFields.phone_verified = true;
      } else {
        updateFields.phone = targetPhone;
        updateFields.phone_verified = true;
        if (sameNumber) updateFields.whatsapp_verified = true;
      }

      let { data: profile, error: updateErr } = await dbClient
        .from("profiles")
        .update(updateFields)
        .eq("id", matchedPayload.userId)
        .select("id, full_name, username, email, phone, whatsapp_number, phone_verified, whatsapp_verified")
        .maybeSingle();

      // Fallback if whatsapp_verified column hasn't been added yet
      if (updateErr && (updateErr.message || "").includes("whatsapp_verified")) {
        const fallbackFields: Record<string, any> = {
          phone_verified: true,
          ...(targetField === "whatsapp_number" ? { whatsapp_number: targetPhone } : { phone: targetPhone }),
        };
        const fbRes = await dbClient
          .from("profiles")
          .update(fallbackFields)
          .eq("id", matchedPayload.userId)
          .select("id, full_name, username, email, phone, whatsapp_number, phone_verified")
          .maybeSingle();
        profile = fbRes.data as any;
        updateErr = fbRes.error;
      }

      // If direct RLS update yielded 0 rows (e.g. unauthenticated WhatsApp in-app browser without SERVICE_ROLE_KEY),
      // try SECURITY DEFINER Postgres RPC if installed
      if (!updateErr && !profile) {
        try {
          const { data: rpcData, error: rpcErr } = await supabaseAdmin.rpc("verify_user_phone_by_token", {
            p_token: token,
          });
          if (!rpcErr && rpcData) {
            const rpcRow = Array.isArray(rpcData) ? rpcData[0] : rpcData;
            if (rpcRow?.phone_verified) {
              profile = rpcRow;
            }
          }
        } catch {}
      }

      if (updateErr) throw updateErr;

      if (!profile || !profile.phone_verified) {
        return NextResponse.json(
          {
            needsLoginFallback: !loggedInUserId,
            error:
              "Please log in to your Trapped Into Architecture account to complete verification.",
          },
          { status: 403 }
        );
      }

      // Mark all pending request(s) for this user as read/completed
      const { data: userReqs } = await supabaseAdmin
        .from("contact_inquiries")
        .select("id, message")
        .eq("subject", REQ_SUBJECT)
        .eq("is_read", false);

      for (const r of userReqs || []) {
        const parsed = parseReqPayload(r.message);
        if (parsed?.userId === matchedPayload.userId) {
          await supabaseAdmin.from("contact_inquiries").update({ is_read: true }).eq("id", r.id);
        }
      }
      await supabaseAdmin
        .from("contact_inquiries")
        .update({ is_read: true })
        .eq("id", matchedRow.id);

      // Notify CEO (non-blocking)
      notifyCeo({
        type: "USER_PHONE_VERIFIED",
        data: {
          userId: matchedPayload.userId,
          fullName: profile?.full_name || matchedRow.name || "Architect",
          username: profile?.username || matchedPayload.username,
          email: profile?.email || matchedRow.email || "",
          phone: targetPhone,
        },
      }).catch(() => {});

      syncUserTier(matchedPayload.userId).catch(() => {});

      return NextResponse.json({
        success: true,
        userId: matchedPayload.userId,
        phone: targetPhone,
        message: "Your WhatsApp / phone number has been verified! (+5% profile score)",
      });
    }

    // =========================================================================
    // 3. ADMIN 1-CLICK VERIFY
    // =========================================================================
    if (action === "admin-verify") {
      const { userId, phone, skipProfileUpdate } = body;
      if (!userId) {
        return NextResponse.json({ error: "User ID is required." }, { status: 400 });
      }

      const dbClient = getDbClientForRequest(req);
      let profile: any = null;

      if (skipProfileUpdate) {
        const { data: existingProf } = await dbClient
          .from("profiles")
          .select("id, full_name, username, email, phone, phone_verified")
          .eq("id", userId)
          .maybeSingle();
        profile = existingProf;
      } else {
        const updatePayload: any = {
          phone_verified: true,
        };
        if (phone && phone.trim()) {
          updatePayload.phone = phone.trim();
        }

        const { data: updatedProf, error: updateErr } = await dbClient
          .from("profiles")
          .update(updatePayload)
          .eq("id", userId)
          .select("id, full_name, username, email, phone, phone_verified")
          .maybeSingle();

        if (updateErr) throw updateErr;
        profile = updatedProf;
      }

      if (!profile || !profile.phone_verified) {
        return NextResponse.json(
          {
            error:
              "Database RLS blocked updating this user's phone_verified status. Add SUPABASE_SERVICE_ROLE_KEY to Vercel or allow CEO/SuperAdmin updates on profiles.",
          },
          { status: 500 }
        );
      }

      // Mark any pending PHONE_VERIFICATION_REQUEST rows for this user as read
      const { data: reqRows } = await supabaseAdmin
        .from("contact_inquiries")
        .select("id, message")
        .eq("subject", REQ_SUBJECT)
        .eq("is_read", false);

      for (const r of reqRows || []) {
        const parsed = parseReqPayload(r.message);
        if (parsed?.userId === userId) {
          await supabaseAdmin.from("contact_inquiries").update({ is_read: true }).eq("id", r.id);
        }
      }

      notifyCeo({
        type: "USER_PHONE_VERIFIED",
        data: {
          userId,
          fullName: profile?.full_name || profile?.username || "Architect",
          username: profile?.username,
          email: profile?.email || "",
          phone: profile?.phone || phone || "",
        },
      }).catch(() => {});

      syncUserTier(userId).catch(() => {});

      return NextResponse.json({
        success: true,
        profile,
        message: "Phone verified successfully.",
      });
    }

    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  } catch (err: any) {
    console.error("POST /api/auth/phone-verification error:", err);
    return NextResponse.json({ error: err.message || "Phone verification failed" }, { status: 500 });
  }
}
