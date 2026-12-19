// Garde-fous sur les migrations Supabase (supabase/migrations/NNN_nom.sql).
// Lancé par scripts/verify-fast.sh. Échoue si :
//   1. un fichier ne suit pas NNN_nom.sql, ou deux fichiers ont le même numéro,
//      ou la numérotation a un trou (ordre d'application ambigu) ;
//   2. une table créée n'a pas la sécurité par ligne (RLS) activée : sans RLS,
//      n'importe quel utilisateur connecté lit et modifie les lignes des autres ;
//   3. une instruction peut détruire des données (drop table/column/schema,
//      truncate, delete from, changement de type de colonne) sans la mention
//      « -- filet:destructif-ok <raison> » sur la ligne ou juste au-dessus.
//      Cette mention ne dispense pas de la sauvegarde ni du go explicite de Paul.
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

const dir = process.argv[2] ?? "supabase/migrations"
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()
const errors = []
const nums = new Map()
for (const f of files) {
  const m = f.match(/^(\d{3})_[a-z0-9_]+\.sql$/)
  if (!m) { errors.push(`${f} : nom attendu NNN_nom_en_minuscules.sql`); continue }
  if (nums.has(m[1])) errors.push(`${f} : numéro ${m[1]} déjà pris par ${nums.get(m[1])}`)
  nums.set(m[1], f)
}
const sorted = [...nums.keys()].map(Number).sort((a, b) => a - b)
sorted.forEach((n, i) => { if (i > 0 && n !== sorted[i - 1] + 1) errors.push(`trou dans la numérotation : ${String(sorted[i - 1]).padStart(3, "0")} puis ${String(n).padStart(3, "0")}`) })

const all = files.map((f) => readFileSync(join(dir, f), "utf8")).join("\n").toLowerCase()
const DESTRUCTIVE = [
  /\bdrop\s+table\b/, /\bdrop\s+schema\b/, /\bdrop\s+column\b/, /\btruncate\b/,
  /\bdelete\s+from\b/, /\balter\s+column\s+\S+\s+(set\s+data\s+)?type\b/,
]
for (const f of files) {
  const lines = readFileSync(join(dir, f), "utf8").split("\n")
  lines.forEach((line, i) => {
    const code = line.replace(/--.*$/, "").toLowerCase()
    if (!DESTRUCTIVE.some((re) => re.test(code))) return
    const ok = /filet:destructif-ok\s+\S/.test(line) || /filet:destructif-ok\s+\S/.test(lines[i - 1] ?? "")
    if (!ok) errors.push(`${f}:${i + 1} : instruction destructive sans « -- filet:destructif-ok <raison> » : ${line.trim()}`)
  })
  for (const m of readFileSync(join(dir, f), "utf8").toLowerCase().matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?"?(\w+)"?/g)) {
    const t = m[1]
    const rls = new RegExp(`alter\\s+table\\s+(?:only\\s+)?(?:public\\.)?"?${t}"?\\s+enable\\s+row\\s+level\\s+security`)
    if (!rls.test(all)) errors.push(`${f} : la table ${t} n'active pas la RLS (alter table public.${t} enable row level security)`)
  }
}
if (errors.length) {
  console.error("Migrations : " + errors.length + " problème(s)\n  - " + errors.join("\n  - "))
  process.exit(1)
}
console.log(`Migrations OK (${files.length} fichiers, numérotation continue, RLS partout, rien de destructif sans mention).`)
