// The public VAPID key, or empty — the game only asks for notification permission when a key exists.
export async function GET() {
  return Response.json({ key: process.env.VAPID_PUBLIC_KEY || "" }, { headers: { "cache-control": "no-store" } });
}
