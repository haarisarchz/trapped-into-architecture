import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { appendUtm } from "@/utils/utm";
import { verifyAdminRequest } from "@/lib/adminAuth";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.trappedintoarchitecture.com";

export async function GET(req: Request) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    // 1. Fetch already notified or unavailable firms from contact_inquiries
    const { data: notifiedRecords } = await supabase
      .from("contact_inquiries")
      .select("name, email, subject")
      .in("subject", ["WHATSAPP_STUDIO_INVITE_SENT", "WHATSAPP_NUMBER_UNAVAILABLE"]);

    const notifiedNames = new Set(
      (notifiedRecords || []).map((r) => (r.name || "").trim().toLowerCase())
    );

    // 2. Fetch all unclaimed companies
    const { data: companies, error: compErr } = await supabase
      .from("companies")
      .select("id, firm_name, phone, whatsapp, slug, city, state, logo_url, is_claimed")
      .order("firm_name", { ascending: true });

    if (compErr) {
      return NextResponse.json({ error: compErr.message }, { status: 500 });
    }

    // 3. Fallback: extract mobile numbers from jobs description/links if company profile is missing phone
    const { data: jobsWithDesc } = await supabase
      .from("jobs")
      .select("firm_name, job_description, apply_link")
      .not("job_description", "is", null);

    const jobPhoneMap = new Map<string, string>();
    const phoneRegex = /(?:\+?91[\s.-]?)?([6-9]\d{9})/g;

    (jobsWithDesc || []).forEach((j) => {
      const text = `${j.job_description || ""} ${j.apply_link || ""}`;
      let match;
      while ((match = phoneRegex.exec(text)) !== null) {
        const key = (j.firm_name || "").trim().toLowerCase();
        if (key && !jobPhoneMap.has(key)) {
          jobPhoneMap.set(key, match[1]);
        }
      }
    });

    const allWithPhone = (companies || [])
      .map((c) => {
        let phone = c.whatsapp || c.phone || "";
        if (!phone) {
          const fallback = jobPhoneMap.get((c.firm_name || "").trim().toLowerCase());
          if (fallback) phone = fallback;
        }
        return { ...c, effectivePhone: phone };
      })
      .filter((c) => {
        const raw = (c.effectivePhone || "").replace(/\D/g, "");
        return raw.length >= 10 && !c.is_claimed;
      });

    const pending = allWithPhone.filter((c) => {
      const key = (c.firm_name || "").trim().toLowerCase();
      return !notifiedNames.has(key);
    });

    const nextBatch = pending.slice(0, 15).map((c) => {
      const raw = (c.effectivePhone || "").replace(/\D/g, "");
      const fullPhone = raw.length === 10 ? `91${raw}` : raw;
      const slug = c.slug || c.firm_name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const claimUrl = appendUtm(`${siteUrl}/companies/${slug}?claim=true`, "whatsapp", "outreach", "whatsapp_outreach");
      const inviteText = `Hi *${c.firm_name}* team 👋\n\nYour studio listing is live on *Trapped Into Architecture (Ti2A)* — _India's architecture careers & studio directory_ 🏛️\n\n✨ *Claim your studio (free, 30 sec)* to manage vacancies, showcase projects & hire verified architects:\n👉 ${claimUrl}\n\n_(Reply *CLAIM* if you'd like our team to help set it up!)_`;

      return {
        id: c.id,
        firmName: c.firm_name,
        rawPhone: c.effectivePhone,
        fullPhone,
        slug,
        claimUrl,
        city: c.city,
        state: c.state,
        logoUrl: c.logo_url,
        inviteText,
        waUrl: `https://wa.me/${fullPhone}?text=${encodeURIComponent(inviteText)}`,
      };
    });

    return NextResponse.json({
      success: true,
      stats: {
        totalWithWhatsApp: allWithPhone.length,
        alreadyNotifiedCount: allWithPhone.length - pending.length,
        pendingCount: pending.length,
        batchSize: nextBatch.length,
      },
      nextBatch,
    });
  } catch (err: any) {
    console.error("WhatsApp outreach GET error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await req.json();
    const { action, companyId, firmName, phone, slug, logId, newPhone } = body;

    // 1. MARK WHATSAPP NUMBER AS UNAVAILABLE (Remove from Dispatched History & exclude from Queue)
    if (action === "mark_unavailable") {
      if (!firmName) {
        return NextResponse.json({ error: "firmName is required." }, { status: 400 });
      }
      if (logId) {
        await supabase.from("contact_inquiries").delete().eq("id", logId);
      } else {
        await supabase
          .from("contact_inquiries")
          .delete()
          .eq("subject", "WHATSAPP_STUDIO_INVITE_SENT")
          .ilike("name", firmName.trim());
      }

      const raw = String(phone || "").replace("@whatsapp", "").replace(/\D/g, "");
      const cleanPhone = raw.length === 10 ? `91${raw}` : raw;

      await supabase.from("contact_inquiries").insert([
        {
          name: firmName,
          email: cleanPhone ? `${cleanPhone}@whatsapp` : "unavailable@whatsapp",
          subject: "WHATSAPP_NUMBER_UNAVAILABLE",
          message: `Marked as not available on WhatsApp (${cleanPhone || "no number"}).`,
          is_read: true,
        },
      ]);

      return NextResponse.json({
        success: true,
        message: `${firmName} marked as Not on WhatsApp.`,
      });
    }

    // 2. EDIT / CORRECT WHATSAPP NUMBER (supports comma-separated numbers)
    if (action === "update_number") {
      if (!firmName || !newPhone) {
        return NextResponse.json({ error: "firmName and newPhone are required." }, { status: 400 });
      }

      const parts = String(newPhone)
        .split(/[,/;\n|]+/)
        .map((p) => p.replace(/\D/g, ""))
        .map((d) => (d.length === 10 ? `91${d}` : d.startsWith("0") && d.length === 11 ? `91${d.slice(1)}` : d))
        .filter((d) => d.length >= 10);

      if (parts.length === 0) {
        return NextResponse.json({ error: "Please enter a valid 10+ digit WhatsApp number." }, { status: 400 });
      }
      const cleanPhone = parts[0];
      const savedValue = parts.join(", ");

      // Update company whatsapp column if company exists
      await supabase
        .from("companies")
        .update({ whatsapp: savedValue })
        .ilike("firm_name", firmName.trim());

      // Update the dispatched log if logId provided
      const firmSlug = slug || firmName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const updatedMsg = `WhatsApp claim invite dispatched to ${firmName} (+${cleanPhone}). Claim URL: ${siteUrl}/companies/${firmSlug}`;
      if (logId) {
        await supabase
          .from("contact_inquiries")
          .update({
            email: `${cleanPhone}@whatsapp`,
            message: updatedMsg,
          })
          .eq("id", logId);
      }

      return NextResponse.json({
        success: true,
        cleanPhone,
        updatedEmail: `${cleanPhone}@whatsapp`,
        updatedMessage: updatedMsg,
        message: `Updated WhatsApp number for ${firmName} to +${cleanPhone}.`,
      });
    }

    // 3. DEFAULT: LOG WHATSAPP DISPATCH
    if (!firmName || !phone) {
      return NextResponse.json({ error: "firmName and phone are required." }, { status: 400 });
    }

    const raw = String(phone).replace(/\D/g, "");
    const cleanPhone = raw.length === 10 ? `91${raw}` : raw;

    // Log in contact_inquiries so it is tracked and never queued again
    const { error: insertErr } = await supabase.from("contact_inquiries").insert([
      {
        name: firmName,
        email: `${cleanPhone}@whatsapp`,
        subject: "WHATSAPP_STUDIO_INVITE_SENT",
        message: `WhatsApp claim invite dispatched to ${firmName} (+${cleanPhone}). Claim URL: ${siteUrl}/companies/${slug || ""}`,
        is_read: true,
      },
    ]);

    if (insertErr) {
      console.warn("Could not insert contact inquiry for WhatsApp dispatch:", insertErr.message);
    }

    return NextResponse.json({
      success: true,
      message: `Studio ${firmName} marked as notified on WhatsApp.`,
    });
  } catch (err: any) {
    console.error("WhatsApp outreach POST error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
