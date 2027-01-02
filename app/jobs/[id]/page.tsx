// @ts-nocheck
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { supabase } from "@/lib/supabase";
import { formatDate } from "@/utils/formatDate";
import Link from "next/link";
import { Bookmark, BookmarkCheck, ChevronLeft } from "lucide-react";
import { generateJobUrl, decodeUuid, generateCompanySlug } from "@/utils/jobUrl";
import ShareButtons from "@/components/ShareButtons";
import SaveButton from "@/components/SaveButton";
import JobContactLinks from "@/components/JobContactLinks";
import JobApplyAction from "@/components/JobApplyAction";
import FortnightlyBriefingBanner from "@/components/FortnightlyBriefingBanner";
import { generateJobPostingSchema, generateJobBreadcrumbs } from "@/utils/seoJobPosting";
import { formatSalary, formatExperience } from "@/utils/formatJobDetails";
import FeaturedBadge from "@/components/FeaturedBadge";
import { isActiveFeatured } from "@/utils/featured";
import EntityViewTracker from "@/components/EntityViewTracker";
import { ViewCountBadge } from "@/components/ViewCountBadge";

import { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id: rawId } = await params;
  let id = rawId;
  const uuidMatch = rawId.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  if (uuidMatch) {
    id = uuidMatch[0];
  } else if (rawId.length === 22 && !rawId.includes("-")) {
    const decoded = decodeUuid(rawId);
    if (decoded) id = decoded;
  }
  const { data: job } = await supabase.from("jobs").select("*").eq("id", id).single();
  
  if (!job) {
    return { title: "Job Not Found" };
  }
  
  const jobUrl = `https://trappedintoarchitecture.com${generateJobUrl(job)}`;
  const title = `${job.position} in ${job.city || "India"} at ${job.firm_name} | Trapped Into Architecture`;
  const expString = formatExperience(job.experience) || "Freshers / Experienced";
  const description = `${job.firm_name} is hiring ${job.position} in ${[job.area, job.city, job.state].filter(Boolean).join(", ")}. Experience: ${expString}. Apply directly on Trapped Into Architecture.`;

  const headersList = await headers();
  const userAgent = headersList.get("user-agent") || "";
  const isWhatsApp = /whatsapp/i.test(userAgent);

  const fullImage = job.image || "https://trappedintoarchitecture.com/default-logo.png";
  let previewImage = fullImage;
  if (isWhatsApp && job.image && job.image.includes("ik.imagekit.io")) {
    const separator = job.image.includes("?") ? "&" : "?";
    previewImage = `${job.image}${separator}tr=w-250,h-250,cm-pad_resize,bg-FFFFFF`;
  }

  return {
    title,
    description,
    alternates: {
      canonical: jobUrl,
    },
    openGraph: {
      title,
      description,
      url: jobUrl,
      images: isWhatsApp
        ? [
            {
              url: previewImage,
              width: 250,
              height: 250,
              alt: `${job.position} at ${job.firm_name}`,
            },
          ]
        : [
            {
              url: fullImage,
              alt: `${job.position} at ${job.firm_name}`,
            },
          ],
    },
    twitter: {
      card: isWhatsApp ? "summary" : "summary_large_image",
      title,
      description,
      images: [previewImage],
    }
  };
}

export default async function JobDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: rawId } = await params;
  let id = rawId;
  const uuidMatch = rawId.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  if (uuidMatch) {
    id = uuidMatch[0];
  } else if (rawId.length === 22 && !rawId.includes("-")) {
    const decoded = decodeUuid(rawId);
    if (decoded) id = decoded;
  }

  const { data: job, error } = await supabase
    .from("jobs")
    .select("*")
    .eq("id", id)
    .single();

  const { data: company } = await supabase
    .from("companies")
    .select("slug, phone, email, website, whatsapp")
    .eq("firm_name", job?.firm_name || "")
    .maybeSingle();

  if (!job || error) {
    return (
      <main className="p-10">
        <h1 className="text-5xl font-bold">Job Not Found</h1>
      </main>
    );
  }

  let cleanPos = job.position || "";
  const pLower = cleanPos.toLowerCase();
  if (pLower.includes("junior architect")) cleanPos = "Junior Architect";
  else if (pLower.includes("senior architect")) cleanPos = "Senior Architect";
  else if (pLower.includes("architect")) cleanPos = "Architect";
  else if (cleanPos.includes("/") || cleanPos.includes("-")) cleanPos = cleanPos.split(/[\/-]/)[0].trim();

  // Fetch related jobs securely without arbitrary limits
  const [cityRes, posRes, recRes] = await Promise.all([
    supabase.from("jobs").select("*").eq("status", "published").eq("city", job.city || "").neq("id", id).order("posted_date", { ascending: false }).limit(3),
    supabase.from("jobs").select("*").eq("status", "published").ilike("position", `%${cleanPos}%`).neq("id", id).order("posted_date", { ascending: false }).limit(3),
    supabase.from("jobs").select("*").eq("status", "published").neq("id", id).order("posted_date", { ascending: false }).limit(3)
  ]);
  const cityJobs = cityRes.data || [];
  const positionJobs = posRes.data || [];
  const recentJobs = recRes.data || [];

  const companySlug = company?.slug || generateCompanySlug(job.firm_name);
  const isExpired = job.post_expiry_date && new Date(job.post_expiry_date) < new Date();

  const hasSkills = job.skills_required && Array.isArray(job.skills_required) && job.skills_required.filter(Boolean).length > 0;
  const hasQualifications = job.qualifications && ((Array.isArray(job.qualifications) && job.qualifications.filter(Boolean).length > 0) || (typeof job.qualifications === "string" && job.qualifications.trim()));
  
    let jobRole = "";
    let cleanDescription = job.job_description || "";
      let jobVacancies = "";
      
      // Parse Job Role
      if (cleanDescription.startsWith("**Job Role:**")) {
        const parts = cleanDescription.split("\n\n");
        if (parts.length > 1) {
          jobRole = parts[0].replace("**Job Role:**", "").trim();
          cleanDescription = parts.slice(1).join("\n\n");
        } else {
          jobRole = cleanDescription.replace("**Job Role:**", "").trim();
          cleanDescription = "";
        }
      }
      
      // Parse Number of Positions (could be at start now if no Job Role)
      if (cleanDescription.startsWith("**Number of Positions:**")) {
        const parts = cleanDescription.split("\n\n");
        if (parts.length > 1) {
          jobVacancies = parts[0].replace("**Number of Positions:**", "").trim();
          cleanDescription = parts.slice(1).join("\n\n");
        } else {
          jobVacancies = cleanDescription.replace("**Number of Positions:**", "").trim();
          cleanDescription = "";
        }
      }
    const hasDescription = cleanDescription.trim();
    const hasRole = jobRole.trim();

  const lowerSalary = job.salary ? job.salary.trim().toLowerCase() : "";
  const hasSalary = lowerSalary && !["not disclosed", "not specified", "negotiable", "-", "null", "as per industry standards"].includes(lowerSalary);
  const isIntern = job.employment_type === "Internship" || (job.position && job.position.toLowerCase().includes("intern"));
  const expRaw = job.experience ? (Array.isArray(job.experience) ? job.experience.filter(Boolean).join(', ') : String(job.experience)) : "";
  const hasExperience = !isIntern && expRaw.trim().length > 0;
  const hasSource = job.source && job.source.trim();
    
    // Auto-extract contact details for older jobs (WhatsApp, phone, email)
    const fullTextToScan = [job.job_description, job.source, cleanDescription].filter(Boolean).join(" ");
    const phoneRegex = /(?:whatsapp|contact|phone|ph|call|mobile)?[:\s-]*?(?:\+?91[\s-]*)?([6-9]\d{4}[\s-]?\d{5})/gi;
    const simplePhoneRegex = /(?:\+?91|0)?\s*([6-9]\d{9})/g;
    const emailRegex = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;
    
    let extractedPhones = [];
    let match;
    while ((match = phoneRegex.exec(fullTextToScan)) !== null) {
      const cleanDigits = match[1].replace(/\D/g, "");
      if (cleanDigits.length === 10 && !extractedPhones.includes(cleanDigits)) extractedPhones.push(cleanDigits);
    }
    while ((match = simplePhoneRegex.exec(fullTextToScan)) !== null) {
      const cleanDigits = match[1].replace(/\D/g, "");
      if (cleanDigits.length === 10 && !extractedPhones.includes(cleanDigits)) extractedPhones.push(cleanDigits);
    }
    const fallbackPhone = extractedPhones.length > 0 ? extractedPhones[0] : null;
    
    let extractedEmails = [];
    while ((match = emailRegex.exec(fullTextToScan)) !== null) {
      extractedEmails.push(match[1]);
    }
    const fallbackEmail = extractedEmails.length > 0 ? extractedEmails[0] : null;
    
    const displayEmail = job.application_email || company?.email || fallbackEmail;
    const displayPhone = job.whatsapp || job.phone || company?.whatsapp || company?.phone || fallbackPhone;
      const phoneArray = displayPhone ? String(displayPhone).split(',').map((p: string) => p.trim()).filter(Boolean) : [];
    

  
    const autoExpiryDate = new Date(new Date(job.posted_date || job.created_at).getTime() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const showExpiry = job.post_expiry_date && job.post_expiry_date !== autoExpiryDate;


  
    const canonicalUrl = `https://trappedintoarchitecture.com${generateJobUrl(job)}`;
    const jobPostingSchema = generateJobPostingSchema(job, company, cleanDescription, canonicalUrl);
    const breadcrumbSchema = generateJobBreadcrumbs(job, canonicalUrl);

  return (
    <main className="min-h-screen bg-gray-50 text-black">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jobPostingSchema)
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbSchema)
        }}
      />
      <Navbar />

      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">

        {/* TOP ACTION BAR: VIEW ALL JOBS & BREADCRUMB */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <Link
            href="/jobs"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-gray-100 border border-gray-200 text-gray-700 hover:text-black rounded-xl text-xs font-bold transition shadow-2xs group w-fit cursor-pointer"
          >
            <ChevronLeft size={16} className="group-hover:-translate-x-0.5 transition-transform" />
            <span>View All Jobs</span>
          </Link>

          {/* BREADCRUMB */}
          <nav className="flex items-center gap-2 text-xs sm:text-sm text-gray-500 overflow-hidden truncate">
            <Link href="/" className="hover:text-black transition">Home</Link>
            <span>/</span>
            <Link href="/jobs" className="hover:text-black transition">Jobs</Link>
            <span>/</span>
            <span className="text-black font-medium truncate">{job.firm_name} is hiring {job.position} in {job.city}, {job.state}</span>
          </nav>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-8">

          {/* MAIN CONTENT */}
          <div className="space-y-4">

            {/* HERO CARD */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
              <div className="flex flex-col md:flex-row">

                {/* LEFT COLUMN: IMAGE + SOCIAL ACTIONS */}
                <div className="md:w-[45%] bg-gray-50 flex flex-col border-b md:border-b-0 md:border-r border-gray-100 rounded-t-2xl md:rounded-l-2xl md:rounded-tr-none">
                  {job.image ? (
                    <div className="flex-1 flex items-start justify-center p-0 pt-2 sm:p-8">
                      <img
                        src={job.image}
                        alt={job.position}
                        className="w-full object-contain rounded-xl"
                      />
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center justify-center p-6 text-gray-400 italic">
                      No Image Available
                    </div>
                  )}

                  {/* DESKTOP ONLY: SAVE & SHARE BELOW IMAGE */}
                  <div className="hidden md:flex p-6 pt-4 gap-3 w-full justify-center items-center flex-wrap border-t border-gray-100 mt-auto">
                    <EntityViewTracker type="job" target={job.id} />
                    <ViewCountBadge count={job.view_count || 0} variant="pill" />
                    <SaveButton jobId={job.id} initialSaves={job.save_count || 0} variant="button" />
                    <ShareButtons url={`https://trappedintoarchitecture.com${generateJobUrl(job)}`} jobId={job.id} companyName={job.firm_name} position={job.position} organizationType={job.organization_type} city={job.city} state={job.state} area={job.area} experience={job.experience} employmentType={job.employment_type} initialShares={job.share_count || 0} variant="button" />
                  </div>
                </div>

                {/* INFO */}
                <div className="flex-1 p-6 sm:p-8 relative">
                  {isActiveFeatured(job) && (
                    <div className="flex justify-end mb-3">
                      <FeaturedBadge />
                    </div>
                  )}

                  {/* POSITION — clickable */}
                  <Link href={`/jobs?position=${encodeURIComponent(job.position)}`} className="group">
                    <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 group-hover:text-gray-600 transition">
                      {job.position}
                    </h1>
                  </Link>

                  {/* COMPANY — clickable */}
                  <Link href={`/companies/${companySlug}`} className="group">
                    <p className="text-lg text-gray-700 mt-1 group-hover:text-black group-hover:underline transition">
                      {job.firm_name}
                    </p>
                  </Link>

                  <p className="text-gray-500 mt-1">
                    {job.area && (
                      <>
                        <span className="text-gray-800">{job.area}</span>,{" "}
                      </>
                    )}
                    {job.city && (
                      <Link href={`/jobs/city/${encodeURIComponent(job.city.toLowerCase().trim().replace(/\s+/g, "-"))}`} className="hover:underline hover:text-gray-800 transition font-medium text-gray-700">
                        {job.city}
                      </Link>
                    )}
                    {job.state ? (
                      <>
                        ,{" "}
                        <Link href={`/jobs/state/${encodeURIComponent(job.state.toLowerCase().trim().replace(/\s+/g, "-"))}`} className="hover:underline hover:text-gray-800 transition font-medium text-gray-700">
                          {job.state}
                        </Link>
                      </>
                    ) : ""}
                  </p>

                  {/* TAGS */}
                  <div className="flex flex-wrap gap-2 mt-4">
                    {job.employment_type?.trim() && (
                      <span className="bg-gray-100 text-gray-800 text-sm font-medium px-3 py-1.5 rounded-lg border border-gray-200">
                        {job.employment_type}
                      </span>
                    )}
                    {job.workplace_type?.trim() && (
                      <span className="bg-gray-100 text-gray-800 text-sm font-medium px-3 py-1.5 rounded-lg border border-gray-200">
                        {job.workplace_type}
                      </span>
                    )}
                    {hasExperience && formatExperience(job.experience)?.trim() && (
                      <span className="bg-gray-100 text-gray-800 text-sm font-medium px-3 py-1.5 rounded-lg border border-gray-200">
                        {formatExperience(job.experience)}
                      </span>
                    )}
                    {hasSalary && formatSalary(job.salary)?.trim() && (
                      <span className="bg-green-50 text-green-800 text-sm font-medium px-3 py-1.5 rounded-lg border border-green-200">
                        {formatSalary(job.salary)}
                      </span>
                    )}
                  </div>

                  

                  {/* ADDITIONAL DETAILS BUNDLED INTO HERO CARD */}
                  <div className="mt-2 space-y-2 border-t border-gray-100 pt-2">
                    
                    {/* QUALIFICATIONS */}
                    {hasQualifications && (
                      <div>
                        <h2 className="text-base font-bold mb-1 text-gray-900">Qualifications</h2>
                        <p className="text-gray-700 leading-relaxed">
                          {Array.isArray(job.qualifications) ? job.qualifications.join(", ") : job.qualifications}
                        </p>
                      </div>
                    )}

                    {/* SKILLS */}
                    {hasSkills && (
                      <div>
                        <h2 className="text-base font-bold mb-1 text-gray-900">Skills Required</h2>
                        <div className="flex flex-wrap gap-2">
                          {job.skills_required.filter(Boolean).map((skill: string) => (
                            <span key={skill.trim()} className="bg-gray-100 text-gray-800 border border-gray-200 px-4 py-2 rounded-full text-sm font-medium">
                              {skill.trim()}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    
                      {/* JOB ROLE */}
                      {hasRole && (
                        <div>
                          <h2 className="text-base font-bold mb-1 text-gray-900">Job Role</h2>
                          <div className="text-gray-700 leading-relaxed whitespace-pre-line">
                            {jobRole}
                            </div>
                          </div>
                        )}
                        {jobVacancies && (
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center shrink-0">
                              <span className="text-xl">👥</span>
                            </div>
                            <div>
                              <p className="text-sm text-gray-500">Number of Positions</p>
                              <p className="font-semibold text-black">{jobVacancies}</p>
                            </div>
                          </div>
                        )}

                    
                    {/* CONTACT DETAILS (Moved here per user request) */}
                    {(displayEmail || displayPhone || company?.website) && (
                      <div className="pt-2 mt-2 border-t border-gray-100">
                        <h2 className="text-base font-bold mb-1 text-gray-900">Contact Details</h2>
                        <JobContactLinks
                          jobId={job.id}
                          firmName={job.firm_name}
                          position={job.position}
                          displayEmail={displayEmail}
                          displayPhone={displayPhone}
                          website={company?.website}
                        />
                      </div>
                    )}

                    {/* DATES */}
                    <div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-gray-100">
                        {job.posted_date && (
                          <div>
                            <p className="text-sm text-gray-500">Posted Date</p>
                            <p className="font-semibold mt-1">{formatDate(job.posted_date)}</p>
                          </div>
                        )}
                        {job.last_date_to_apply && (
                          <div>
                            <p className="text-sm text-gray-500">Last Date To Apply</p>
                            <p className="font-semibold mt-1">{formatDate(job.last_date_to_apply)}</p>
                          </div>
                        )}
                        {showExpiry && (
                            <div>
                              <p className="text-sm text-gray-500">Post Expiry Date</p>
                              <p className="font-semibold mt-1">{formatDate(job.post_expiry_date)}</p>
                            </div>
                          )}
                        {hasSource && (
                          <div>
                            <p className="text-sm text-gray-500">Source</p>
                            <p className="font-semibold mt-1">{job.source}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* APPLY / EMAIL NOW (Moved to bottom center) */}
                    <div className="pt-3 mt-3 border-t border-gray-100 flex justify-center w-full">
                      <JobApplyAction
                        jobId={job.id}
                        firmName={job.firm_name}
                        position={job.position}
                        applyLink={job.apply_link}
                        displayEmail={displayEmail}
                        displayPhone={displayPhone}
                        isExpired={isExpired}
                      />
                    </div>

                    {/* SAVE / SHARE (MOBILE ONLY: Appears below Email Now) */}
                    <div className="md:hidden pt-4 mt-4 border-t border-gray-100 space-y-2.5 w-full">
                      <div className="flex justify-center">
                        <ViewCountBadge count={job.view_count || 0} variant="pill" />
                      </div>
                      <div className="grid grid-cols-2 gap-3 w-full">
                        <SaveButton jobId={job.id} initialSaves={job.save_count || 0} variant="button" />
                        <ShareButtons url={`https://trappedintoarchitecture.com${generateJobUrl(job)}`} jobId={job.id} companyName={job.firm_name} position={job.position} organizationType={job.organization_type} city={job.city} state={job.state} area={job.area} experience={job.experience} employmentType={job.employment_type} initialShares={job.share_count || 0} variant="button" />
                      </div>
                    </div>

                  </div>

                </div>
              </div>
            </div>


          
            {/* JOB DESCRIPTION CARD (Full Width Bottom Box) */}
            {hasDescription && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 lg:p-8">
                <h2 className="text-2xl font-bold mb-4 text-gray-900">Job Description</h2>
                <div className="text-gray-700 leading-relaxed whitespace-pre-line text-lg">
                  {cleanDescription}
                  </div>
                </div>
              )}


            
            </div>
            {/* SIDEBAR */}
          <aside className="space-y-4 lg:sticky lg:top-8 lg:max-h-[calc(100vh-4rem)] lg:overflow-y-auto [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:bg-gray-200 [&::-webkit-scrollbar-thumb]:rounded-full pr-1">

  {/* 1. JOBS IN SAME CITY */}
    {cityJobs.length > 0 && (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-gray-50/50 border-b border-gray-100">
          <h2 className="text-sm font-bold text-gray-800">Jobs in {job.city}</h2>
          <Link href={`/jobs/city/${encodeURIComponent(job.city?.toLowerCase().trim().replace(/\s+/g, "-") || "")}`} className="text-xs text-blue-600 hover:underline transition font-semibold">View All</Link>
        </div>
        <div className="flex flex-col">
          {cityJobs.map((cj: any) => (
            <Link key={cj.id} href={generateJobUrl(cj)} className="py-3 px-4 border-b border-gray-100 last:border-0 hover:bg-gray-50 transition">
              <h3 className="font-bold text-sm text-gray-900">{cj.firm_name}</h3>
              <p className="text-gray-500 text-xs mt-1">{cj.position} {cj.city ? `| ${cj.city}` : ''}</p>
            </Link>
          ))}
        </div>
      </div>
    )}

    {/* 2. SAME POSITION JOBS */}
    {positionJobs.length > 0 && (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-gray-50/50 border-b border-gray-100">
          <h2 className="text-sm font-bold text-gray-800">{cleanPos} Jobs</h2>
          <Link href={`/jobs?position=${encodeURIComponent(cleanPos || "")}`} className="text-xs text-blue-600 hover:underline transition">View All</Link>
        </div>
        <div className="flex flex-col">
          {positionJobs.map((pj: any) => (
            <Link key={pj.id} href={generateJobUrl(pj)} className="py-3 px-4 border-b border-gray-100 last:border-0 hover:bg-gray-50 transition">
              <h3 className="font-bold text-sm text-gray-900">{pj.firm_name}</h3>
              <p className="text-gray-500 text-xs mt-1">{pj.position} {pj.city ? `| ${pj.city}` : ''}</p>
            </Link>
          ))}
        </div>
      </div>
    )}

    {/* 3. RECENT JOBS */}
    {recentJobs.length > 0 && (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-gray-50/50 border-b border-gray-100">
          <h2 className="text-sm font-bold text-gray-800">Recent Jobs</h2>
          <Link href="/jobs" className="text-xs text-blue-600 hover:underline transition">View All</Link>
        </div>
        <div className="flex flex-col">
          {recentJobs.map((rj: any) => (
            <Link key={rj.id} href={generateJobUrl(rj)} className="py-3 px-4 border-b border-gray-100 last:border-0 hover:bg-gray-50 transition">
              <h3 className="font-bold text-sm text-gray-900">{rj.firm_name}</h3>
              <p className="text-gray-500 text-xs mt-1">{rj.position} {rj.city ? `| ${rj.city}` : ''}</p>
            </Link>
          ))}
        </div>
      </div>
    )}

  </aside>

        </div>

      </section>

      <FortnightlyBriefingBanner />
      <Footer />
    </main>
  );

}
