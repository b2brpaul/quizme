// Filet UI : ouvre chaque écran de l'app, connecté, sur deux tailles d'iPhone
// et un écran d'ordinateur, en français et en anglais, contre un faux Supabase
// local (tests/e2e/mock-supabase.mjs). Échoue sur :
//   - une page en erreur (statut >= 500) ou renvoyée vers /login alors qu'on est connecté ;
//   - une exception JavaScript non rattrapée ou une erreur console ;
//   - un texte brut visible : undefined, null, NaN, [object Object], date ISO,
//     variable de traduction non remplacée ({count}) ;
//   - un débordement horizontal sur téléphone (page plus large que l'écran).
// Puis, sur iPhone SE en français, tape chaque bouton visible de chaque écran
// et refait les mêmes contrôles après chaque tape.
//
// Prérequis : `next build` fait avec NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:$MOCK_PORT
// (scripts/verify.sh s'en charge). Usage : node tests/e2e/filet-ui.mjs
import { spawn } from "node:child_process"
import { createRequire } from "node:module"
import { startMockSupabase, authCookie } from "./mock-supabase.mjs"

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require("playwright")) } catch {
  try { ({ chromium } = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node22/lib/node_modules/playwright")) } catch {
    console.error("ERREUR : Playwright introuvable (npm i -D playwright ou PLAYWRIGHT_PATH).")
    process.exit(1)
  }
}

const MOCK_PORT = Number(process.env.MOCK_SUPABASE_PORT ?? 54329)
const APP_PORT = Number(process.env.E2E_PORT ?? 3107)
const BASE = `http://127.0.0.1:${APP_PORT}`
const ONLY = process.env.E2E_ONLY // filtre de routes, pour mettre au point
const NO_CLICK = process.env.E2E_NO_CLICK === "1"

const T1 = "00000000-0000-4000-8000-000000000301" // théâtre
const T2 = "00000000-0000-4000-8000-000000000302" // discours
const PUBLIC = ["/login", "/legal/privacy", "/legal/terms"]
const PRIVATE = [
  "/dashboard", "/dashboard/account", "/dashboard/add", "/dashboard/archive", "/dashboard/feedback", "/dashboard/generate",
  "/dashboard/import", "/dashboard/knowledge", "/dashboard/share", "/dashboard/stats", "/dashboard/train",
  "/dashboard/par-coeur",
  ...[T1, T2].flatMap((t) => [`/dashboard/par-coeur/${t}`, `/dashboard/par-coeur/${t}/keep`,
    `/dashboard/par-coeur/${t}/reglages`, `/dashboard/par-coeur/${t}/repetition`]),
]
const VIEWPORTS = [
  { name: "iPhone SE 375x667", width: 375, height: 667, mobile: true },
  { name: "iPhone 15 393x852", width: 393, height: 852, mobile: true },
  { name: "ordinateur 1280x800", width: 1280, height: 800, mobile: false },
]
const LOCALES = ["fr", "en"]

// Textes bruts interdits à l'écran.
const RAW = [
  [/\bundefined\b/, "undefined"],
  [/\bNaN\b/, "NaN"],
  [/(^|[\s:(])null([\s).,]|$)/m, "null"],
  [/\[object Object\]/, "[object Object]"],
  [/\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, "date ISO"],
  [/\{[a-zA-Z_]+\}/, "variable de traduction non remplacée"],
  [/\bInvalid Date\b/, "Invalid Date"],
  // Pluriel oublié (« Voir les 1 passages », « 1 cartes ») : trouvé le 19 déc.
  [/\b(les|des|the) 1 \p{L}/iu, "pluriel avec 1"],
  [/(^|[^\d,.])1 (passages|cartes|textes|jours|souvenirs|choses|minutes|questions|dossiers|passages|cards|texts|days|things|folders)\b/u, "pluriel avec 1"],
]
// Erreurs console tolérées : bruit connu, sans effet pour l'utilisateur.
const CONSOLE_OK = [
  /Failed to load resource: the server responded with a status of 40[46]/, // ressources absentes du faux Supabase
  /service ?worker/i,
  /Download the React DevTools/,
]

const failures = []
const reported = new Set() // en passe « tape », un défaut déjà vu sur l'écran n'est pas répété
const fail = (where, what) => {
  const route = where.split(" ")[0]
  if (where.includes(" → tape ") && reported.has(route + "|" + what)) return
  reported.add(route + "|" + what)
  failures.push(`${where} : ${what}`)
  console.log(`  ÉCHEC  ${where} : ${what}`)
}

async function checkPage(page, where, { mobile, errors, expectPrivate }) {
  const url = new URL(page.url())
  if (expectPrivate && url.pathname.startsWith("/login")) fail(where, "renvoyé vers /login alors que la session est ouverte")
  const text = await page.evaluate(() => document.body?.innerText ?? "")
  const seen = new Set()
  for (const [re, label] of RAW) {
    const m = text.match(re)
    if (m && !seen.has(label)) {
      seen.add(label)
      const i = text.indexOf(m[0])
      fail(where, `texte brut « ${label} » visible : …${text.slice(Math.max(0, i - 40), i + 40).replace(/\s+/g, " ")}…`)
    }
  }
  if (mobile) {
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    if (over > 1) fail(where, `débordement horizontal de ${over}px`)
  }
  for (const e of errors.splice(0)) fail(where, e)
}

function watch(page) {
  const errors = []
  page.on("pageerror", (e) => errors.push("exception JS : " + String(e.message ?? e).slice(0, 200)))
  page.on("console", (m) => {
    if (m.type() !== "error") return
    const t = m.text()
    if (CONSOLE_OK.some((re) => re.test(t))) return
    errors.push("erreur console : " + t.slice(0, 200))
  })
  page.on("dialog", (d) => d.dismiss().catch(() => {}))
  return errors
}

async function startApp() {
  const bin = require.resolve("next/dist/bin/next", { paths: [process.cwd()] })
  const child = spawn(process.execPath, [bin, "start", "-p", String(APP_PORT), "-H", "127.0.0.1"], {
    env: { ...process.env, PORT: String(APP_PORT) }, stdio: ["ignore", "pipe", "pipe"],
  })
  let log = ""
  child.stdout.on("data", (d) => (log += d))
  child.stderr.on("data", (d) => (log += d))
  for (let i = 0; i < 120; i++) {
    try { const r = await fetch(BASE + "/login"); if (r.status < 500) return { child, log: () => log } } catch {}
    if (child.exitCode !== null) break
    await new Promise((r) => setTimeout(r, 500))
  }
  console.error("ERREUR : le serveur Next ne répond pas.\n" + log.slice(-2000))
  child.kill()
  process.exit(1)
}

const mock = await startMockSupabase(MOCK_PORT)
const app = await startApp()
const browser = await chromium.launch()
const started = Date.now()
let pages = 0, taps = 0

try {
  for (const vp of VIEWPORTS) {
    for (const locale of LOCALES) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile,
        deviceScaleFactor: 1, locale: locale === "fr" ? "fr-FR" : "en-US", timezoneId: "Europe/Paris",
      })
      const c = authCookie()
      await ctx.addCookies([
        { name: "qm_locale", value: locale, domain: "127.0.0.1", path: "/" },
        { name: c.name, value: c.value, domain: "127.0.0.1", path: "/" },
      ])
      const page = await ctx.newPage()
      const errors = watch(page)
      for (const route of [...PUBLIC, ...PRIVATE]) {
        if (ONLY && !route.includes(ONLY)) continue
        const where = `${route} [${vp.name}, ${locale}]`
        const resp = await page.goto(BASE + route, { waitUntil: "networkidle" }).catch((e) => fail(where, "navigation : " + e.message))
        if (resp && resp.status() >= 500) fail(where, `statut HTTP ${resp.status()}`)
        await checkPage(page, where, { mobile: vp.mobile, errors, expectPrivate: PRIVATE.includes(route) })
        pages++
      }
      await ctx.close()
    }
  }

  // Passe « tape chaque bouton » : iPhone SE, français, écrans connectés.
  if (!NO_CLICK) {
    const vp = VIEWPORTS[0]
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: true, hasTouch: true, locale: "fr-FR", timezoneId: "Europe/Paris" })
    const c = authCookie()
    await ctx.addCookies([{ name: "qm_locale", value: "fr", domain: "127.0.0.1", path: "/" }, { name: c.name, value: c.value, domain: "127.0.0.1", path: "/" }])
    const page = await ctx.newPage()
    const errors = watch(page)
    for (const route of PRIVATE) {
      if (ONLY && !route.includes(ONLY)) continue
      await page.goto(BASE + route, { waitUntil: "networkidle" })
      const count = await page.locator("button:visible").count()
      for (let i = 0; i < Math.min(count, 40); i++) {
        if (new URL(page.url()).pathname !== route) await page.goto(BASE + route, { waitUntil: "networkidle" })
        const btn = page.locator("button:visible").nth(i)
        if (!(await btn.count())) break
        const label = ((await btn.innerText().catch(() => "")) || (await btn.getAttribute("aria-label").catch(() => "")) || `bouton ${i + 1}`).trim().replace(/\s+/g, " ").slice(0, 40)
        if (/déconnexion|se déconnecter|log ?out|supprimer|delete/i.test(label)) continue
        const where = `${route} → tape « ${label} » [iPhone SE, fr]`
        try {
          await btn.click({ timeout: 2000 })
          await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {})
          await checkPage(page, where, { mobile: true, errors, expectPrivate: true })
          taps++
        } catch { /* bouton recouvert ou désactivé : ignoré */ }
        await page.keyboard.press("Escape").catch(() => {})
      }
    }
    await ctx.close()
  }
} finally {
  await browser.close()
  app.child.kill()
  mock.close()
}

const secs = Math.round((Date.now() - started) / 1000)
if (failures.length) {
  console.log(`\nFilet UI ROUGE : ${failures.length} défaut(s) sur ${pages} pages et ${taps} tapes (${secs} s).`)
  process.exit(1)
}
console.log(`Filet UI vert : ${pages} pages et ${taps} tapes contrôlées (${secs} s).`)
