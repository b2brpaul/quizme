// QuizMe QA smoke — zero-dependency Node 22+ script.
// Usage: node tests/qa-smoke.mjs [base-url]
// Exits 1 if any check fails. Safe by design: only read-only requests
// plus unauthenticated calls that MUST be rejected (401), no side effects.
// NOTE: the marketing landing is served at /login; / always redirects
// (authenticated -> /dashboard/knowledge, anonymous -> /login).
const BASE = (process.argv[2] || "https://quizme-peach.vercel.app").replace(/\/$/, "");
let failed = 0, passed = 0;
const log = (ok, name, detail = "") => {
  if (ok) { passed++; console.log("  PASS  " + name + (detail ? " — " + detail : "")); }
  else { failed++; console.log("  FAIL  " + name + (detail ? " — " + detail : "")); }
};
const isPng = (buf) => buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
const manual = { redirect: "manual" };

console.log("QuizMe QA smoke — " + BASE + "\n");

// Routing
{
  const r = await fetch(BASE + "/", manual);
  log(r.status === 307 && (r.headers.get("location") || "").includes("/login"), "GET / (anonymous) → 307 /login", "status " + r.status);
}

// Landing (/login serves the marketing page)
{
  const res = await fetch(BASE + "/login");
  const body = await res.text();
  log(res.status === 200, "GET /login → 200", "status " + res.status);
  log(/<html[^>]* lang="(fr|en)"/.test(body), "/login has lang attribute");
  log(body.includes('rel="manifest"'), "/login links manifest.webmanifest");
  log(/name="theme-color"/.test(body), "/login has theme-color");
  log(res.headers.get("strict-transport-security") !== null, "/login has HSTS header");
}

// Manifest + icons
{
  const res = await fetch(BASE + "/manifest.webmanifest");
  const body = await res.text();
  let m = null;
  try { m = JSON.parse(body); } catch {}
  log(res.status === 200 && !!m, "manifest.webmanifest → 200 + valid JSON");
  if (m) {
    const req = ["name", "short_name", "start_url", "display", "icons"];
    log(req.every((k) => m[k] !== undefined && m[k] !== ""), "manifest has required fields");
    log(m.display === "standalone", "manifest display=standalone");
    log(Array.isArray(m.icons) && m.icons.length >= 3, "manifest has >= 3 icons (PNG any+maskable+SVG)", String(m.icons?.length ?? 0));
    let pngAny = false, maskable = false;
    for (const icon of m.icons ?? []) {
      const url = icon.src.startsWith("http") ? icon.src : BASE + icon.src;
      const r = await fetch(url);
      const buf = Buffer.from(await r.arrayBuffer());
      const okType = icon.type === "image/png" ? isPng(buf) : r.status === 200;
      if (icon.type === "image/png" && icon.purpose === "maskable") maskable = true;
      if (icon.type === "image/png") pngAny = true;
      log(r.status === 200 && okType, "icon " + icon.src + " resolves", (icon.sizes || "?") + ", " + (icon.purpose || "any"));
    }
    log(pngAny && maskable, "manifest has PNG any + maskable (install criteria)");
  }
}

// Service worker (public since the matcher exclusion)
{
  const res = await fetch(BASE + "/sw.js");
  const body = await res.text();
  log(res.status === 200, "GET /sw.js → 200 (anonymous)", "status " + res.status);
  log(body.includes("showNotification"), "sw handles push");
  log(body.includes("notificationclick"), "sw handles notification click");
  log(body.includes("icon-192.png"), "sw uses PNG notification icon");
}

// Static assets
{
  for (const [path, checkPng] of [["/apple-touch-icon.png", true], ["/favicon.ico", false], ["/icon-192.png", true], ["/icon-512.png", true]]) {
    const r = await fetch(BASE + path);
    const buf = Buffer.from(await r.arrayBuffer());
    log(r.status === 200 && (!checkPng || isPng(buf)), "GET " + path + " → 200" + (checkPng ? " + PNG magic" : ""), "status " + r.status);
  }
  const page = await (await fetch(BASE + "/login")).text();
  const asset = page.match(/\/_next\/static\/[^"']+\.js/)?.[0];
  if (asset) {
    const r = await fetch(BASE + asset);
    log(r.status === 200 && /immutable|max-age/.test(r.headers.get("cache-control") || ""), "next static asset cached", asset.slice(0, 60));
  }
}

// Auth guard — unauthenticated API calls must be REJECTED by the routes (401), not redirected
{
  const f = await fetch(BASE + "/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rating: 5, text: "qa" }), ...manual });
  log(f.status === 401, "POST /api/feedback anonymous → 401", "status " + f.status);
  const p = await fetch(BASE + "/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: "https://x.example", p256dh: "a", auth: "b" }), ...manual });
  log(p.status === 401, "POST /api/push/subscribe anonymous → 401", "status " + p.status);
  const c = await fetch(BASE + "/api/cron/push-reminders", manual);
  log(c.status === 401, "GET /api/cron/push-reminders without secret → 401 (cron reachable!)", "status " + c.status);
  const d = await fetch(BASE + "/dashboard", manual);
  log(d.status === 307 && (d.headers.get("location") || "").includes("/login"), "GET /dashboard anonymous → 307 /login", "status " + d.status);
  const g = await fetch(BASE + "/api/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}", ...manual });
  log(g.status === 401, "POST /api/generate anonymous → 401", "status " + g.status);
}

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
