import { NextRequest, NextResponse } from "next/server";
import dns from "dns";

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();
    const trimmed = String(email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
      return NextResponse.json({ valid: false, message: "Please enter a valid email address." }, { status: 400 });
    }
    const domain = trimmed.split("@")[1];
    try {
      const records = await dns.promises.resolveMx(domain);
      if (!records || records.length === 0) {
        return NextResponse.json({ valid: false, message: "This email domain does not appear to accept mail. Please check for typos." }, { status: 400 });
      }
    } catch {
      return NextResponse.json({ valid: false, message: "This email domain does not appear to exist. Please check for typos." }, { status: 400 });
    }
    return NextResponse.json({ valid: true });
  } catch {
    return NextResponse.json({ valid: false, message: "Invalid request." }, { status: 400 });
  }
}
