/**
 * Unified formatters for social media posts across Trapped Into Architecture.
 */

import { formatExperience } from "@/utils/formatJobDetails";
import { decodeUuid, encodeShortUuid } from "@/utils/jobUrl";

export interface SocialJobItem {
  id?: string;
  firm_name?: string;
  area?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  position?: string;
  experience?: any;
  employment_type?: string;
}

/**
 * Normalizes and validates an Instagram username / handle.
 * Handles inputs like "@gayatriarchitects", "gayatriarchitects", or profile URLs.
 * Returns clean username string without "@", or null if invalid/missing.
 */
export function sanitizeInstagramHandle(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  let handle = raw.trim();
  if (!handle) return null;

  // Strip queries, hashes, and trailing slashes
  handle = handle.split("?")[0].split("#")[0].replace(/\/+$/, "");

  // If a full URL was provided, extract the path segment
  if (handle.includes("instagram.com/")) {
    const parts = handle.split("instagram.com/")[1].split("/").filter(Boolean);
    handle = parts[0] || "";
  } else if (handle.includes("/")) {
    const parts = handle.split("/").filter(Boolean);
    handle = parts[parts.length - 1] || "";
  }

  // Remove all leading '@' characters
  handle = handle.replace(/^@+/, "").trim();

  // Validate Instagram username specification:
  // 1-30 characters, letters, numbers, periods, and underscores
  // Cannot start or end with a period, cannot contain consecutive periods
  if (!/^[a-zA-Z0-9._]{1,30}$/.test(handle)) {
    return null;
  }
  if (handle.startsWith(".") || handle.endsWith(".") || handle.includes("..")) {
    return null;
  }

  return handle;
}

/**
 * Shared formatter for WhatsApp job postings (used by public ShareButtons,
 * AdminActionMenu, AdminShareButton, and WhatsApp Channel workflows).
 */
function formatExperienceText(rawExp: any, isIntern: boolean): string {
  if (isIntern || !rawExp) return "";
  const formatted = formatExperience(rawExp);
  if (!formatted) return "";
  return ` (${formatted})`;
}

function toShortWhatsAppUrl(jobUrl: string): string {
  if (!jobUrl) return "";
  try {
    const parsed = new URL(jobUrl);
    // Drop www. to keep the shared link compact
    parsed.hostname = parsed.hostname.replace(/^www\./i, "");
    // Extract job ID from /jobs/<id> or /j/<id> and shorten to 7-char code
    const rawSegment = parsed.pathname.replace(/^\/(jobs|j)\//, "").split("/")[0];
    let shortSegment = rawSegment;
    if (rawSegment.length === 22 && !rawSegment.includes("-")) {
      const uuid = decodeUuid(rawSegment);
      if (uuid) shortSegment = encodeShortUuid(uuid);
    } else if (/^[0-9a-f-]{36}$/i.test(rawSegment)) {
      shortSegment = encodeShortUuid(rawSegment);
    }
    parsed.pathname = `/j/${shortSegment}`;
    parsed.searchParams.delete("utm_source");
    parsed.searchParams.delete("utm_medium");
    return parsed.toString();
  } catch {
    return jobUrl.replace("/jobs/", "/j/").split("?")[0];
  }
}

export function formatWhatsAppPost(jobs: SocialJobItem[], jobUrl: string): string {
  const mainJob = jobs[0] || {};
  const firmName = (mainJob.firm_name || "Unknown Firm").trim();

  // Collect and deduplicate unique locations across all jobs in batch
  const uniqueLocationsSet = new Set<string>();
  jobs.forEach((j) => {
    const parts = [j.city, j.state].map((p) => (p || "").trim()).filter(Boolean);
    if (parts.length > 0) {
      uniqueLocationsSet.add(parts.join(", "));
    } else if (j.area || j.neighborhood) {
      uniqueLocationsSet.add(String(j.area || j.neighborhood).trim());
    }
  });

  const uniqueLocations = Array.from(uniqueLocationsSet);
  const formattedLocation = uniqueLocations.length > 0 ? uniqueLocations.join(" & ") : "Remote";

  let text = "";

  if (jobs.length > 1) {
    if (uniqueLocations.length <= 1) {
      text = `🏛️ *${firmName}* is hiring in *${formattedLocation}*\n\nPositions:\n`;
      jobs.forEach((job, index) => {
        const isIntern = job.employment_type === "Internship" || job.position?.toLowerCase().includes("intern");
        const expText = formatExperienceText(job.experience, !!isIntern);
        const posName = (job.position || "Position").trim();
        text += `${index + 1}. ${posName}${expText}\n`;
      });
    } else {
      text = `🏛️ *${firmName}* is hiring\n\nPositions:\n`;
      jobs.forEach((job, index) => {
        const isIntern = job.employment_type === "Internship" || job.position?.toLowerCase().includes("intern");
        const expText = formatExperienceText(job.experience, !!isIntern);
        const posName = (job.position || "Position").trim();
        const jobLoc = [job.city, job.state].map((p) => (p || "").trim()).filter(Boolean).join(", ");
        const locSuffix = jobLoc ? ` — *${jobLoc}*` : "";
        text += `${index + 1}. ${posName}${expText}${locSuffix}\n`;
      });
    }
  } else {
    const isIntern = mainJob.employment_type === "Internship" || mainJob.position?.toLowerCase().includes("intern");
    const expText = formatExperienceText(mainJob.experience, !!isIntern);
    const posName = (mainJob.position || "Position").trim();
    text = `🏛️ *${firmName}* is hiring *${posName}*${expText} in *${formattedLocation}*.\n`;
  }

  const shortUrl = toShortWhatsAppUrl(jobUrl);
  text += `\nFor more details and to apply, visit:\n${shortUrl}`;
  text += `\n\n──────────────────────────\n\nJobs • Internships • Companies • Institutions • Quizzes\n_All in one place — Trapped Into Architecture_`;

  return text;
}

/**
 * Shared formatter for automatic Instagram post captions.
 * Moves '@handle is hiring!' to the beginning and removes trailing mention line.
 */
export function formatInstagramCaption(
  jobs: SocialJobItem[],
  hashtags: string[],
  companyInstagram?: string | null
): string {
  const mainJob = jobs[0] || {};
  const firmName = mainJob.firm_name || "Unknown Firm";
  const locParts = [mainJob.area || mainJob.neighborhood, mainJob.city, mainJob.state].filter(Boolean);
  const location = locParts.length > 0 ? locParts.join(", ") : "Remote / Not specified";

  let caption = "";

  // 1. Move Instagram mention to beginning if a valid handle is supplied
  const handle = sanitizeInstagramHandle(companyInstagram);
  if (handle) {
    caption += `@${handle} is hiring!\n\n`;
  }

  // 2. Firm & Location
  caption += `🏢 FIRM: ${firmName}\n📍 LOCATION: ${location}\n💼 POSITIONS:\n`;

  // 3. Positions
  jobs.forEach((job, index) => {
    const isIntern = job.employment_type === "Internship" || job.position?.toLowerCase().includes("intern");
    const expText = formatExperienceText(job.experience, !!isIntern);
    const prefix = jobs.length === 1 ? "1. " : `${index + 1}. `;
    caption += `${prefix}${job.position || "Position"}${expText}\n`;
  });

  // 4. Instructions & Promotion
  caption += `\n🔗 For more details and to apply, visit the link in our bio!\n`;
  caption += `\n🌐 Visit www.trappedintoarchitecture.com for more job updates.\n\n`;

  // 5. Hashtags (preserved at the original position)
  if (hashtags && hashtags.length > 0) {
    caption += hashtags.join(" ");
  }

  return caption.trim();
}
