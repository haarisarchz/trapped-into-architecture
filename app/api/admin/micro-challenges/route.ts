import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  buildMicroChallengeDraft,
  loadCatalogBuildings,
  MicroActivityType,
  MicroDifficulty,
} from "@/lib/microChallenges";
import { notifyIndexNow } from "@/lib/indexnow";
import { verifyAdminRequest } from "@/lib/adminAuth";

const FORMAT_ROTATION: MicroActivityType[] = [
  "sliding_puzzle",
  "guess_building",
  "guess_architect",
  "style_match",
  "plan_recognition",
];

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  }
  try {
    const buildings = await loadCatalogBuildings();
    const { data: challenges, error } = await supabaseAdmin
      .from("micro_challenges")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error && error.message?.toLowerCase().includes("micro_challenges")) {
      return NextResponse.json({
        success: true,
        needsMigration: true,
        challenges: [],
        buildings: buildings.map((b) => ({
          id: b.id,
          name: b.name,
          city: b.city,
          country: b.country,
          hasPlan: Boolean(b.planUrl || b.sectionUrl),
        })),
        readiness: {
          totalBuildings: buildings.length,
          withPhotos: buildings.filter((b) => b.buildingPhoto).length,
          withDrawings: buildings.filter((b) => b.planUrl || b.sectionUrl).length,
          withFacts: buildings.filter((b) => b.facts.length > 0).length,
        },
      });
    }

    const { data: attempts } = await supabaseAdmin
      .from("micro_challenge_attempts")
      .select("challenge_id, completed, is_correct, moves_used, time_taken_seconds, source_channel");

    const statsByChallenge: Record<
      string,
      { total: number; completed: number; correct: number; avgMoves: number }
    > = {};
    (attempts || []).forEach((a: any) => {
      if (!statsByChallenge[a.challenge_id]) {
        statsByChallenge[a.challenge_id] = { total: 0, completed: 0, correct: 0, avgMoves: 0 };
      }
      const s = statsByChallenge[a.challenge_id];
      s.total += 1;
      if (a.completed) s.completed += 1;
      if (a.is_correct) s.correct += 1;
      if (a.moves_used > 0) {
        s.avgMoves = Math.round(((s.avgMoves * (s.total - 1)) + a.moves_used) / s.total);
      }
    });

    return NextResponse.json({
      success: true,
      needsMigration: false,
      challenges: (challenges || []).map((c: any) => ({
        ...c,
        stats: statsByChallenge[c.id] || { total: 0, completed: 0, correct: 0, avgMoves: 0 },
      })),
      buildings: buildings.map((b) => ({
        id: b.id,
        name: b.name,
        city: b.city,
        country: b.country,
        hasPlan: Boolean(b.planUrl || b.sectionUrl),
      })),
      readiness: {
        totalBuildings: buildings.length,
        withPhotos: buildings.filter((b) => b.buildingPhoto).length,
        withDrawings: buildings.filter((b) => b.planUrl || b.sectionUrl).length,
        withFacts: buildings.filter((b) => b.facts.length > 0).length,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load micro challenges" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  }
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "");

    if (action === "generate_batch") {
      const count = Math.min(Math.max(Number(body?.count || 3), 1), 7);
      const difficulty = (body?.difficulty || "medium") as MicroDifficulty;
      const buildings = await loadCatalogBuildings();
      if (buildings.length === 0) {
        return NextResponse.json({ error: "No buildings found in architecture_catalog." }, { status: 400 });
      }

      const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
      const { data: recent } = await supabaseAdmin
        .from("micro_challenges")
        .select("building_id, activity_type, created_at")
        .gte("created_at", twoWeeksAgo)
        .order("created_at", { ascending: false });

      const recentBuildingIds = new Set((recent || []).map((r: any) => r.building_id));
      let lastType = recent?.[0]?.activity_type || "";

      const eligible = buildings.filter((b) => !recentBuildingIds.has(b.id));
      const pool = eligible.length >= count ? eligible : buildings;

      const drafts: any[] = [];
      const usedInBatch = new Set<string>();

      for (let i = 0; i < count; i++) {
        // Rotate format without repeating consecutively
        const nextFormats = FORMAT_ROTATION.filter((f) => f !== lastType);
        let chosenFormat = nextFormats[i % nextFormats.length] || "sliding_puzzle";

        // Pick building compatible with chosenFormat
        let candidates = pool.filter((b) => !usedInBatch.has(b.id));
        if (chosenFormat === "plan_recognition") {
          const planCandidates = candidates.filter((b) => b.planUrl || b.sectionUrl);
          if (planCandidates.length > 0) {
            candidates = planCandidates;
          } else {
            chosenFormat = "guess_building";
          }
        }
        const building =
          candidates[Math.floor(Math.random() * candidates.length)] ||
          buildings[i % buildings.length];
        usedInBatch.add(building.id);
        lastType = chosenFormat;

        const schedDate = new Date(Date.now() + i * 2 * 24 * 60 * 60 * 1000)
          .toISOString()
          .slice(0, 10);
        drafts.push(
          buildMicroChallengeDraft(building, buildings, chosenFormat, difficulty, schedDate)
        );
      }

      const { data: inserted, error } = await supabaseAdmin
        .from("micro_challenges")
        .insert(drafts)
        .select();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, created: inserted?.length || 0, challenges: inserted });
    }

    if (action === "generate_one") {
      const buildings = await loadCatalogBuildings();
      const building =
        buildings.find((b) => b.id === body?.buildingId) ||
        buildings[Math.floor(Math.random() * buildings.length)];
      if (!building) {
        return NextResponse.json({ error: "Building not found." }, { status: 404 });
      }
      let activityType = (body?.activityType || "sliding_puzzle") as MicroActivityType;
      if (activityType === "plan_recognition" && !building.planUrl && !building.sectionUrl) {
        activityType = "guess_building";
      }
      const difficulty = (body?.difficulty || "medium") as MicroDifficulty;
      const draft = buildMicroChallengeDraft(
        building,
        buildings,
        activityType,
        difficulty,
        body?.scheduledFor
      );

      const { data: inserted, error } = await supabaseAdmin
        .from("micro_challenges")
        .insert(draft)
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, challenge: inserted });
    }

    if (action === "update_status") {
      const id = String(body?.id || "");
      const status = String(body?.status || "");
      if (!id || !["draft", "approved", "published", "archived"].includes(status)) {
        return NextResponse.json({ error: "Invalid id or status" }, { status: 400 });
      }
      const updates: any = { status };
      if (status === "published") updates.published_at = new Date().toISOString();

      const { data: updated, error } = await supabaseAdmin
        .from("micro_challenges")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      if (status === "published" && updated?.slug) {
        void notifyIndexNow([`/c/${updated.slug}`, "/resources", "/resources/landmarks"]);
      }
      return NextResponse.json({ success: true, challenge: updated });
    }

    if (action === "mark_reveal_shared") {
      const id = String(body?.id || "");
      const { data: updated, error } = await supabaseAdmin
        .from("micro_challenges")
        .update({ reveal_published_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      if (status === "published" && updated?.slug) {
        void notifyIndexNow([`/c/${updated.slug}`, "/resources", "/resources/landmarks"]);
      }
      return NextResponse.json({ success: true, challenge: updated });
    }

    if (action === "regenerate") {
      const id = String(body?.id || "");
      const { data: existing } = await supabaseAdmin
        .from("micro_challenges")
        .select("*")
        .eq("id", id)
        .single();
      if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

      const buildings = await loadCatalogBuildings();
      const building = buildings.find((b) => b.id === existing.building_id) || buildings[0];
      const fresh = buildMicroChallengeDraft(
        building,
        buildings,
        existing.activity_type as MicroActivityType,
        (existing.difficulty || "medium") as MicroDifficulty,
        existing.scheduled_for
      );

      const { data: updated, error } = await supabaseAdmin
        .from("micro_challenges")
        .update({
          stage1_payload: fresh.stage1_payload,
          stage2_payload: fresh.stage2_payload,
          social_copy: fresh.social_copy,
        })
        .eq("id", id)
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      if (status === "published" && updated?.slug) {
        void notifyIndexNow([`/c/${updated.slug}`, "/resources", "/resources/landmarks"]);
      }
      return NextResponse.json({ success: true, challenge: updated });
    }

    if (action === "delete") {
      const id = String(body?.id || "");
      const { error } = await supabaseAdmin.from("micro_challenges").delete().eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Server error" },
      { status: 500 }
    );
  }
}
