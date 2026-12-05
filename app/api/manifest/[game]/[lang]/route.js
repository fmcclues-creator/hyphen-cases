// A web-app manifest that carries the team code to the installed copy.
// On iPhone the home-screen app does not share Safari's storage, so without this the
// team would land on the code screen again; with it Safari's "Add to Home Screen"
// records start_url = /game#code=XXX-0000&dev=<this phone>, and the app opens straight
// into the case on the same device id (so the 3-hour join window is not spent on it).
// Served at /game/m.json, /game/en/m.json, /shaleh/m.json, /shaleh/en/m.json (rewrites to /api/manifest/<game>/<lang>;
// a rewrite destination drops its own query string, hence path params).
const GAMES = {
  khalid: { path: "/game", ar: "قضية خالد", en: "The Khalid Case", icon: "/game/icon.png" },
  shaleh: { path: "/shaleh", ar: "قضية الشاليه", en: "The Chalet Case", icon: "/shaleh/icon.png" },
  villa: { path: "/villa", ar: "قضية الفيلا", en: "The Villa Case", icon: "/villa/icon.png" },
};
export async function GET(req, { params }) {
  const u = new URL(req.url);
  const g = GAMES[params.game] || GAMES.khalid;
  const en = params.lang === "en";
  const code = String(u.searchParams.get("code") || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 8);
  const dev = String(u.searchParams.get("dev") || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 80);
  const hash = code ? "#code=" + code + (dev ? "&dev=" + dev : "") : "";
  const start = g.path + (en ? "/en" : "") + hash;
  const name = en ? g.en : g.ar;
  const m = {
    name, short_name: name, start_url: start, scope: "/", id: g.path + (en ? "/en" : ""),
    display: "standalone", orientation: "any", background_color: "#0d1016", theme_color: "#0d1016",
    lang: en ? "en" : "ar", dir: en ? "ltr" : "rtl",
    icons: [{ src: g.icon, sizes: "512x512", type: "image/png" }],
  };
  return new Response(JSON.stringify(m), { headers: { "content-type": "application/manifest+json; charset=utf-8", "cache-control": "no-store" } });
}
