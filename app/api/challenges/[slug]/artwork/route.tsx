import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { ACTIVITY_LABELS, MicroActivityType } from "@/lib/microChallenges";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const format = req.nextUrl.searchParams.get("format") === "story" ? "story" : "feed";
  const width = 1080;
  const height = format === "story" ? 1920 : 1080;

  const { data: challenge } = await supabaseAdmin
    .from("micro_challenges")
    .select("*")
    .eq("slug", slug)
    .single();

  const stage1 = (challenge?.stage1_payload || {}) as any;
  const rawImage = String(stage1.image_url || "/icon.png");
  const imageUrl = rawImage.startsWith("http")
    ? rawImage
    : `https://trappedintoarchitecture.com${rawImage.startsWith("/") ? rawImage : `/${rawImage}`}`;

  const label =
    ACTIVITY_LABELS[(challenge?.activity_type || "guess_building") as MicroActivityType] ||
    "Architecture Micro-Challenge";
  const question = String(stage1.question || "Test your architecture knowledge on TI2A!");
  const options: string[] = Array.isArray(stage1.options) ? stage1.options.slice(0, 4) : [];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#09090b",
          color: "#ffffff",
          padding: format === "story" ? "84px 64px" : "56px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Brand Bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              backgroundColor: "#f59e0b",
              color: "#09090b",
              padding: "12px 24px",
              borderRadius: "999px",
              fontSize: format === "story" ? 28 : 22,
              fontWeight: 800,
            }}
          >
            {label}
          </div>
          <div
            style={{
              fontSize: format === "story" ? 28 : 22,
              fontWeight: 700,
              color: "#a1a1aa",
            }}
          >
            TI2A.COM
          </div>
        </div>

        {/* Building / Drawing Image */}
        <div
          style={{
            display: "flex",
            width: "100%",
            height: format === "story" ? 820 : 480,
            borderRadius: "32px",
            overflow: "hidden",
            border: "4px solid #27272a",
            backgroundColor: "#18181b",
          }}
        >
          <img
            src={imageUrl}
            alt="Architecture Challenge"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        </div>

        {/* Question + Options */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: format === "story" ? 46 : 34,
              fontWeight: 800,
              lineHeight: 1.2,
              color: "#fafafa",
            }}
          >
            {question}
          </div>

          {options.length > 0 ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "14px" }}>
              {options.map((opt, idx) => (
                <div
                  key={idx}
                  style={{
                    width: "48%",
                    backgroundColor: "#18181b",
                    border: "2px solid #3f3f46",
                    borderRadius: "18px",
                    padding: format === "story" ? "20px 24px" : "14px 18px",
                    fontSize: format === "story" ? 26 : 20,
                    fontWeight: 700,
                    color: "#e4e4e7",
                  }}
                >
                  {["A", "B", "C", "D"][idx]}. {opt}
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                backgroundColor: "#18181b",
                border: "2px solid #f59e0b",
                borderRadius: "20px",
                padding: "22px 28px",
                fontSize: format === "story" ? 30 : 24,
                fontWeight: 700,
                color: "#fcd34d",
              }}
            >
              3×3 Sliding Puzzle — Solve it interactively on Trapped Into Architecture!
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "2px solid #27272a",
            paddingTop: "24px",
            fontSize: format === "story" ? 26 : 20,
            color: "#fbbf24",
            fontWeight: 700,
          }}
        >
          <span>Trapped Into Architecture</span>
          <span>Play &amp; Reveal → trappedintoarchitecture.com</span>
        </div>
      </div>
    ),
    { width, height }
  );
}
