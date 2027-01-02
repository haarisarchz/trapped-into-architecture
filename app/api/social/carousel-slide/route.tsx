import { ImageResponse } from "next/og";
import React from "react";

export const runtime = "edge";

function splitPipe(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split("||")
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind") || "cover";
  const indexLabel = searchParams.get("idx") || "";
  const totalLabel = searchParams.get("tot") || "";
  const slideCounter = indexLabel && totalLabel ? `${indexLabel} / ${totalLabel}` : "";

  const accentColor =
    kind === "quiz"
      ? "#f59e0b"
      : kind === "company"
        ? "#10b981"
        : kind === "resource"
          ? "#3b82f6"
          : "#ef4444";

  // 1. COVER SLIDE
  if (kind === "cover") {
    const tag = searchParams.get("tag") || "WEEKLY ROUNDUP";
    const title = searchParams.get("title") || "Architecture Studios Hiring Now";
    const subtitle = searchParams.get("subtitle") || "Swipe through the latest opportunities across India";
    const footer = searchParams.get("footer") || "SWIPE LEFT TO EXPLORE →";

    return new ImageResponse(
      (
        <div
          style={{
            width: "1080px",
            height: "1350px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#0a0a0a",
            color: "#ffffff",
            padding: "84px",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div
              style={{
                display: "flex",
                backgroundColor: accentColor,
                color: "#ffffff",
                fontSize: "24px",
                fontWeight: 800,
                letterSpacing: "3px",
                padding: "14px 28px",
                borderRadius: "999px",
              }}
            >
              {tag.toUpperCase()}
            </div>
            <div style={{ display: "flex", fontSize: "24px", fontWeight: 700, color: "#a3a3a3" }}>
              TRAPPED INTO ARCHITECTURE
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "36px" }}>
            <div
              style={{
                display: "flex",
                width: "110px",
                height: "8px",
                backgroundColor: accentColor,
              }}
            />
            <div
              style={{
                display: "flex",
                fontSize: "76px",
                fontWeight: 900,
                lineHeight: 1.08,
                letterSpacing: "-2px",
                color: "#ffffff",
              }}
            >
              {title}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "34px",
                fontWeight: 500,
                lineHeight: 1.4,
                color: "#d4d4d4",
              }}
            >
              {subtitle}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderTop: "2px solid #262626",
              paddingTop: "36px",
            }}
          >
            <div style={{ display: "flex", fontSize: "28px", fontWeight: 800, color: accentColor }}>
              {footer}
            </div>
            <div style={{ display: "flex", fontSize: "24px", color: "#737373" }}>
              trappedintoarchitecture.com
            </div>
          </div>
        </div>
      ),
      { width: 1080, height: 1350 }
    );
  }

  // 2. JOB SUMMARY SLIDE
  if (kind === "job") {
    const firm = searchParams.get("firm") || "Architecture Studio";
    const location = searchParams.get("location") || "India";
    const positions = splitPipe(searchParams.get("positions"));
    const exp = searchParams.get("exp") || "";

    return new ImageResponse(
      (
        <div
          style={{
            width: "1080px",
            height: "1350px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#fafafa",
            color: "#111111",
            padding: "80px",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div
              style={{
                display: "flex",
                fontSize: "24px",
                fontWeight: 800,
                letterSpacing: "2px",
                color: "#dc2626",
              }}
            >
              NOW HIRING
            </div>
            {slideCounter && (
              <div
                style={{
                  display: "flex",
                  fontSize: "24px",
                  fontWeight: 700,
                  color: "#525252",
                  backgroundColor: "#e5e5e5",
                  padding: "10px 22px",
                  borderRadius: "999px",
                }}
              >
                {slideCounter}
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#ffffff",
              border: "2px solid #e5e5e5",
              borderRadius: "36px",
              padding: "64px",
              gap: "32px",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ display: "flex", fontSize: "52px", fontWeight: 900, lineHeight: 1.12, color: "#0a0a0a" }}>
                {firm}
              </div>
              <div style={{ display: "flex", fontSize: "30px", fontWeight: 700, color: "#525252" }}>
                📍 {location}
              </div>
            </div>

            <div style={{ display: "flex", width: "100%", height: "2px", backgroundColor: "#f0f0f0" }} />

            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              <div style={{ display: "flex", fontSize: "24px", fontWeight: 800, color: "#737373", letterSpacing: "1.5px" }}>
                OPEN POSITIONS
              </div>
              {positions.slice(0, 5).map((pos, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    fontSize: "34px",
                    fontWeight: 700,
                    color: "#171717",
                    backgroundColor: "#f5f5f5",
                    padding: "20px 28px",
                    borderRadius: "18px",
                  }}
                >
                  {`${idx + 1}. ${pos}`}
                </div>
              ))}
            </div>

            {exp && (
              <div style={{ display: "flex", fontSize: "26px", fontWeight: 600, color: "#dc2626" }}>
                Experience: {exp}
              </div>
            )}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", fontSize: "26px", fontWeight: 700, color: "#111111" }}>
              Apply via Link in Bio →
            </div>
            <div style={{ display: "flex", fontSize: "22px", fontWeight: 600, color: "#737373" }}>
              TRAPPED INTO ARCHITECTURE
            </div>
          </div>
        </div>
      ),
      { width: 1080, height: 1350 }
    );
  }

  // 3. NEW COMPANY SPOTLIGHT SLIDE
  if (kind === "company") {
    const firm = searchParams.get("firm") || "Architecture Studio";
    const location = searchParams.get("location") || "India";
    const orgType = searchParams.get("orgType") || "Architecture & Design Practice";
    const principal = searchParams.get("principal") || "";
    const handle = searchParams.get("handle") || "";

    return new ImageResponse(
      (
        <div
          style={{
            width: "1080px",
            height: "1350px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#062c22",
            color: "#ffffff",
            padding: "80px",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div
              style={{
                display: "flex",
                fontSize: "24px",
                fontWeight: 800,
                letterSpacing: "2px",
                color: "#6ee7b7",
              }}
            >
              STUDIO DIRECTORY
            </div>
            {slideCounter && (
              <div
                style={{
                  display: "flex",
                  fontSize: "24px",
                  fontWeight: 700,
                  color: "#ecfdf5",
                  backgroundColor: "#064e3b",
                  padding: "10px 22px",
                  borderRadius: "999px",
                }}
              >
                {slideCounter}
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#064e3b",
              border: "2px solid #10b981",
              borderRadius: "36px",
              padding: "64px",
              gap: "30px",
            }}
          >
            <div style={{ display: "flex", fontSize: "26px", fontWeight: 700, color: "#6ee7b7" }}>
              {orgType.toUpperCase()}
            </div>
            <div style={{ display: "flex", fontSize: "58px", fontWeight: 900, lineHeight: 1.1, color: "#ffffff" }}>
              {firm}
            </div>
            <div style={{ display: "flex", fontSize: "32px", fontWeight: 600, color: "#d1fae5" }}>
              📍 {location}
            </div>
            {principal && (
              <div style={{ display: "flex", fontSize: "28px", fontWeight: 500, color: "#a7f3d0" }}>
                Principal: {principal}
              </div>
            )}
            {handle && (
              <div
                style={{
                  display: "flex",
                  alignSelf: "flex-start",
                  fontSize: "28px",
                  fontWeight: 800,
                  color: "#064e3b",
                  backgroundColor: "#6ee7b7",
                  padding: "14px 28px",
                  borderRadius: "16px",
                  marginTop: "12px",
                }}
              >
                @{handle}
              </div>
            )}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", fontSize: "26px", fontWeight: 700, color: "#a7f3d0" }}>
              Explore Studio Profile on Site →
            </div>
            <div style={{ display: "flex", fontSize: "22px", fontWeight: 600, color: "#6ee7b7" }}>
              TRAPPED INTO ARCHITECTURE
            </div>
          </div>
        </div>
      ),
      { width: 1080, height: 1350 }
    );
  }

  // 4. RESOURCES CARD SLIDE
  if (kind === "resource") {
    const badge = searchParams.get("badge") || "ARCHITECTURE GUIDE";
    const title = searchParams.get("title") || "Iconic Architecture Resource";
    const summary = searchParams.get("summary") || "";
    const points = splitPipe(searchParams.get("points"));

    return new ImageResponse(
      (
        <div
          style={{
            width: "1080px",
            height: "1350px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#eff6ff",
            color: "#0f172a",
            padding: "80px",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div
              style={{
                display: "flex",
                fontSize: "22px",
                fontWeight: 800,
                letterSpacing: "2px",
                color: "#ffffff",
                backgroundColor: "#1d4ed8",
                padding: "12px 24px",
                borderRadius: "999px",
              }}
            >
              {badge.toUpperCase()}
            </div>
            {slideCounter && (
              <div
                style={{
                  display: "flex",
                  fontSize: "24px",
                  fontWeight: 700,
                  color: "#1e3a8a",
                  backgroundColor: "#dbeafe",
                  padding: "10px 22px",
                  borderRadius: "999px",
                }}
              >
                {slideCounter}
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#ffffff",
              border: "2px solid #bfdbfe",
              borderRadius: "36px",
              padding: "60px",
              gap: "28px",
            }}
          >
            <div style={{ display: "flex", fontSize: "50px", fontWeight: 900, lineHeight: 1.12, color: "#0f172a" }}>
              {title}
            </div>
            {summary && (
              <div style={{ display: "flex", fontSize: "30px", lineHeight: 1.4, color: "#334155" }}>
                {summary}
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginTop: "8px" }}>
              {points.slice(0, 4).map((pt, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    fontSize: "28px",
                    fontWeight: 700,
                    color: "#1e40af",
                    backgroundColor: "#eff6ff",
                    padding: "18px 24px",
                    borderRadius: "16px",
                  }}
                >
                  • {pt}
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", fontSize: "26px", fontWeight: 700, color: "#1d4ed8" }}>
              Save for Exam & Studio Prep 📌
            </div>
            <div style={{ display: "flex", fontSize: "22px", fontWeight: 600, color: "#475569" }}>
              trappedintoarchitecture.com/resources
            </div>
          </div>
        </div>
      ),
      { width: 1080, height: 1350 }
    );
  }

  // 5. WEEKLY QUIZ QUESTION SLIDE
  if (kind === "quiz") {
    const quizTitle = searchParams.get("quizTitle") || "WEEKLY QUIZ";
    const question = searchParams.get("question") || "Test your architecture knowledge!";
    const options = splitPipe(searchParams.get("options"));
    const letters = ["A", "B", "C", "D"];

    return new ImageResponse(
      (
        <div
          style={{
            width: "1080px",
            height: "1350px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#18181b",
            color: "#ffffff",
            padding: "80px",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div
              style={{
                display: "flex",
                fontSize: "22px",
                fontWeight: 800,
                letterSpacing: "2px",
                color: "#18181b",
                backgroundColor: "#fbbf24",
                padding: "12px 24px",
                borderRadius: "999px",
              }}
            >
              {quizTitle.toUpperCase()}
            </div>
            {slideCounter && (
              <div
                style={{
                  display: "flex",
                  fontSize: "24px",
                  fontWeight: 700,
                  color: "#f4f4f5",
                  backgroundColor: "#27272a",
                  padding: "10px 22px",
                  borderRadius: "999px",
                }}
              >
                {slideCounter}
              </div>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "36px" }}>
            <div style={{ display: "flex", fontSize: "44px", fontWeight: 800, lineHeight: 1.25, color: "#ffffff" }}>
              {question}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              {options.slice(0, 4).map((opt, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "20px",
                    backgroundColor: "#27272a",
                    border: "2px solid #3f3f46",
                    borderRadius: "20px",
                    padding: "24px 28px",
                    fontSize: "30px",
                    fontWeight: 700,
                    color: "#fafafa",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      width: "48px",
                      height: "48px",
                      borderRadius: "999px",
                      backgroundColor: "#fbbf24",
                      color: "#18181b",
                      fontSize: "24px",
                      fontWeight: 900,
                    }}
                  >
                    {letters[idx] || idx + 1}
                  </div>
                  <div style={{ display: "flex" }}>{opt}</div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", fontSize: "26px", fontWeight: 800, color: "#fbbf24" }}>
              Comment your answer below! 👇
            </div>
            <div style={{ display: "flex", fontSize: "22px", color: "#a1a1aa" }}>
              trappedintoarchitecture.com/quizzes
            </div>
          </div>
        </div>
      ),
      { width: 1080, height: 1350 }
    );
  }

  // 6. CLOSING CTA SLIDE
  const ctaTitle = searchParams.get("title") || "Tap Link in Bio to Apply";
  const ctaSub = searchParams.get("subtitle") || "Explore Jobs, Internships, Studios, Resources & Quizzes — all in one place.";
  return new ImageResponse(
    (
      <div
        style={{
          width: "1080px",
          height: "1350px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0a0a0a",
          color: "#ffffff",
          padding: "84px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: "24px", fontWeight: 800, letterSpacing: "2px", color: "#a3a3a3" }}>
          TRAPPED INTO ARCHITECTURE
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
          <div style={{ display: "flex", fontSize: "68px", fontWeight: 900, lineHeight: 1.1 }}>{ctaTitle}</div>
          <div style={{ display: "flex", fontSize: "34px", lineHeight: 1.4, color: "#d4d4d4" }}>{ctaSub}</div>
          <div
            style={{
              display: "flex",
              alignSelf: "flex-start",
              backgroundColor: "#ffffff",
              color: "#0a0a0a",
              fontSize: "30px",
              fontWeight: 900,
              padding: "22px 42px",
              borderRadius: "20px",
              marginTop: "16px",
            }}
          >
            www.trappedintoarchitecture.com
          </div>
        </div>
        <div style={{ display: "flex", fontSize: "26px", fontWeight: 700, color: "#a3a3a3" }}>
          Save • Share • Follow for Daily Updates
        </div>
      </div>
    ),
    { width: 1080, height: 1350 }
  );
}
