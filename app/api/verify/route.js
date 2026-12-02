import { db } from "../../../lib/db";

// The game calls this: POST { code, device }
// Returns { ok:true, expires_at } or { ok:false, reason }
export async function POST(req) {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  let body;
  try { body = await req.json(); } catch { return Response.json({ ok: false, reason: "bad_request" }, { status: 400, headers: cors }); }
  const code = String(body.code || "").trim().toUpperCase().replace(/\s+/g, "");
  const device = String(body.device || "").slice(0, 80);
  const game = String(body.game || "").slice(0, 20);
  if (!/^[A-Z]{3}-?\d{4}$/.test(code)) return Response.json({ ok: false, reason: "format" }, { headers: cors });
  const norm = code.includes("-") ? code : code.slice(0, 3) + "-" + code.slice(3);

  const client = db();
  const { data: row } = await client.from("codes").select("*").eq("code", norm).maybeSingle();
  if (!row) return Response.json({ ok: false, reason: "not_found" }, { headers: cors });
  // The other code of the same purchase (a bundle), if there is one and it is still unused —
  // so a team that typed their spent خالد code on the الشاليه gate can be pointed at the right one.
  const sibling = async () => {
    if (!row.order_id) return null;
    const { data: sib } = await client.from("codes").select("game,activated_at").eq("order_id", row.order_id).neq("code", norm).maybeSingle();
    return sib ? { game: sib.game, unused: !sib.activated_at } : null;
  };
  if (game && row.game && row.game !== game) {
    const { data: gs0 } = await client.from("game_state").select("state").eq("code", norm).eq("game", row.game).maybeSingle();
    return Response.json({ ok: false, reason: "wrong_game", game: row.game, finished: Number(gs0?.state?.done) > 0, sibling: await sibling() }, { headers: cors });
  }

  // An unused code never expires. Once a team opens it they have PLAY_DAYS to finish.
  // activated_at is stamped on the first phone; older codes fall back to their first play.
  const PLAY_DAYS = 4;
  const playUntil = (activatedAt) => {
    const a = activatedAt ? new Date(activatedAt).getTime() : 0;
    return a ? a + PLAY_DAYS * 86400e3 : new Date('2099-01-01').getTime();
  };

  // One code = one team. The team can open it on up to DEVICES phones (they share progress);
  // `uses` counts activated teams against max_uses, not phones.
  // Six is what the game promises a team. We allow a few more before refusing,
  // because a phone that reopens the link from WhatsApp can still arrive as a
  // stranger, and locking a paying team out is worse than an extra slot.
  const DEVICES = 10;
  const { data: plays } = await client.from("plays").select("device,started_at").eq("code", norm).order("started_at", { ascending: true });
  const devices = [...new Set((plays || []).map((p) => p.device))];
  let activatedAt = row.activated_at || (plays && plays[0] ? plays[0].started_at : null);
  if (activatedAt && Date.now() > playUntil(activatedAt)) {
    return Response.json({ ok: false, reason: "expired", why: "window" }, { headers: cors });
  }
  if (!devices.includes(device)) {
    if (devices.length === 0 && row.uses >= row.max_uses) return Response.json({ ok: false, reason: "used" }, { headers: cors });
    // once the team has solved the case the code is spent: no new phones can join
    const { data: gs } = await client.from("game_state").select("state,updated_at").eq("code", norm).eq("game", row.game || "khalid").maybeSingle();
    if (gs?.state && Number(gs.state.done) > 0) return Response.json({ ok: false, reason: "finished", game: row.game, sibling: await sibling() }, { headers: cors });
    // and new phones can only join during the first JOIN_HOURS after the team pressed start.
    // codes.join_until overrides that deadline for one team — used to give a team longer
    // without touching the progress they already have.
    const JOIN_HOURS = 3;
    const startedAt = Number(gs?.state?.start) || 0;
    const joinUntil = row.join_until ? new Date(row.join_until).getTime()
      : (startedAt ? startedAt + JOIN_HOURS * 3600e3 : 0);
    if (joinUntil && Date.now() > joinUntil) {
      // A "peek" is not a play: if the team's last save came within PEEK_MIN of pressing start
      // (someone opened the code to check it works, then came back another day), the window
      // does not count against them. Their real session starts now, so the window restarts too.
      const PEEK_MIN = 5;
      const lastSave = gs?.updated_at ? new Date(gs.updated_at).getTime() : 0;
      const peeked = startedAt && lastSave && (lastSave - startedAt) < PEEK_MIN * 60e3;
      if (!peeked) return Response.json({ ok: false, reason: "late" }, { headers: cors });
      await client.from("codes").update({ join_until: new Date(Date.now() + JOIN_HOURS * 3600e3).toISOString() }).eq("code", norm);
    }
    if (devices.length >= DEVICES) return Response.json({ ok: false, reason: "devices" }, { headers: cors });
    if (devices.length === 0) {
      activatedAt = new Date().toISOString();
      await client.from("codes").update({ uses: row.uses + 1, activated_at: activatedAt }).eq("code", norm);
    }
    await client.from("plays").insert({ code: norm, device });
  }
  if (activatedAt && !row.activated_at) await client.from("codes").update({ activated_at: activatedAt }).eq("code", norm);
  return Response.json({ ok: true, expires_at: new Date(playUntil(activatedAt)).toISOString(), game: row.game, devices: Math.max(1, devices.length + (devices.includes(device) ? 0 : 1)), max_devices: DEVICES }, { headers: cors });
}

export async function OPTIONS() {
  return new Response(null, { headers: {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  }});
}
