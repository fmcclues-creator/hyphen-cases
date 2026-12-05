import { db } from "../../../../lib/db";

// Admin only. POST { title, body, url, tag, game?, code?, lang?, test?: endpoint }
// Sends to every saved subscription (filtered by game / code / lang when given).
// Needs VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT (mailto:…) in the environment.
function authed(req) { return (req.headers.get("authorization") || "") === `Bearer ${process.env.ADMIN_PASSWORD}`; }

export async function POST(req) {
  if (!authed(req)) return Response.json({ ok: false }, { status: 401 });
  const pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY, subj = process.env.VAPID_SUBJECT || "mailto:hello@hyphen-eventskw.com";
  if (!pub || !priv) return Response.json({ ok: false, reason: "no_vapid" }, { status: 503 });
  const b = await req.json().catch(() => ({}));
  const payload = JSON.stringify({ title: String(b.title || "قضايا HYPHEN").slice(0, 80), body: String(b.body || "").slice(0, 300), url: String(b.url || "/").slice(0, 300), tag: b.tag ? String(b.tag).slice(0, 40) : undefined });

  let q = db().from("push_subs").select("endpoint,p256dh,auth");
  if (b.test) q = q.eq("endpoint", String(b.test));
  if (b.game) q = q.eq("game", String(b.game));
  if (b.code) q = q.eq("code", String(b.code).toUpperCase());
  if (b.lang) q = q.eq("lang", String(b.lang));
  const { data: subs } = await q.limit(5000);
  if (!subs || !subs.length) return Response.json({ ok: true, sent: 0, gone: 0 });

  const webpush = (await import("web-push")).default;
  webpush.setVapidDetails(subj, pub, priv);
  let sent = 0; const gone = [];
  await Promise.all(subs.map(async (s) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 }); sent++; }
    catch (e) { if (e && (e.statusCode === 404 || e.statusCode === 410)) gone.push(s.endpoint); }
  }));
  if (gone.length) await db().from("push_subs").delete().in("endpoint", gone);
  return Response.json({ ok: true, sent, gone: gone.length });
}
