import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { userId, companyId, companyPayload, jobs } = body;

    if (!userId) {
      return NextResponse.json(
        { error: "Please log in to submit a job." },
        { status: 401 }
      );
    }

    if (!Array.isArray(jobs) || jobs.length === 0 || !jobs[0]?.position) {
      return NextResponse.json(
        { error: "Please add at least one job position." },
        { status: 400 }
      );
    }

    if (!companyPayload?.firm_name?.trim() || !companyPayload?.city?.trim() || !companyPayload?.state?.trim()) {
      return NextResponse.json(
        { error: "Company Name, City, and State are required." },
        { status: 400 }
      );
    }

    // 1. Verify registered user exists in profiles (any tier, including Bronze)
    const { data: userProfile, error: profErr } = await supabaseAdmin
      .from("profiles")
      .select("id, role, username, email, full_name")
      .eq("id", userId)
      .maybeSingle();

    if (profErr || !userProfile) {
      return NextResponse.json(
        { error: "Registered user profile not found. Please log in again." },
        { status: 401 }
      );
    }

    let resolvedCompanyId: string | null = companyId || null;
    let resolvedSlug: string = "";
    let createdNewCompany = false;
    let needsClaim = false;

    // 2. Resolve or create the Company
    if (resolvedCompanyId) {
      const { data: existingComp } = await supabaseAdmin
        .from("companies")
        .select("id, slug, firm_name, created_by, claimed_by, is_claimed")
        .eq("id", resolvedCompanyId)
        .maybeSingle();

      if (existingComp) {
        resolvedSlug = existingComp.slug || "";
        const isOwner = existingComp.created_by === userId || existingComp.claimed_by === userId;
        if (!isOwner) {
          needsClaim = true;
        }
      } else {
        resolvedCompanyId = null;
      }
    }

    if (!resolvedCompanyId) {
      // Check case-insensitive name match in directory first
      const { data: matchedByName } = await supabaseAdmin
        .from("companies")
        .select("id, slug, firm_name, created_by, claimed_by")
        .ilike("firm_name", companyPayload.firm_name.trim())
        .maybeSingle();

      if (matchedByName) {
        resolvedCompanyId = matchedByName.id;
        resolvedSlug = matchedByName.slug || "";
        const isOwner = matchedByName.created_by === userId || matchedByName.claimed_by === userId;
        if (!isOwner) {
          needsClaim = true;
        }
      } else {
        // Create new Company in pending_verification state
        let baseSlug = companyPayload.firm_name
          .toLowerCase()
          .trim()
          .replace(/\s+/g, "-")
          .replace(/[^\w-]+/g, "");
        if (!baseSlug) baseSlug = `studio-${Date.now().toString().slice(-5)}`;

        const newCompRow = {
          ...companyPayload,
          firm_name: companyPayload.firm_name.trim(),
          slug: baseSlug,
          created_by: userId,
          status: "pending_verification",
          is_active: false,
          is_verified: false,
        };

        let insertComp = await supabaseAdmin
          .from("companies")
          .insert([newCompRow])
          .select("id, slug")
          .single();

        if (insertComp.error && insertComp.error.code === "23505") {
          const safeSuffix = companyPayload.city
            ? companyPayload.city.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^\w-]+/g, "")
            : Date.now().toString().slice(-4);
          newCompRow.slug = `${baseSlug}-${safeSuffix}`;
          insertComp = await supabaseAdmin
            .from("companies")
            .insert([newCompRow])
            .select("id, slug")
            .single();
        }

        if (insertComp.error || !insertComp.data) {
          return NextResponse.json(
            { error: insertComp.error?.message || "Failed to register company details." },
            { status: 500 }
          );
        }

        resolvedCompanyId = insertComp.data.id;
        resolvedSlug = insertComp.data.slug || "";
        createdNewCompany = true;
      }
    }

    // 3. Expand multi-location jobs & force status = "pending_review"
    const nowIso = new Date().toISOString();
    const expandedPayloads: any[] = [];

    for (const item of jobs) {
      let locationPairs: Array<{ city: string | null; state: string | null; area: string | null }> = [];
      if (typeof item.city === "string" && (item.city.includes(",") || item.city.includes("/") || item.city.includes("&"))) {
        const cities = item.city.split(/[,/&]+/).map((c: string) => c.trim()).filter(Boolean);
        const states = typeof item.state === "string"
          ? item.state.split(/[,/&]+/).map((s: string) => s.trim()).filter(Boolean)
          : [];
        if (cities.length > 1) {
          locationPairs = cities.map((c: string, idx: number) => ({
            city: c,
            state: states[idx] || states[0] || item.state || companyPayload.state || null,
            area: item.area || companyPayload.neighborhood || null,
          }));
        }
      }

      if (locationPairs.length > 1) {
        for (const loc of locationPairs) {
          expandedPayloads.push({
            ...item,
            id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : undefined,
            firm_name: companyPayload.firm_name.trim(),
            company_id: resolvedCompanyId,
            author_id: userId,
            city: loc.city,
            state: loc.state,
            area: loc.area,
            status: "pending_review",
            posted_date: nowIso,
          });
        }
      } else {
        expandedPayloads.push({
          ...item,
          id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : undefined,
          firm_name: companyPayload.firm_name.trim(),
          company_id: resolvedCompanyId,
          author_id: userId,
          city: item.city || companyPayload.city.trim(),
          state: item.state || companyPayload.state.trim(),
          area: item.area || companyPayload.neighborhood || null,
          status: "pending_review",
          posted_date: nowIso,
        });
      }
    }

    const { data: insertedJobs, error: jobsErr } = await supabaseAdmin
      .from("jobs")
      .insert(expandedPayloads)
      .select("id, position, firm_name, status");

    if (jobsErr) {
      return NextResponse.json(
        { error: jobsErr.message || "Failed to submit job positions." },
        { status: 500 }
      );
    }

    // Notify CEO / Admin of new pending submission
    try {
      await supabaseAdmin.from("contact_inquiries").insert([
        {
          name: userProfile.full_name || userProfile.username || "Registered User",
          email: userProfile.email || companyPayload.email || "",
          subject: "NEW_USER_JOB_SUBMISSION",
          message: `User submitted ${insertedJobs?.length || 1} job(s) for "${companyPayload.firm_name}" (${createdNewCompany ? "New Company - Pending Verification" : needsClaim ? "Existing Company - Needs Claim" : "Owned Company"}).`,
          is_read: false,
        },
      ]);
    } catch (e) {}

    return NextResponse.json({
      success: true,
      companyId: resolvedCompanyId,
      companySlug: resolvedSlug,
      companyName: companyPayload.firm_name.trim(),
      createdNewCompany,
      needsClaim,
      jobsCount: insertedJobs?.length || 1,
      jobs: insertedJobs,
    });
  } catch (err: any) {
    console.error("Error in /api/jobs/submit-user:", err);
    return NextResponse.json(
      { error: err.message || "Internal server error." },
      { status: 500 }
    );
  }
}
