import { NextResponse } from "next/server";
import crypto from "crypto";

function getTwitterOAuthHeader(
  method: string,
  url: string,
  consumerKey: string,
  consumerSecret: string,
  accessToken: string,
  accessTokenSecret: string
): string {
  const oauthParams: Record<string, string> = {
    oauth_consumer_key: consumerKey,
    oauth_nonce: crypto.randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: accessToken,
    oauth_version: "1.0",
  };

  const sortedKeys = Object.keys(oauthParams).sort();
  const paramString = sortedKeys
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(oauthParams[k])}`)
    .join("&");

  const baseString = [
    method.toUpperCase(),
    encodeURIComponent(url),
    encodeURIComponent(paramString),
  ].join("&");

  const signingKey = `${encodeURIComponent(consumerSecret)}&${encodeURIComponent(accessTokenSecret)}`;
  const signature = crypto
    .createHmac("sha1", signingKey)
    .update(baseString)
    .digest("base64");

  const headerParts = sortedKeys.map(
    (k) => `${encodeURIComponent(k)}="${encodeURIComponent(oauthParams[k])}"`
  );
  headerParts.push(`oauth_signature="${encodeURIComponent(signature)}"`);

  return `OAuth ${headerParts.join(", ")}`;
}
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { generateJobUrl } from "@/utils/jobUrl";
import { appendUtm } from "@/utils/utm";
import { generateSocialHashtags } from "@/utils/socialHashtags";
import { formatWhatsAppPost, formatInstagramCaption, sanitizeInstagramHandle, extractBatchSkills } from "@/utils/socialFormats";

async function lookupMetaPlaceId(city: string, state: string, token: string): Promise<string | null> {
  const queryText = [city, state].filter(Boolean).join(", ").trim();
  if (!queryText) return null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(
      `https://graph.facebook.com/v19.0/pages/search?q=${encodeURIComponent(queryText)}&type=place&fields=id,name&limit=1&access_token=${encodeURIComponent(token)}`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data?.[0]?.id || null;
  } catch {
    return null;
  }
}

// Global in-memory deduplication cache to prevent rapid concurrent or back-to-back duplicate triggers
const publishedJobCache = new Map<string, number>();
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

const PLATFORMS = ["whatsapp", "telegram", "facebook", "instagram", "instagram_story", "x", "linkedin"];

async function generatePostText(jobs: any[], platform: string, jobUrl: string, company: any) {
  if (platform === "instagram_story") {
    return "";
  }
  if (platform === "whatsapp" || platform === "telegram") {
    return formatWhatsAppPost(jobs, jobUrl);
  }

  if (platform === "x") {
    const firmName = jobs[0].firm_name || "Unknown Firm";
    const locParts = [jobs[0].city, jobs[0].state].filter(Boolean);
    const location = locParts.length > 0 ? locParts.join(", ") : "";

    let positionsText = jobs.map(j => j.position).filter(Boolean).join(", ");
    if (positionsText.length > 75) positionsText = positionsText.slice(0, 72) + "...";

    let tweet = `🏛️ HIRING: ${firmName}\n💼 ${positionsText}\n`;
    if (location) tweet += `📍 ${location}\n`;
    tweet += `\n🔗 Apply: ${jobUrl}\n`;
    tweet += `#ArchitectureJobs #Hiring`;

    return tweet.length > 280 ? tweet.slice(0, 277) + "..." : tweet;
  }

  if (platform === "instagram") {
    const igTags = await generateSocialHashtags(jobs, "instagram", company);
    return formatInstagramCaption(jobs, igTags, company?.instagram);
  }

  const firmName = jobs[0].firm_name || "Unknown Firm";
  const locParts = [jobs[0].area || jobs[0].neighborhood, jobs[0].city, jobs[0].state].filter(Boolean);
  const location = locParts.length > 0 ? locParts.join(", ") : "Remote / Not specified";
  const shortLocation = [jobs[0].city, jobs[0].state].filter(Boolean).join(", ") || location;
  const roleHook = jobs.length === 1 ? (jobs[0].position || "Architect") : `${jobs.length} roles`;

  let msg = `🏛️ ${firmName} is hiring ${roleHook} in ${shortLocation}!\n\n`;
  msg += `🏢 FIRM: ${firmName}\n📍 LOCATION: ${location}\n💼 POSITIONS:\n`;
  
  jobs.forEach((job, index) => {
    const exp = Array.isArray(job.experience) ? job.experience.join(', ') : job.experience;
    const expText = exp && String(exp).trim() && job.employment_type !== "Internship" && !job.position?.toLowerCase().includes("intern") ? ` (${exp})` : '';
    const prefix = jobs.length === 1 ? '1. ' : `${index + 1}. `;
    msg += `${prefix}${job.position}${expText}\n`;
  });

  const batchSkills = extractBatchSkills(jobs);
  if (batchSkills.length > 0) {
    msg += `\n🛠️ Preferred Skills: ${batchSkills.join(", ")}\n`;
  }

  msg += `\n🔗 For more details and to apply, visit:\n${jobUrl}\n`;
  msg += `\n🌐 Visit www.trappedintoarchitecture.com for more job updates.\n\n`;

  const tags = await generateSocialHashtags(jobs, platform, company);
  msg += tags.join(" ");
  return msg;
}

export async function POST(req: Request) {
  try {
    const { job_id, retry_platform } = await req.json();

    if (!job_id) return NextResponse.json({ error: "Missing job_id" }, { status: 400 });

    // Clean up memory cache entries older than 6 hours
    const nowTime = Date.now();
    for (const [k, v] of publishedJobCache.entries()) {
      if (nowTime - v > SIX_HOURS_MS) {
        publishedJobCache.delete(k);
      }
    }

    // Safeguard 1: In-memory cache check (prevents rapid concurrent or duplicate triggers)
    if (!retry_platform && publishedJobCache.has(job_id)) {
      console.log(`Social Publish: Job ${job_id} was already triggered within the last 6 hours (in-memory cache). Skipping.`);
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "Job was already triggered recently (in-memory deduplication safeguard).",
        job_id
      });
    }

    // 1. Fetch the trigger job
    const { data: triggerJob, error: jobError } = await supabaseAdmin.from("jobs").select("*").eq("id", job_id).single();
    if (jobError || !triggerJob) return NextResponse.json({ error: "Job not found" }, { status: 404 });

    // Safeguard 2: Status check.
    // If a job is still in 'scheduled' status, social publishing MUST NOT run.
    // It must first be transitioned to 'published' in the database by /api/cron/schedule or admin.
    if (!retry_platform && triggerJob.status === "scheduled") {
      console.warn(`Social Publish: Job ${job_id} is still in 'scheduled' status. Transition to 'published' is required before social publishing.`);
      return NextResponse.json({
        error: "Job is still in scheduled status. Database transition to 'published' is required before posting to social channels.",
        skipped: true,
        status: triggerJob.status
      }, { status: 400 });
    }

    // 2. Fetch all siblings in this exact batch (same firm, same posted_date, same image)
    let query = supabaseAdmin.from("jobs").select("*")
      .eq("firm_name", triggerJob.firm_name);
    
    if (triggerJob.posted_date) query = query.eq("posted_date", triggerJob.posted_date);
    else query = query.is("posted_date", null);

    if (triggerJob.image) query = query.eq("image", triggerJob.image);

    const { data: siblings } = await query;
    const batchJobs = siblings && siblings.length > 0 ? siblings : [triggerJob];
    const batchIds = batchJobs.map(j => j.id);

    // Safeguard 3: In-memory batch sibling check
    if (!retry_platform && batchIds.some(id => publishedJobCache.has(id))) {
      console.log(`Social Publish: Sibling in batch for job ${job_id} was already triggered within 6 hours. Skipping.`);
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "A job in this multi-position batch was already processed recently.",
        batch_ids: batchIds
      });
    }

    // 3. Batch-level deduplication check
    // Multi-position jobs share the same flyer image and firm. 
    // If not a manual retry, check if ANY job in this batch was already published to social media.
    const alreadyPublishedJob = batchJobs.find(j => j.scheduled_at !== null);
    if (!retry_platform && alreadyPublishedJob) {
      console.log(`Social Publish: Batch for job ${triggerJob.id} (${triggerJob.firm_name}) already published at ${alreadyPublishedJob.scheduled_at}. Skipping.`);
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "Batch already published to social media.",
        published_at: alreadyPublishedJob.scheduled_at,
        batch_ids: batchIds
      });
    }

    // Lock all jobs in this batch into memory cache immediately to protect against concurrent triggers
    if (!retry_platform) {
      batchIds.forEach(id => publishedJobCache.set(id, Date.now()));
    }

    // 4. Fetch company data to get the social media usernames/handles
    let companyData = null;
    if (batchJobs[0].company_id) {
      const { data: comp } = await supabaseAdmin.from("companies").select("*").eq("id", batchJobs[0].company_id).maybeSingle();
      companyData = comp;
    }

    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.trappedintoarchitecture.com";
    // For the URL, link to the first job (which displays company info anyway)
    const jobUrl = `${baseUrl}${generateJobUrl(batchJobs[0])}`;

    let allowSingleIgFeed = false;
    if (!retry_platform) {
      try {
        const { data: igStateRow } = await supabaseAdmin
          .from("site_settings")
          .select("about_us")
          .eq("id", "instagram_carousel_state")
          .maybeSingle();
        if (igStateRow?.about_us) {
          const parsed = JSON.parse(igStateRow.about_us);
          allowSingleIgFeed = Boolean(parsed?.single_feed_enabled);
        }
      } catch {}
    }

    const platformsToProcess = retry_platform
      ? [retry_platform]
      : PLATFORMS.filter((p) => p !== "instagram" || allowSingleIgFeed);

    const publishTasks = platformsToProcess.map(async (platform) => {
      // Check if ANY job in this batch has already been published on this platform
      let existingLog = null;
      try {
        const { data, error } = await supabaseAdmin
          .from("social_publishing_logs")
          .select("*")
          .in("job_id", batchIds)
          .eq("platform", platform)
          .eq("status", "published")
          .limit(1);
        if (error && error.code !== "PGRST205") console.warn(error);
        if (data && data.length > 0) existingLog = data[0];
      } catch (err) {}

      if (existingLog && !retry_platform) {
        return { platform, status: "skipped", reason: "Already published for this batch" };
      }
      
      try {
        const { error: upsertError } = await supabaseAdmin.from("social_publishing_logs").upsert({
            job_id: triggerJob.id,
            platform,
            status: "publishing",
            attempt_count: 1,
            updated_at: new Date().toISOString(),
        }, { onConflict: "job_id, platform" });
        if (upsertError && upsertError.code !== "PGRST205") console.warn(upsertError);
      } catch(err) {}

      let success = false;
      let errorMsg = "";

      try {
        // Generate the post text, passing the companyData so it can pull the username handle
        const platformUrl = platform === "telegram" ? jobUrl : appendUtm(jobUrl, platform, "social", "job_publish");
        const postText = await generatePostText(batchJobs, platform, platformUrl, companyData);

        switch (platform) {
          case "x": {
            const consumerKey = process.env.TWITTER_API_KEY;
            const consumerSecret = process.env.TWITTER_API_SECRET;
            const accessToken = process.env.TWITTER_ACCESS_TOKEN;
            const accessTokenSecret = process.env.TWITTER_ACCESS_SECRET;

            if (!consumerKey || !consumerSecret || !accessToken || !accessTokenSecret) {
              throw new Error("Missing X/Twitter credentials (requires TWITTER_API_KEY, TWITTER_API_SECRET, TWITTER_ACCESS_TOKEN, TWITTER_ACCESS_SECRET).");
            }

            const endpoint = "https://api.twitter.com/2/tweets";
            const authHeader = getTwitterOAuthHeader(
              "POST",
              endpoint,
              consumerKey,
              consumerSecret,
              accessToken,
              accessTokenSecret
            );

            const xRes = await fetch(endpoint, {
              method: "POST",
              headers: {
                "Authorization": authHeader,
                "Content-Type": "application/json"
              },
              body: JSON.stringify({ text: postText })
            });

            if (!xRes.ok) {
              const errBody = await xRes.text();
              throw new Error(`X API Error (${xRes.status}): ${errBody}`);
            }
            success = true;
            break;
          }
          case "facebook": {
            const pageId = process.env.FACEBOOK_PAGE_ID;
            const token = process.env.FACEBOOK_ACCESS_TOKEN;
            if (!pageId || !token) throw new Error("Missing Facebook credentials.");
            
            let fbMessage = postText;
            if (companyData && companyData.facebook) {
              let fbHandle = companyData.facebook.trim().split("?")[0].replace(/^@/, '');
              if (fbHandle.includes("/")) {
                const parts = fbHandle.split("/").filter(Boolean);
                fbHandle = parts[parts.length - 1];
              }
              if (fbHandle) {
                fbMessage += `\n\nDesign Firm: @${fbHandle}`;
              }
            }
            
            const fbEndpoint = triggerJob.image
              ? `https://graph.facebook.com/v19.0/${pageId}/photos`
              : `https://graph.facebook.com/v19.0/${pageId}/feed`;

            const fbPayload = triggerJob.image
              ? { url: triggerJob.image, message: fbMessage, access_token: token }
              : { message: fbMessage, link: platformUrl, access_token: token };

            const fbRes = await fetch(fbEndpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(fbPayload)
            });
            if (!fbRes.ok) throw new Error(await fbRes.text());
            success = true;
            break;
          }
          case "instagram": {
            const igAccountId = process.env.INSTAGRAM_ACCOUNT_ID;
            const token = process.env.FACEBOOK_ACCESS_TOKEN;
            if (!igAccountId || !token) throw new Error("Missing Instagram credentials.");
            if (!triggerJob.image) throw new Error("Instagram requires an image URL.");
            
            const igCaption = postText;

            const feedPayload: any = {
              image_url: triggerJob.image,
              caption: igCaption,
              access_token: token
            };

            if (companyData && companyData.instagram) {
              const cleanHandle = sanitizeInstagramHandle(companyData.instagram);
              if (cleanHandle) {
                feedPayload.user_tags = JSON.stringify([
                  {
                    username: cleanHandle,
                    x: 0.5,
                    y: 0.85
                  }
                ]);
              }
            }

            const placeId = await lookupMetaPlaceId(triggerJob.city || "", triggerJob.state || "", token);
            if (placeId) {
              feedPayload.location_id = placeId;
            }

            let createContainer = await fetch(`https://graph.facebook.com/v19.0/${igAccountId}/media`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(feedPayload)
            });

            if (!createContainer.ok && (feedPayload.user_tags || feedPayload.location_id)) {
              console.warn("Retrying Instagram feed creation without optional tags/location...");
              delete feedPayload.user_tags;
              delete feedPayload.location_id;
              createContainer = await fetch(`https://graph.facebook.com/v19.0/${igAccountId}/media`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(feedPayload)
              });
            }

            if (!createContainer.ok) throw new Error(await createContainer.text());
            const { id: containerId } = await createContainer.json();
            
            // Wait 8 seconds before publishing to prevent Meta's "Media ID is not available" (9007) error for large images
            await new Promise(r => setTimeout(r, 8000));
            
            let publishMedia = await fetch(`https://graph.facebook.com/v19.0/${igAccountId}/media_publish`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ creation_id: containerId, access_token: token })
            });
            
            // If it still fails with 9007, try one more time after 5 seconds
            if (!publishMedia.ok) {
              const errText = await publishMedia.text();
              if (errText.includes("9007")) {
                await new Promise(r => setTimeout(r, 5000));
                publishMedia = await fetch(`https://graph.facebook.com/v19.0/${igAccountId}/media_publish`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ creation_id: containerId, access_token: token })
                });
                if (!publishMedia.ok) throw new Error(await publishMedia.text());
              } else {
                throw new Error(errText);
              }
            }
            if (!publishMedia.ok) throw new Error(await publishMedia.text());
            success = true;
            break;
          }
          case "instagram_story": {
            const igAccountId = process.env.INSTAGRAM_ACCOUNT_ID;
            const token = process.env.FACEBOOK_ACCESS_TOKEN;
            if (!igAccountId || !token) throw new Error("Missing Instagram credentials.");
            if (!triggerJob.image) throw new Error("Instagram Story requires an image URL.");

            const storyPayload: any = {
              image_url: triggerJob.image,
              media_type: "STORIES",
              access_token: token
            };

            // If the hiring company has an Instagram handle, tag them in the story!
            // This triggers an IG notification/DM to the firm so they can easily reshare to their followers.
            if (companyData && companyData.instagram) {
              const cleanHandle = sanitizeInstagramHandle(companyData.instagram);
              if (cleanHandle) {
                storyPayload.user_tags = JSON.stringify([
                  {
                    username: cleanHandle,
                    x: 0.5,
                    y: 0.85
                  }
                ]);
              }
            }

            let createContainer = await fetch(`https://graph.facebook.com/v19.0/${igAccountId}/media`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(storyPayload)
            });

            // If creation failed with user_tags (e.g. handle doesn't exist on Meta), retry once without user_tags
            if (!createContainer.ok && storyPayload.user_tags) {
              console.warn("Retrying story creation without user_tags...");
              delete storyPayload.user_tags;
              createContainer = await fetch(`https://graph.facebook.com/v19.0/${igAccountId}/media`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(storyPayload)
              });
            }

            if (!createContainer.ok) throw new Error(await createContainer.text());
            const { id: containerId } = await createContainer.json();

            // Wait 8 seconds before publishing to prevent Meta's "Media ID is not available" (9007) error for large images
            await new Promise(r => setTimeout(r, 8000));

            let publishMedia = await fetch(`https://graph.facebook.com/v19.0/${igAccountId}/media_publish`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ creation_id: containerId, access_token: token })
            });

            // If it still fails with 9007, try one more time after 5 seconds
            if (!publishMedia.ok) {
              const errText = await publishMedia.text();
              if (errText.includes("9007")) {
                await new Promise(r => setTimeout(r, 5000));
                publishMedia = await fetch(`https://graph.facebook.com/v19.0/${igAccountId}/media_publish`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ creation_id: containerId, access_token: token })
                });
                if (!publishMedia.ok) throw new Error(await publishMedia.text());
              } else {
                throw new Error(errText);
              }
            }
            if (!publishMedia.ok) throw new Error(await publishMedia.text());
            success = true;
            break;
          }
          case "linkedin": {
            const webhookUrl = process.env.LINKEDIN_WEBHOOK_URL;
            const titleText = batchJobs.length === 1 
              ? `${batchJobs[0].position} at ${batchJobs[0].firm_name}` 
              : `Multiple Roles at ${batchJobs[0].firm_name}`;

            // Preferred path: Make.com / Zapier / Buffer Webhook (bypasses LinkedIn Community Management API approval)
            if (webhookUrl) {
              const locParts = [batchJobs[0].city, batchJobs[0].state].filter(Boolean);
              const whRes = await fetch(webhookUrl.trim(), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  text: postText,
                  title: titleText,
                  url: platformUrl,
                  image_url: triggerJob.image || "",
                  firm_name: batchJobs[0].firm_name || "",
                  position: batchJobs.map(j => j.position).filter(Boolean).join(", "),
                  location: locParts.join(", "),
                }),
              });
              if (!whRes.ok) {
                throw new Error(`LinkedIn Webhook Error (${whRes.status}): ${await whRes.text()}`);
              }
              success = true;
              break;
            }

            const rawUrn = process.env.LINKEDIN_ORGANIZATION_URN || process.env.LINKEDIN_PERSON_URN;
            const token = process.env.LINKEDIN_ACCESS_TOKEN;
            if (!rawUrn || !token) throw new Error("Missing LinkedIn credentials.");

            const trimmedUrn = rawUrn.trim();
            let authorUrn = trimmedUrn;
            if (!authorUrn.startsWith("urn:li:")) {
              authorUrn = process.env.LINKEDIN_ORGANIZATION_URN
                ? `urn:li:organization:${trimmedUrn}`
                : `urn:li:person:${trimmedUrn}`;
            }

            const liRes = await fetch("https://api.linkedin.com/v2/ugcPosts", {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${token.trim()}`,
                "X-Restli-Protocol-Version": "2.0.0",
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                author: authorUrn,
                lifecycleState: "PUBLISHED",
                specificContent: {
                  "com.linkedin.ugc.ShareContent": {
                    shareCommentary: { text: postText },
                    shareMediaCategory: "ARTICLE",
                    media: [{ status: "READY", description: { text: titleText }, originalUrl: platformUrl, title: { text: titleText } }]
                  }
                },
                visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" }
              })
            });
            if (!liRes.ok) throw new Error(await liRes.text());
            success = true;
            break;
          }
          case "telegram": {
            const botToken = process.env.TELEGRAM_BOT_TOKEN;
            if (!botToken) throw new Error("Missing TELEGRAM_BOT_TOKEN.");

            // 1. Target Channels Configuration:
            // - Main Channel: Always receives every job (All India / Architecture & Interior Design)
            // - State Channels: Specific to the job's state/location
            const mainChannel = process.env.TELEGRAM_MAIN_CHANNEL_ID || process.env.TELEGRAM_CHANNEL_ID || process.env.TELEGRAM_CHAT_ID;
            const tnChannel = process.env.TELEGRAM_TN_CHANNEL_ID;
            const klChannel = process.env.TELEGRAM_KL_CHANNEL_ID;
            const kaChannel = process.env.TELEGRAM_KA_CHANNEL_ID;
            const apTsChannel = process.env.TELEGRAM_AP_TS_CHANNEL_ID;

            // Combine location text across all jobs in batch for state matching
            const locText = batchJobs.map(j => `${j.state || ""} ${j.city || ""} ${j.area || ""} ${j.neighborhood || ""}`).join(" ").toLowerCase();

            const isTN = /tamil\s*nadu|\btn\b|chennai|coimbatore|madurai|trichy|tiruchirappalli|salem|tiruppur|erode|vellore|tirunelveli|thoothukudi|tuticorin|dindigul|thanjavur|ranipet|sivakasi|karur|hosur|nagercoil|kanchipuram|kumarakonam|karaikudi|neyveli|cuddalore|tiruvannamalai|pollachi|rajapalayam|pudukkottai/i.test(locText);

            const isKL = /kerala|\bkl\b|kochi|cochin|ernakulam|thiruvananthapuram|trivandrum|kozhikode|calicut|thrissur|kollam|palakkad|alappuzha|alleppey|kannur|kottayam|malappuram|manjeri|thalassery|kasaragod|pathanamthitta|idukki|wayanad/i.test(locText);

            const isKA = /karnataka|\bka\b|bengaluru|bangalore|mysuru|mysore|mangaluru|mangalore|hubballi|hubli|belagavi|belgaum|kalaburagi|gulbarga|dharwad|udupi|bellary|ballari|shimoga|shivamogga|tumakuru|tumkur|davangere|hassan|bidar|hospet|manipal/i.test(locText);

            const isAP_TS = /andhra|telangana|\bap\b|\bts\b|hyderabad|secunderabad|visakhapatnam|vizag|vijayawada|guntur|warangal|nellore|kurnool|rajahmundry|tirupati|kakinada|kadapa|anantapur|nizamabad|karimnagar|khammam|ramagundam|mahbubnagar|nalgonda|eluru|ongole|amaravati/i.test(locText);

            const targets: { id: string; name: string; tag: string }[] = [];
            if (mainChannel) targets.push({ id: mainChannel, name: "Main Channel", tag: "main" });
            if (tnChannel && isTN) targets.push({ id: tnChannel, name: "Tamil Nadu", tag: "tamil_nadu" });
            if (klChannel && isKL) targets.push({ id: klChannel, name: "Kerala", tag: "kerala" });
            if (kaChannel && isKA) targets.push({ id: kaChannel, name: "Karnataka", tag: "karnataka" });
            if (apTsChannel && isAP_TS) targets.push({ id: apTsChannel, name: "Andhra & Telangana", tag: "ap_telangana" });

            if (targets.length === 0) {
              throw new Error("No Telegram target channels configured or matched for this job.");
            }

            // Format Telegram HTML Base Message
            const firmName = batchJobs[0].firm_name || "Unknown Firm";
            const locParts = [batchJobs[0].area || batchJobs[0].neighborhood, batchJobs[0].city, batchJobs[0].state].filter(Boolean);
            const location = locParts.length > 0 ? locParts.join(", ") : "Remote / Not specified";

            let baseTeleMsg = `🏢 <b>Firm:</b> ${firmName}\n`;
            baseTeleMsg += `📍 <b>Location:</b> ${location}\n\n`;
            baseTeleMsg += `💼 <b>Positions:</b>\n`;

            batchJobs.forEach((job, index) => {
              const expRaw = Array.isArray(job.experience) ? job.experience.join(', ') : (job.experience || '');
              const expTrimmed = String(expRaw).trim();
              const isDisclosed = expTrimmed && !/^not\s*disclosed$/i.test(expTrimmed) && !/^na$/i.test(expTrimmed) && !/^none$/i.test(expTrimmed);
              const expText = isDisclosed && job.employment_type !== "Internship" && !job.position?.toLowerCase().includes("intern") ? ` (${expTrimmed})` : '';
              const prefix = batchJobs.length === 1 ? '• ' : `${index + 1}. `;
              baseTeleMsg += `${prefix}<b>${job.position || 'Position'}</b>${expText}\n`;
            });

            if (batchJobs[0].salary && String(batchJobs[0].salary).trim() && !/^not\s*disclosed$/i.test(String(batchJobs[0].salary).trim())) {
              baseTeleMsg += `\n💰 <b>Compensation:</b> ${batchJobs[0].salary}\n`;
            }

            const teleTags = await generateSocialHashtags(batchJobs, "telegram", companyData);

            // Broadcast to each matched target channel
            const channelResults: string[] = [];
            for (const target of targets) {
              const teleJobUrl = jobUrl.includes("?") 
                ? `${jobUrl}&utm_source=telegram&utm_medium=${target.tag}` 
                : `${jobUrl}?utm_source=telegram&utm_medium=${target.tag}`;

              let channelMsg = `${baseTeleMsg}`;
              if (teleTags && teleTags.length > 0) {
                channelMsg += `\n${teleTags.join(" ")}\n`;
              }

              const inlineKeyboard = {
                inline_keyboard: [
                  [
                    { text: "🚀 View & Apply Now", url: teleJobUrl }
                  ]
                ]
              };

              try {
                if (triggerJob.image) {
                  // Telegram photo captions are limited to 1024 chars
                  const caption = channelMsg.length > 1020 ? channelMsg.slice(0, 1017) + "..." : channelMsg;
                  const teleRes = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      chat_id: target.id,
                      photo: triggerJob.image,
                      caption,
                      parse_mode: "HTML",
                      reply_markup: inlineKeyboard
                    })
                  });
                  if (!teleRes.ok) {
                    const errText = await teleRes.text();
                    console.error(`Telegram publish error to ${target.name} (${target.id}):`, errText);
                    channelResults.push(`${target.name}: Failed (${errText})`);
                  } else {
                    channelResults.push(`${target.name}: Success`);
                  }
                } else {
                  const teleRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      chat_id: target.id,
                      text: channelMsg,
                      parse_mode: "HTML",
                      reply_markup: inlineKeyboard
                    })
                  });
                  if (!teleRes.ok) {
                    const errText = await teleRes.text();
                    console.error(`Telegram publish error to ${target.name} (${target.id}):`, errText);
                    channelResults.push(`${target.name}: Failed (${errText})`);
                  } else {
                    channelResults.push(`${target.name}: Success`);
                  }
                }
              } catch (targetErr: any) {
                console.error(`Telegram error to ${target.name}:`, targetErr);
                channelResults.push(`${target.name}: ${targetErr.message}`);
              }
            }

            const anySuccess = channelResults.some(r => r.includes("Success"));
            if (!anySuccess) {
              throw new Error(`Telegram broadcast failed across all channels: ${channelResults.join("; ")}`);
            }

            success = true;
            break;
          }
          default:
            throw new Error("Platform API not implemented yet.");
        }
      } catch (err: any) {
        errorMsg = err.message;
        console.error(`Meta API Error for ${platform}:`, err.message);
      }

      try {
        await supabaseAdmin.from("social_publishing_logs").update({
          status: success ? "published" : "failed",
          error_message: success ? null : errorMsg,
          updated_at: new Date().toISOString(),
        }).eq("job_id", triggerJob.id).eq("platform", platform);
      } catch (err) {}

      // Mark ALL siblings as published for this platform in social_publishing_logs
      if (success && batchJobs.length > 1) {
        const siblingLogs = batchJobs.map(job => ({
          job_id: job.id,
          platform,
          status: "published",
          attempt_count: 1,
          updated_at: new Date().toISOString()
        }));
        try { await supabaseAdmin.from("social_publishing_logs").upsert(siblingLogs, { onConflict: "job_id, platform" }); } catch(err) {}
      }

      return { platform, status: success ? "published" : "failed", error: errorMsg };
    });

    const results = await Promise.allSettled(publishTasks);

    // If at least one platform succeeded, update scheduled_at across ALL jobs in this batch
    // This acts as a permanent, infallible deduplication mark in the jobs table
    const anySuccess = results.some(r => r.status === "fulfilled" && (r.value as any)?.status === "published");
    if (anySuccess) {
      const nowIso = new Date().toISOString();
      await supabaseAdmin
        .from("jobs")
        .update({ scheduled_at: nowIso })
        .in("id", batchIds);
    }

    return NextResponse.json({ success: true, results });
  } catch (err: any) {
    console.error("Publish Error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}