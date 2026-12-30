import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";

export const runtime = "edge";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const q = (searchParams.get("q") || "Which architect famously designed Fallingwater?").slice(0, 120);
  const a = (searchParams.get("a") || "Frank Lloyd Wright").slice(0, 26);
  const b = (searchParams.get("b") || "Le Corbusier").slice(0, 26);
  const c = (searchParams.get("c") || "Mies van der Rohe").slice(0, 26);
  const img = searchParams.get("img") || "";
  const isVisualOpts = searchParams.get("visual") === "1";

  return new ImageResponse(
    (
      <div
        style={{
          width: "720px",
          height: "360px",
          display: "flex",
          flexDirection: "row",
          gap: "20px",
          padding: "24px 28px",
          background: "linear-gradient(135deg, #0f172a 0%, #1e293b 55%, #111827 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
          border: "2px solid rgba(251, 191, 36, 0.35)",
        }}
      >
        {img ? (
          <div
            style={{
              display: "flex",
              width: "230px",
              height: "308px",
              borderRadius: "16px",
              overflow: "hidden",
              border: "2px solid rgba(251, 191, 36, 0.4)",
              flexShrink: 0,
            }}
          >
            <img
              src={img}
              alt="Quiz Landmark"
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>
        ) : null}

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            flex: 1,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "14px",
              fontWeight: 800,
              letterSpacing: "0.08em",
              color: "#fbbf24",
            }}
          >
            <span>TI2A • TRAPPED INTO ARCHITECTURE</span>
          </div>

          <div
            style={{
              display: "flex",
              fontSize: img ? "23px" : "27px",
              fontWeight: 800,
              lineHeight: 1.3,
              color: "#ffffff",
            }}
          >
            {q}
          </div>

          {isVisualOpts ? (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  padding: "11px 22px",
                  borderRadius: "12px",
                  background: "#fbbf24",
                  color: "#0f172a",
                  fontSize: "18px",
                  fontWeight: 900,
                }}
              >
                Play Now →
              </div>
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  padding: "9px 14px",
                  borderRadius: "12px",
                  background: "rgba(251, 191, 36, 0.18)",
                  border: "1.5px solid rgba(251, 191, 36, 0.55)",
                  color: "#fde68a",
                  fontSize: "17px",
                  fontWeight: 700,
                }}
              >
                {`A) ${a}`}
              </div>
              <div
                style={{
                  display: "flex",
                  padding: "9px 14px",
                  borderRadius: "12px",
                  background: "rgba(56, 189, 248, 0.18)",
                  border: "1.5px solid rgba(56, 189, 248, 0.55)",
                  color: "#bae6fd",
                  fontSize: "17px",
                  fontWeight: 700,
                }}
              >
                {`B) ${b}`}
              </div>
              <div
                style={{
                  display: "flex",
                  padding: "9px 14px",
                  borderRadius: "12px",
                  background: "rgba(52, 211, 153, 0.18)",
                  border: "1.5px solid rgba(52, 211, 153, 0.55)",
                  color: "#a7f3d0",
                  fontSize: "17px",
                  fontWeight: 700,
                }}
              >
                {`C) ${c}`}
              </div>
            </div>
          )}
        </div>
      </div>
    ),
    {
      width: 720,
      height: 360,
    }
  );
}
