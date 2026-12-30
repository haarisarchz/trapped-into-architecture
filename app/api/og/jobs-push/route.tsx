import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";

export const runtime = "edge";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const countNum = Number(searchParams.get("count") || "0");
  const headline =
    countNum > 0
      ? `${countNum} New Architecture ${countNum === 1 ? "Job" : "Jobs"} Today`
      : "New Architecture Jobs Today";

  return new ImageResponse(
    (
      <div
        style={{
          width: "720px",
          height: "360px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "28px 34px",
          background: "linear-gradient(135deg, #06281e 0%, #0f172a 60%, #111827 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
          border: "2px solid rgba(52, 211, 153, 0.35)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "15px",
            fontWeight: 800,
            letterSpacing: "0.08em",
            color: "#34d399",
          }}
        >
          <span>TI2A • TRAPPED INTO ARCHITECTURE</span>
        </div>

        <div
          style={{
            display: "flex",
            fontSize: "34px",
            fontWeight: 900,
            lineHeight: 1.25,
            color: "#ffffff",
          }}
        >
          {headline}
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div
            style={{
              display: "flex",
              padding: "10px 16px",
              borderRadius: "12px",
              background: "rgba(52, 211, 153, 0.18)",
              border: "1.5px solid rgba(52, 211, 153, 0.55)",
              color: "#a7f3d0",
              fontSize: "17px",
              fontWeight: 700,
            }}
          >
            🏢 Studios Hiring
          </div>
          <div
            style={{
              display: "flex",
              padding: "10px 16px",
              borderRadius: "12px",
              background: "rgba(56, 189, 248, 0.18)",
              border: "1.5px solid rgba(56, 189, 248, 0.55)",
              color: "#bae6fd",
              fontSize: "17px",
              fontWeight: 700,
            }}
          >
            🇮🇳 Pan-India Openings
          </div>
          <div
            style={{
              display: "flex",
              padding: "10px 16px",
              borderRadius: "12px",
              background: "#34d399",
              color: "#06281e",
              fontSize: "17px",
              fontWeight: 800,
            }}
          >
            Tap to Browse →
          </div>
        </div>
      </div>
    ),
    {
      width: 720,
      height: 360,
    }
  );
}
