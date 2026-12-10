import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";

export const maxDuration = 60;

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB (under Vercel 4.5 MB limit)

const EXTRACTION_PROMPT = `SOURCE-ONLY EXTRACTION

You are extracting job information from an uploaded job advertisement, recruitment brochure, image, or text.
Your task is to identify and extract ONLY information that is explicitly present in the source.
You must NEVER invent, estimate, assume, predict, or add information based on general knowledge or architecture industry norms.

GOLDEN RULES:
1. If a piece of information is explicitly mentioned, extract it accurately.
2. If a piece of information is NOT mentioned in the source, return null (for strings) or [] (for arrays). Do NOT generate plausible values to make the output look complete.
3. If information appears to be present in the image/text but is genuinely blurry, cut off, or unreadable, return null for that field and add the field name to "unclear_fields".
4. Do NOT use industry knowledge to fill missing skills, software, salary, experience, qualifications, or job roles.
5. The absence of information is a valid extraction result.

STRICT FIELD RULES:
- Salary: Extract ONLY when explicitly stated in the source (e.g., "₹25,000/month", "4-5 LPA", "Negotiable", "Commensurate with experience"). If NOT mentioned, return null. NEVER estimate salary from job title, experience, or company reputation. NEVER treat "competitive salary" as a numerical amount.
- Job Title / Position: Extract ONLY the exact designation(s) stated in the source. If multiple distinct positions are listed, create one object per position in "positions". If no role is stated, return null. Do NOT invent additional job titles.
- Role (functional focus): Extract ONLY if specific responsibilities or functional focus are stated in the source. Otherwise return null.
- Required Skills & Software: Extract ONLY skills/software explicitly named in the source (e.g., if the source says "Knowledge of AutoCAD and Revit required", extract ["AutoCAD", "Revit"]). If the source only says "Experience in residential architecture projects" without naming software, return [] for "software" and only stated non-software skills (if any) in "skills". NEVER auto-add AutoCAD, SketchUp, Revit, Lumion, Photoshop, V-Ray, etc. unless explicitly written in the source.
- Experience: Extract ONLY the stated experience requirement. If not stated, return [].
- Qualifications: Extract ONLY explicitly mentioned educational degrees/qualifications as an array (e.g., ["B.Arch", "M.Arch"]). Never combine degrees with slashes. If not mentioned, return [].
- Location (city, state, area, zip): Extract ONLY what is stated. If not stated, return null.
- Employment Type & Workplace Type: Extract ONLY if explicitly stated. Otherwise return null.
- Vacancies: Extract ONLY if explicitly stated as a number in the source. Otherwise return null. Do NOT default to 1.
- Application Deadline, Benefits, Company Information, Contact Information: Extract ONLY details explicitly present in the source. Otherwise return null.
- Organization Type: Extract ONLY if clearly stated or directly evidenced by the firm's stated name/category, strictly one of: "Architecture Firm", "Interior Design Studio", "Architecture & Interior Design", "Landscape & Urban Design", "Construction & Development", "Institution / Academic", or null if not determinable from the source.
- Description: Write a concise factual summary using ONLY the facts explicitly stated in the source (firm name, stated position(s), stated qualifications/skills/experience, stated responsibilities, and stated application/contact instructions). Do NOT invent responsibilities or requirements that are not in the source.

Return ONLY a valid JSON object matching this exact schema (no markdown fences, no extra commentary):
{
  "company": string | null,
  "firm_name": string | null,
  "organization_type": string | null,
  "principalArchitect": string | null,
  "employeeSize": string | null,
  "city": string | null,
  "state": string | null,
  "area": string | null,
  "zip": string | null,
  "contact_person": string | null,
  "email": string | null,
  "application_email": string | null,
  "phone": string | null,
  "website": string | null,
  "whatsapp": string | null,
  "facebook": string | null,
  "instagram": string | null,
  "linkedin": string | null,
  "twitter": string | null,
  "apply_link": string | null,
  "employment_type": string | null,
  "workplace_type": string | null,
  "tags": string[],
  "application_deadline": string | null,
  "unclear_fields": string[],
  "field_status": {
    "company": "mentioned" | "not_mentioned" | "unclear",
    "location": "mentioned" | "not_mentioned" | "unclear",
    "positions": "mentioned" | "not_mentioned" | "unclear",
    "salary": "mentioned" | "not_mentioned" | "unclear",
    "skills": "mentioned" | "not_mentioned" | "unclear",
    "experience": "mentioned" | "not_mentioned" | "unclear",
    "qualifications": "mentioned" | "not_mentioned" | "unclear",
    "contact": "mentioned" | "not_mentioned" | "unclear"
  },
  "positions": [
    {
      "position": string | null,
      "role": string | null,
      "vacancies": string | number | null,
      "experience": string[],
      "salary": string | null,
      "software": string[],
      "skills": string[],
      "qualifications": string[],
      "description": string | null
    }
  ]
}`;

class HttpError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

export async function POST(req: Request) {
  let mode = "unknown";
  let keySource = "none";

  try {
    const formData = await req.formData();
    mode = String(formData.get("mode") || "").trim();

    let apiKeyToUse = "";
    const userHeader = req.headers.get("x-user-gemini-key");

    if (userHeader) {
      const trimmedHeader = userHeader.trim();
      const isUUID =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-5][0-9a-f]{3}-[089ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          trimmedHeader
        );

      if (!isUUID) {
        keySource = "personal-header";
        apiKeyToUse = trimmedHeader;
      } else {
        keySource = "shared-db-key";
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
        const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
        const authHeader = req.headers.get("Authorization") || "";

        const supabase = process.env.SUPABASE_SERVICE_ROLE_KEY
          ? createClient(supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY)
          : createClient(supabaseUrl, anonKey, {
              global: { headers: { Authorization: authHeader } },
            });

        const { data, error } = await supabase
          .from("api_keys")
          .select("key_value")
          .eq("id", trimmedHeader)
          .single();

        if (error || !data?.key_value) {
          console.error("[extract-job] Shared key lookup failed:", {
            code: error?.code,
            message: error?.message,
          });
          throw new HttpError(
            "Assigned Shared Server key could not be found or is blocked by security rules.",
            403
          );
        }
        apiKeyToUse = data.key_value.trim();
      }
    }

    if (!apiKeyToUse) {
      keySource = "server-env";
      const envKey =
        process.env.GEMINI_API_KEY ||
        process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
        process.env.GOOGLE_API_KEY ||
        "";
      apiKeyToUse = envKey.split(",")[0].trim();
    }

    if (!apiKeyToUse) {
      throw new HttpError(
        "No Gemini API key is configured on the server. Please add a key in API Config.",
        500
      );
    }

    const parts: any[] = [];

    if (mode === "text") {
      const text = formData.get("text");
      if (typeof text !== "string" || !text.trim()) {
        throw new HttpError("Please provide job text to extract.", 400);
      }
      parts.push({
        text: `${EXTRACTION_PROMPT}\n\nSOURCE TEXT TO EXTRACT:\n${text.trim()}`,
      });
    } else if (mode === "image") {
      const file = formData.get("image");
      if (!(file instanceof File) || file.size === 0) {
        throw new HttpError("Please upload a valid image file.", 400);
      }

      const mimeType = (file.type || "").toLowerCase();
      if (mimeType && !ALLOWED_IMAGE_TYPES.has(mimeType)) {
        throw new HttpError(
          `Unsupported image format (${mimeType}). Please upload a JPG, PNG, or WebP image.`,
          400
        );
      }

      if (file.size > MAX_IMAGE_BYTES) {
        throw new HttpError(
          `Image is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Please upload an image under 4 MB.`,
          413
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      const base64String = Buffer.from(arrayBuffer).toString("base64");

      parts.push({ text: EXTRACTION_PROMPT });
      parts.push({
        inlineData: {
          mimeType: mimeType || "image/jpeg",
          data: base64String,
        },
      });
    } else if (mode === "url") {
      throw new HttpError(
        "Direct URL extraction is not supported yet. Please upload a screenshot/image or paste the job text.",
        400
      );
    } else {
      throw new HttpError("Invalid extraction mode.", 400);
    }

    const ai = new GoogleGenAI({ apiKey: apiKeyToUse });
    const modelName = "gemini-2.5-flash";

    try {
      const res = await ai.models.generateContent({
        model: modelName,
        contents: parts,
        config: {
          responseMimeType: "application/json",
          temperature: 0,
        },
      });

      const output = res.text || "";
      const cleanedText = output
        .replace(/```json/gi, "")
        .replace(/```/g, "")
        .trim();

      try {
        const json = JSON.parse(cleanedText);
        return NextResponse.json(json);
      } catch (parseErr: any) {
        console.error("[extract-job] JSON parse failure:", {
          mode,
          modelName,
          outputLength: output.length,
          error: parseErr?.message,
        });
        throw new HttpError(
          "The AI response could not be structured into valid job data. Please retry.",
          502
        );
      }
    } catch (err: any) {
      if (err instanceof HttpError) throw err;

      const msg = String(err?.message || "");
      const status = Number(err?.status || err?.code || 0);

      console.error("[extract-job] Gemini API error:", {
        mode,
        keySource,
        modelName,
        status,
        message: msg.slice(0, 300),
      });

      if (
        status === 503 ||
        msg.includes("503") ||
        msg.includes("UNAVAILABLE") ||
        msg.toLowerCase().includes("busy") ||
        msg.toLowerCase().includes("overloaded")
      ) {
        throw new HttpError(
          "Google AI servers are currently busy. Please try again in a few moments.",
          503
        );
      }

      if (
        status === 429 ||
        msg.toLowerCase().includes("quota") ||
        msg.toLowerCase().includes("rate limit") ||
        msg.includes("RESOURCE_EXHAUSTED")
      ) {
        throw new HttpError(
          "This AI server key has reached its quota limit. Please switch to another server or try Auto-Failover.",
          429
        );
      }

      if (
        status === 401 ||
        status === 403 ||
        msg.toLowerCase().includes("api key") ||
        msg.toLowerCase().includes("permission")
      ) {
        throw new HttpError(
          "The configured Gemini API key was rejected. Please verify the key in API Config.",
          401
        );
      }

      throw new HttpError(
        "AI extraction failed due to a temporary service issue. Please retry.",
        502
      );
    }
  } catch (err: any) {
    if (err instanceof HttpError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[extract-job] Unexpected error:", {
      mode,
      keySource,
      name: err?.name,
      message: err?.message,
    });
    return NextResponse.json(
      { error: "Failed to process extraction request. Please retry." },
      { status: 500 }
    );
  }
}
