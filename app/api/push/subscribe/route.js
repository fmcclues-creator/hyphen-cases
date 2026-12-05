import { db } from "../../../../lib/db";

// POST { sub:{endpoint,keys:{p256dh,auth}}, game, code, device, lang, standalone }
export async function POST(req) {
  let b; try { b = await req.json(); } catch { return Response.json({ ok: false }, { status: 400 }); }
  const sub = b && b.sub;
  if (!sub || typeof sub.endpoint !== "string" || !sub.endpoint.startsWith("https://") || !sub.keys || !sub.keys.p256dh || !sub.keys.auth)
    return Response.json({ ok: false, reason: "bad_sub" }, { status: 400 });
  const row = {
    endpoint: sub.endpoint.slice(0, 1000), p256dh: String(sub.keys.p256dh).slice(0, 200), auth: String(sub.keys.auth).slice(0, 100),
    game: String(b.game || "").slice(0, 20) || null, code: String(b.code || "").toUpperCase().slice(0, 8) || null,
    device: String(b.device || "").slice(0, 80) || null, lang: b.lang === "en" ? "en" : "ar", standalone: !!b.standalone,
    ua: (req.headers.get("user-agent") || "").slice(0, 200), updated_at: new Date().toISOString(),
  };
  const { error } = await db().from("push_subs").upsert(row, { onConflict: "endpoint" });
  if (error) return Response.json({ ok: false }, { status: 500 });
  return Response.json({ ok: true });
}

export async function DELETE(req) {
  let b; try { b = await req.json(); } catch { return Response.json({ ok: false }, { status: 400 }); }
  if (!b || !b.endpoint) return Response.json({ ok: false }, { status: 400 });
  await db().from("push_subs").delete().eq("endpoint", String(b.endpoint));
  return Response.json({ ok: true });
}
