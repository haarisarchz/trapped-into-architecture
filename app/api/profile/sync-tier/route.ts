import { NextResponse } from "next/server";
import { syncUserTier } from "@/lib/syncUserTier";

export async function POST(req: Request) {
  try {
    const { userId } = await req.json();
    if (!userId || typeof userId !== "string") {
      return NextResponse.json({ error: "userId is required." }, { status: 400 });
    }
    const result = await syncUserTier(userId);
    return NextResponse.json({ success: true, result });
  } catch (err: any) {
    console.error("POST /api/profile/sync-tier error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to sync user tier." },
      { status: 500 }
    );
  }
}
