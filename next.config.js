/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  async rewrites() {
    return [{ source: "/game", destination: "/game/index.html" },{ source: "/game/m.json", destination: "/api/manifest/khalid/ar" },{ source: "/game/en/m.json", destination: "/api/manifest/khalid/en" },{ source: "/shaleh/m.json", destination: "/api/manifest/shaleh/ar" },{ source: "/shaleh/en/m.json", destination: "/api/manifest/shaleh/en" },{ source: "/game/en", destination: "/game/en/index.html" },{ source: "/shaleh/en", destination: "/shaleh/en/index.html" },{ source: "/shaleh", destination: "/shaleh/index.html" },{ source: "/tv", destination: "/tv/index.html" },{ source: "/villa", destination: "/villa/index.html" }];
  },
  async headers() {
    const noStore = [{ key: "Cache-Control", value: "no-store, no-cache, must-revalidate, max-age=0" }];
    return [
      { source: "/game", headers: noStore },
      { source: "/game/index.html", headers: noStore },
      { source: "/game/manifest.json", headers: noStore },
      { source: "/game/en", headers: noStore },
      { source: "/game/en/index.html", headers: noStore },
      { source: "/shaleh/en", headers: noStore },
      { source: "/shaleh/en/index.html", headers: noStore },
      { source: "/shaleh", headers: noStore },
      { source: "/shaleh/index.html", headers: noStore },
      { source: "/shaleh/manifest.json", headers: noStore },
      { source: "/villa/manifest.json", headers: noStore },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" }, { key: "Service-Worker-Allowed", value: "/" }] },
      { source: "/pwa.js", headers: [{ key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" }] },
      { source: "/tv", headers: noStore },
      { source: "/tv/index.html", headers: noStore },
      { source: "/villa", headers: noStore },
      { source: "/villa/index.html", headers: noStore },
    ];
  },
};
