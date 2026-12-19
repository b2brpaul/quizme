// Faux Supabase local pour le filet UI (tests/e2e/filet-ui.mjs).
// Sert juste assez de GoTrue (/auth/v1) et de PostgREST (/rest/v1) pour que
// l'app tourne connectée, avec un jeu de données réaliste en mémoire.
// Ne parle JAMAIS à un vrai Supabase : aucune clé, aucun réseau sortant.
import http from "node:http"

export const USER_ID = "00000000-0000-4000-8000-000000000001"
const now = Date.now()
const day = 24 * 3600 * 1000
const iso = (offsetDays) => new Date(now + offsetDays * day).toISOString()
const date = (offsetDays) => iso(offsetDays).slice(0, 10)
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`

export const USER = {
  id: USER_ID,
  aud: "authenticated",
  role: "authenticated",
  email: "camille.test@example.com",
  email_confirmed_at: iso(-30),
  phone: "",
  app_metadata: { provider: "google", providers: ["google"] },
  user_metadata: { full_name: "Camille Martin", name: "Camille Martin", avatar_url: null },
  identities: [],
  created_at: iso(-30),
  updated_at: iso(-1),
}

/** Données réalistes : un utilisateur actif depuis un mois, des cartes dans
 * toutes les boîtes, un texte de théâtre et un discours en cours. */
export function seed() {
  const folders = [
    { id: uid(101), user_id: USER_ID, name: "Droit des contrats", parent_folder_id: null, created_at: iso(-28), updated_at: iso(-28) },
    { id: uid(102), user_id: USER_ID, name: "Anglais B2", parent_folder_id: null, created_at: iso(-20), updated_at: iso(-20) },
  ]
  const cards = []
  for (let i = 0; i < 24; i++) {
    const box = i % 8
    cards.push({
      id: uid(200 + i), user_id: USER_ID, folder_id: folders[i % 2].id,
      question: `Question ${i + 1} : quelle est la condition de validité n° ${i + 1} d'un contrat ?`,
      answer: `Réponse ${i + 1} : le consentement libre et éclairé des parties.`,
      leitner_box: box,
      next_review_at: iso(i % 3 === 0 ? -1 : 2 ** Math.max(0, box - 1)),
      last_reviewed_at: box === 0 ? null : iso(-(i % 9) - 1),
      review_count: box * 2, correct_count: box,
      created_at: iso(-28 + (i % 10)), updated_at: iso(-1),
      archived_at: i === 23 ? iso(-2) : null,
    })
  }
  const texts = [
    { id: uid(301), user_id: USER_ID, title: "Le Cid, acte I scène 5", kind: "theatre", target_date: date(12), character: "Don Diègue",
      script: [
        { speaker: "Don Rodrigue", text: "Tout autre que mon père l'éprouverait sur l'heure." },
        { speaker: "Don Diègue", text: "Rodrigue, as-tu du cœur ?" },
        { speaker: "Don Rodrigue", text: "Je l'éprouverais sur l'heure." },
        { speaker: "Don Diègue", text: "Agréable colère ! Digne ressentiment à ma douleur bien doux !" },
      ],
      created_at: iso(-10), updated_at: iso(-1) },
    { id: uid(302), user_id: USER_ID, title: "Discours de mariage", kind: "speech", target_date: date(30), character: null, script: null,
      created_at: iso(-5), updated_at: iso(-2) },
  ]
  const text_passages = [
    { id: uid(401), text_id: uid(301), user_id: USER_ID, position: 0,
      content: "Rodrigue, as-tu du cœur ?\nAgréable colère ! Digne ressentiment à ma douleur bien doux !",
      cue: "Tout autre que mon père l'éprouverait sur l'heure.", cue_speaker: "Don Rodrigue",
      dialogue: [
        { speaker: "Don Rodrigue", text: "Tout autre que mon père l'éprouverait sur l'heure.", mine: false },
        { speaker: "Don Diègue", text: "Rodrigue, as-tu du cœur ?", mine: true },
        { speaker: "Don Rodrigue", text: "Je l'éprouverais sur l'heure.", mine: false },
        { speaker: "Don Diègue", text: "Agréable colère ! Digne ressentiment à ma douleur bien doux !", mine: true },
      ],
      leitner_box: 2, next_review_at: iso(-1), last_reviewed_at: iso(-3), review_count: 4, correct_count: 3, created_at: iso(-10) },
  ]
  const speech = [
    "Chers amis, chère famille, merci d'être venus si nombreux aujourd'hui.",
    "J'ai rencontré Julie il y a douze ans, sur les bancs de la fac de Lyon.",
    "Elle m'a appris qu'on peut rire de tout, surtout de soi-même.",
    "Levons nos verres à leur bonheur, et à toutes les années qui viennent.",
  ]
  speech.forEach((content, i) => text_passages.push({
    id: uid(410 + i), text_id: uid(302), user_id: USER_ID, position: i, content, cue: null, cue_speaker: null, dialogue: null,
    leitner_box: i === 3 ? 0 : i + 1, next_review_at: i === 3 ? null : iso(i - 1), last_reviewed_at: i === 3 ? null : iso(-2),
    review_count: i, correct_count: i, created_at: iso(-5),
  }))
  const review_history = []
  for (let i = 0; i < 40; i++) {
    review_history.push({
      id: uid(500 + i), card_id: cards[i % 23].id, user_id: USER_ID, user_answer: "réponse",
      is_correct: i % 4 !== 0, ai_explanation: null, previous_box: 1, new_box: 2, reviewed_at: iso(-(i % 14)),
    })
  }
  const passage_history = []
  for (let i = 0; i < 12; i++) {
    passage_history.push({ id: uid(600 + i), passage_id: uid(410 + (i % 3)), text_id: uid(302), user_id: USER_ID,
      success: i % 3 !== 0, reviewed_at: iso(-(i % 6)) })
  }
  return {
    profiles: [{ id: USER_ID, first_name: "Camille", email: USER.email, avatar_url: null, created_at: iso(-30),
      plan: "free", signup_channel: null, is_admin: false, remind_hour: 18, remind_tz: "Europe/Paris", last_reminded_on: null }],
    folders, cards, texts, text_passages, review_history, passage_history,
    push_subscriptions: [], feedback: [], ai_usage: [],
    // Budget IA du mois (migration 014) : un tiers consommé, pour la jauge de Mon compte.
    ai_spend: [
      { user_id: USER_ID, month: new Date().toISOString().slice(0, 8) + "01", kind: "import", calls: 4, cost_micro: 70000 },
      { user_id: USER_ID, month: new Date().toISOString().slice(0, 8) + "01", kind: "eval", calls: 25, cost_micro: 3000 },
      { user_id: USER_ID, month: new Date().toISOString().slice(0, 8) + "01", kind: "coach", calls: 3, cost_micro: 900 },
    ],
  }
}

// --- PostgREST minimal --------------------------------------------------------
const OPS = {
  eq: (a, b) => String(a) === b,
  neq: (a, b) => String(a) !== b,
  gt: (a, b) => a != null && a > b,
  gte: (a, b) => a != null && a >= b,
  lt: (a, b) => a != null && a < b,
  lte: (a, b) => a != null && a <= b,
  is: (a, b) => (b === "null" ? a == null : String(a) === b),
  in: (a, b) => b.replace(/^\(|\)$/g, "").split(",").map((s) => s.replace(/^"|"$/g, "")).includes(String(a)),
  like: (a, b) => new RegExp("^" + b.replace(/\*/g, ".*") + "$").test(String(a ?? "")),
  ilike: (a, b) => new RegExp("^" + b.replace(/\*/g, ".*") + "$", "i").test(String(a ?? "")),
}
function test(row, col, expr) {
  let neg = false
  if (expr.startsWith("not.")) { neg = true; expr = expr.slice(4) }
  const dot = expr.indexOf(".")
  const op = expr.slice(0, dot), val = expr.slice(dot + 1)
  const f = OPS[op]
  if (!f) return true // opérateur non géré : on ne filtre pas
  const v = row[col]
  const cmp = typeof v === "number" && val !== "" && !isNaN(Number(val)) ? Number(val) : val
  const r = op === "eq" || op === "neq" || op === "in" || op === "is" ? f(v, val) : f(v, cmp)
  return neg ? !r : r
}
function applyQuery(db, table, params) {
  let rows = [...(db[table] ?? [])]
  for (const [k, v] of params) {
    if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(k)) continue
    if (k === "or" || k === "and") continue // non géré
    rows = rows.filter((r) => test(r, k, v))
  }
  const order = params.get("order")
  if (order) {
    const keys = order.split(",").map((o) => { const [c, dir, nulls] = o.split("."); return { c, desc: dir === "desc", nulls } })
    rows.sort((a, b) => {
      for (const { c, desc } of keys) {
        if (a[c] === b[c]) continue
        if (a[c] == null) return 1
        if (b[c] == null) return -1
        return (a[c] < b[c] ? -1 : 1) * (desc ? -1 : 1)
      }
      return 0
    })
  }
  const offset = Number(params.get("offset") ?? 0)
  const limit = params.get("limit")
  const total = rows.length
  rows = rows.slice(offset, limit ? offset + Number(limit) : undefined)
  // Ressources embarquées « alias:table(cols) » : jointure sur alias_id.
  const select = params.get("select") ?? "*"
  for (const m of select.matchAll(/(\w+):(\w+)\(/g)) {
    const [, alias, t] = m
    rows = rows.map((r) => ({ ...r, [alias]: (db[t] ?? []).find((x) => x.id === r[alias + "_id"]) ?? null }))
  }
  return { rows, total }
}

export function startMockSupabase(port) {
  const db = seed()
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x")
    let body = ""
    for await (const c of req) body += c
    const send = (status, data, headers = {}) => {
      res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*",
        "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "content-range", ...headers })
      res.end(data === undefined ? "" : JSON.stringify(data))
    }
    if (req.method === "OPTIONS") return send(204)
    const p = url.pathname
    if (p === "/auth/v1/user") return send(200, USER)
    if (p === "/auth/v1/token") return send(200, session())
    if (p === "/auth/v1/logout") return send(204)
    if (p.startsWith("/auth/v1/")) return send(200, {})
    if (p.startsWith("/rest/v1/rpc/")) {
      const fn = p.slice("/rest/v1/rpc/".length)
      if (fn === "admin_get_overview") return send(200, {})
      if (fn === "bump_ai_quota") return send(200, true)
      if (fn === "reserve_ai_spend") return send(200, true)
      return send(200, null)
    }
    if (p.startsWith("/rest/v1/")) {
      const table = p.slice("/rest/v1/".length)
      const single = (req.headers["accept"] ?? "").includes("vnd.pgrst.object")
      const wantCount = /count=(exact|planned|estimated)/.test(req.headers["prefer"] ?? "")
      const returnRep = /return=representation/.test(req.headers["prefer"] ?? "")
      if (req.method === "GET" || req.method === "HEAD") {
        const { rows, total } = applyQuery(db, table, url.searchParams)
        const headers = wantCount ? { "content-range": `${rows.length ? "0-" + (rows.length - 1) : "*"}/${total}` } : {}
        if (req.method === "HEAD") return send(200, undefined, headers)
        if (single) {
          if (rows.length !== 1) return send(406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `${rows.length} rows`, hint: null })
          return send(200, rows[0], headers)
        }
        return send(200, rows, headers)
      }
      // Écritures : acceptées et renvoyées, sans toucher aux données de départ
      // (chaque passage du filet repart du même état).
      let payload = []
      try { payload = body ? JSON.parse(body) : [] } catch {}
      const list = (Array.isArray(payload) ? payload : [payload]).map((r, i) => ({ id: uid(900 + i), user_id: USER_ID, created_at: iso(0), ...r }))
      if (req.method === "DELETE") return send(returnRep ? 200 : 204, returnRep ? [] : undefined)
      if (!returnRep) return send(req.method === "POST" ? 201 : 204)
      if (req.method === "PATCH") {
        const { rows } = applyQuery(db, table, url.searchParams)
        const merged = rows.map((r) => ({ ...r, ...(Array.isArray(payload) ? {} : payload) }))
        return send(200, single ? merged[0] ?? null : merged)
      }
      return send(201, single ? list[0] : list)
    }
    send(404, { message: "mock: route inconnue " + p })
  })
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)))
}

export function session() {
  const exp = Math.floor(Date.now() / 1000) + 3600 * 24
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url")
  const access_token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: USER_ID, aud: "authenticated", role: "authenticated", exp, email: USER.email })}.signature-factice`
  return { access_token, token_type: "bearer", expires_in: 3600 * 24, expires_at: exp, refresh_token: "refresh-factice", user: USER }
}

/** Cookie de session @supabase/ssr pour une URL Supabase en 127.0.0.1 (ref « 127 »). */
export function authCookie() {
  return { name: "sb-127-auth-token", value: "base64-" + Buffer.from(JSON.stringify(session())).toString("base64url") }
}
